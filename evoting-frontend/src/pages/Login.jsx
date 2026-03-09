import { useState } from 'react';
import api from '../api';
import FaceCapture from '../components/FaceCapture';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Fingerprint, Mail, KeyRound, MoveRight, ChevronRight, AlertTriangle, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Login({ setUser }) {
    const [step, setStep] = useState(1); // 1: Creds, 2: Face, 3: OTP
    const [formData, setFormData] = useState({ voterId: '', password: '', otp: '' });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [faceImage, setFaceImage] = useState(null);

    const navigate = useNavigate();

    const handleStep1 = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            await api.post('/auth/login', { voterId: formData.voterId, password: formData.password });
            setStep(2);
        } catch (err) {
            setError(err.response?.data?.error || 'Authentication denied.');
        } finally {
            setLoading(false);
        }
    };

    const verifyFace = async (img) => {
        setFaceImage(img);
        setLoading(true);
        setError('');
        try {
            await api.post('/auth/verify-face', { voterId: formData.voterId, faceImage: img });
            setStep(3);
        } catch (err) {
            setError(err.response?.data?.error || 'Biometric mismatch. Try again.');
            setFaceImage(null);
        } finally {
            setLoading(false);
        }
    };

    const handleStep3 = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const res = await api.post('/auth/verify-otp', { voterId: formData.voterId, otp: formData.otp });
            localStorage.setItem('token', res.data.token);
            const userData = { ...res.data.voter, voterId: formData.voterId };
            localStorage.setItem('user', JSON.stringify(userData));
            setUser(userData);
            navigate('/vote');
        } catch (err) {
            setError(err.response?.data?.error || 'Invalid security token.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center py-20 px-6">
            <div className="max-w-5xl w-full grid md:grid-cols-5 glass rounded-[3rem] shadow-2xl overflow-hidden border border-white/5">

                {/* Verification Sidebar */}
                <div className="md:col-span-2 bg-slate-900/40 p-12 md:p-16 border-r border-white/5 backdrop-blur-3xl">
                    <div className="mb-16">
                        <h2 className="text-3xl font-black mb-2 tracking-tight">Security Check</h2>
                        <p className="text-slate-500 text-sm">Multi-layer Identity Verification</p>
                    </div>

                    <div className="space-y-12 relative">
                        <div className="absolute left-[23px] top-6 bottom-6 w-0.5 bg-white/5"></div>

                        <VerificationStep
                            active={step >= 1} current={step === 1} done={step > 1}
                            icon={<KeyRound size={20} />} label="Voter Access" desc="Primary Credentials"
                        />
                        <VerificationStep
                            active={step >= 2} current={step === 2} done={step > 2}
                            icon={<Fingerprint size={20} />} label="Face Geometry" desc="Biometric Link"
                        />
                        <VerificationStep
                            active={step >= 3} current={step === 3} done={step > 3}
                            icon={<Mail size={20} />} label="Encrypted OTP" desc="Final Authorization"
                        />
                    </div>

                    <div className="mt-20 p-6 rounded-2xl bg-primary-500/5 border border-primary-500/10">
                        <div className="flex gap-4">
                            <ShieldCheck className="text-primary-400 shrink-0" size={24} />
                            <p className="text-xs text-slate-400 leading-relaxed">
                                Your session is being monitored for security. All biometric data is encrypted
                                with AES-256 before transmission.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Dynamic content Pane */}
                <div className="md:col-span-3 p-10 md:p-24 flex flex-col justify-center relative overflow-hidden">
                    <AnimatePresence mode="wait">
                        {step === 1 && (
                            <motion.form
                                key="step1" initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -20, opacity: 0 }}
                                onSubmit={handleStep1} className="space-y-8"
                            >
                                <div>
                                    <h3 className="text-4xl font-black mb-4">Initialize Access</h3>
                                    <p className="text-slate-500">Provide your unique Voter Identification Number.</p>
                                </div>

                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] pl-1">Voter ID</label>
                                        <input
                                            type="text" required
                                            className="w-full bg-white/[0.03] border border-white/10 py-5 px-6 rounded-2xl outline-none focus:border-primary-500 focus:bg-white/5 transition-all font-mono tracking-wider"
                                            placeholder="ABC1234567"
                                            onChange={(e) => setFormData({ ...formData, voterId: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] pl-1">Secret Key</label>
                                        <input
                                            type="password" required
                                            className="w-full bg-white/[0.03] border border-white/10 py-5 px-6 rounded-2xl outline-none focus:border-primary-500 focus:bg-white/5 transition-all"
                                            placeholder="••••••••"
                                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                        />
                                    </div>
                                </div>

                                {error && <ErrorBox message={error} />}

                                <button
                                    type="submit" disabled={loading}
                                    className="w-full group bg-white text-slate-950 py-5 rounded-2xl font-bold flex items-center justify-center gap-3 hover:scale-[1.02] active:scale-95 transition-all shadow-xl shadow-white/5"
                                >
                                    {loading ? <Loader2 className="animate-spin" /> : <>Scan Identity <MoveRight size={20} /></>}
                                </button>
                            </motion.form>
                        )}

                        {step === 2 && (
                            <motion.div
                                key="step2" initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -20, opacity: 0 }}
                                className="text-center space-y-8"
                            >
                                <div>
                                    <h3 className="text-4xl font-black mb-4">Biometric Link</h3>
                                    <p className="text-slate-500">Processing facial geometry for match against enrollment data.</p>
                                </div>

                                <FaceCapture
                                    onCapture={(img) => {
                                        if (img) verifyFace(img);
                                    }}
                                    error={error}
                                    setError={setError}
                                    loading={loading}
                                />
                            </motion.div>
                        )}


                        {step === 3 && (
                            <motion.form
                                key="step3" initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -20, opacity: 0 }}
                                onSubmit={handleStep3} className="space-y-10"
                            >
                                <div className="text-center">
                                    <h3 className="text-4xl font-black mb-4">OTP Verification</h3>
                                    <p className="text-slate-500">A security token has been dispatched to your registered relay.</p>
                                </div>

                                <div className="space-y-4">
                                    <label className="text-[10px] font-bold text-center block text-slate-500 uppercase tracking-[0.3em]">Passcode Required</label>
                                    <input
                                        type="text" required maxLength={6}
                                        className="w-full bg-white/[0.03] border border-white/10 py-8 text-center text-5xl tracking-[0.5em] font-mono rounded-3xl outline-none focus:border-primary-500 focus:bg-white/5 transition-all text-primary-400"
                                        placeholder="000000"
                                        onChange={(e) => setFormData({ ...formData, otp: e.target.value })}
                                    />
                                </div>

                                {error && <ErrorBox message={error} />}

                                <button
                                    type="submit" disabled={loading}
                                    className="w-full bg-white text-slate-950 py-5 rounded-2xl font-bold text-lg active:scale-95 transition-all"
                                >
                                    {loading ? 'Authenticating...' : 'Authorize Access'}
                                </button>
                            </motion.form>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}

function VerificationStep({ active, current, done, icon, label, desc }) {
    return (
        <div className={`flex gap-6 items-center transition-all duration-700 ${active ? 'opacity-100' : 'opacity-20'}`}>
            <div className={`relative z-10 w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 ${current ? 'bg-primary-500 text-slate-950 scale-125 shadow-[0_0_30px_rgba(14,165,233,0.4)]' :
                done ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-slate-500'
                }`}>
                {done ? <CheckCircle2 size={20} /> : icon}
            </div>
            <div>
                <h4 className={`font-bold transition-colors ${current ? 'text-white' : 'text-slate-400'}`}>{label}</h4>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">{desc}</p>
            </div>
        </div>
    );
}

function ErrorBox({ message }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-bold flex items-center gap-3"
        >
            <AlertTriangle size={16} /> {message}
        </motion.div>
    );
}
