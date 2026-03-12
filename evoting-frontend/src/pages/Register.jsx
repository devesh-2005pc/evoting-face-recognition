import { useState } from 'react';
import api from '../api';
import FaceCapture from '../components/FaceCapture';
import { useNavigate } from 'react-router-dom';
import { Camera, CheckCircle2, User, Mail, Phone, Hash, Lock, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Register() {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        voterId: '',
        password: '',
    });
    const [faceImage, setFaceImage] = useState(null); // stores base64 image
    const [biometricVerified, setBiometricVerified] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [cameraError, setCameraError] = useState('');
    const [success, setSuccess] = useState(false);

    const navigate = useNavigate();

    const handleBiometricCapture = (base64Image) => {
        if (base64Image) {
            setFaceImage(base64Image);
            setBiometricVerified(true);
            setError('');
            setCameraError('');
            console.log("Biometric captured (base64 image ready for embedding)");
        } else {
            // Reset was clicked
            setFaceImage(null);
            setBiometricVerified(false);
        }
    };

    const handleRegister = async (e) => {
        e.preventDefault();

        if (!biometricVerified || !faceImage) {
            setError('Biometric authentication required. Please capture your face.');
            return;
        }

        setLoading(true);
        setError('');

        try {
            // Send base64 face image — Node.js proxies to Python for ArcFace embedding generation
            await api.post('/auth/register', { ...formData, faceImage });
            setSuccess(true);
            setTimeout(() => navigate('/login'), 4000);
        } catch (err) {
            setError(err.response?.data?.error || 'System error during registration.');
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <div className="min-h-screen flex items-center justify-center p-6 bg-slate-950">
                <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="max-w-md w-full glass p-12 rounded-[2rem] text-center border-t-8 border-primary-500 shadow-[0_0_100px_rgba(14,165,233,0.15)]"
                >
                    <div className="w-24 h-24 bg-primary-500/20 text-primary-400 rounded-full flex items-center justify-center mx-auto mb-8 animate-bounce">
                        <CheckCircle2 size={56} />
                    </div>
                    <h2 className="text-4xl font-black mb-6">Identity Verified</h2>
                    <p className="text-slate-400 mb-10 leading-relaxed">
                        Your biometric profile has been encrypted as a 512-D ArcFace embedding and stored in our secure database.
                    </p>
                    <div className="flex items-center justify-center gap-2 text-primary-500 font-bold tracking-widest text-xs uppercase">
                        <span className="w-2 h-2 rounded-full bg-primary-500 animate-ping"></span>
                        Redirecting to Secure Login
                    </div>
                </motion.div>
            </div>
        );
    }

    return (
        <div className="min-h-screen py-32 flex items-center justify-center px-6">
            <div className="max-w-6xl w-full grid lg:grid-cols-2 gap-12 glass rounded-[3rem] overflow-hidden shadow-2xl border border-white/5">

                {/* Registration Form */}
                <div className="p-10 md:p-20 order-2 lg:order-1">
                    <div className="mb-12">
                        <h2 className="text-5xl font-black mb-4">Register</h2>
                        <p className="text-slate-500">Secure your digital identity for the upcoming election.</p>
                    </div>

                    <form onSubmit={handleRegister} className="space-y-6">
                        <InputField
                            icon={<User size={18} />} label="Full Name" type="text" placeholder="John Doe"
                            onChange={(v) => setFormData({ ...formData, name: v })}
                        />
                        <div className="grid grid-cols-2 gap-6">
                            <InputField
                                icon={<Mail size={18} />} label="Email" type="email" placeholder="john@vote.io"
                                onChange={(v) => setFormData({ ...formData, email: v })}
                            />
                            <InputField
                                icon={<Phone size={18} />} label="Phone" type="tel" placeholder="+1 234..."
                                onChange={(v) => setFormData({ ...formData, phone: v })}
                            />
                        </div>
                        <InputField
                            icon={<Hash size={18} />} label="Voter ID" type="text" placeholder="VOTER-XXXXXXXX"
                            onChange={(v) => setFormData({ ...formData, voterId: v })}
                        />
                        <InputField
                            icon={<Lock size={18} />} label="Password" type="password" placeholder="••••••••"
                            onChange={(v) => setFormData({ ...formData, password: v })}
                        />

                        {error && (
                            <motion.div
                                initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
                                className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-medium"
                            >
                                {error}
                            </motion.div>
                        )}

                        {biometricVerified && !error && (
                            <motion.div
                                initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
                                className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm font-bold flex items-center gap-2"
                            >
                                <CheckCircle2 size={16} /> Face captured — embedding will be generated on submit
                            </motion.div>
                        )}

                        <button
                            type="submit" disabled={loading}
                            className="w-full group relative bg-primary-600 hover:bg-primary-500 text-white py-5 rounded-2xl font-bold text-lg transition-all active:scale-95 disabled:bg-slate-800 disabled:text-slate-500 flex flex-col items-center justify-center gap-1 overflow-hidden"
                        >
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 backdrop-blur-3xl"></div>
                            {loading ? (
                                <>
                                    <span>Generating Biometric Embedding...</span>
                                    <span className="text-[10px] opacity-60 font-medium">ArcFace model processing may take 10-30 seconds</span>
                                </>
                            ) : <>Complete Secure Registration <ChevronRight size={20} /></>}
                        </button>
                    </form>
                </div>

                {/* Biometric Integration Side */}
                <div className="bg-slate-900/50 backdrop-blur-xl flex flex-col items-center justify-center p-12 border-l border-white/5 order-1 lg:order-2">
                    <div className="text-center mb-12">
                        <div className="inline-block p-4 rounded-2xl bg-primary-500/10 text-primary-400 mb-6">
                            <Camera size={40} />
                        </div>
                        <h3 className="text-3xl font-bold mb-3">Biometric Enrollment</h3>
                        <p className="text-slate-500 max-w-sm">Look directly into the camera. Your face will be encoded as a 512-dimensional ArcFace embedding for secure verification.</p>
                    </div>

                    <FaceCapture
                        mode="register"
                        onCapture={handleBiometricCapture}
                        error={cameraError}
                        setError={setCameraError}
                        loading={loading}
                    />

                    {biometricVerified && (
                        <div className="mt-4 flex items-center gap-2 text-emerald-500 font-bold text-xs uppercase tracking-widest bg-emerald-500/10 px-4 py-2 rounded-full border border-emerald-500/20">
                            <CheckCircle2 size={14} /> Biometric ID: Linked & Secured
                        </div>
                    )}

                    <p className="mt-6 text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em]">ArcFace Embedding Protocol v2.0</p>
                </div>

            </div>
        </div>
    );
}

function InputField({ icon, label, type, placeholder, onChange }) {
    return (
        <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest pl-1">{label}</label>
            <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-primary-500">
                    {icon}
                </div>
                <input
                    type={type} required
                    onChange={(e) => onChange(e.target.value)}
                    className="w-full bg-white/[0.03] border border-white/10 rounded-2xl py-4 pl-12 pr-4 outline-none focus:border-primary-500 focus:bg-white/5 transition-all text-white placeholder:text-slate-600"
                    placeholder={placeholder}
                />
            </div>
        </div>
    );
}
