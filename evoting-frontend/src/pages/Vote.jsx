import { useState, useEffect } from 'react';
import api from '../api';
import { CheckCircle2, AlertCircle, Vote as VoteIcon, User, Info, ShieldCheck, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Vote({ user }) {
    const [candidates, setCandidates] = useState([]);
    const [selected, setSelected] = useState(null);
    const [loading, setLoading] = useState(false);
    const [hasVoted, setHasVoted] = useState(user.hasVoted);
    const [error, setError] = useState('');
    const [showConfirm, setShowConfirm] = useState(false);

    useEffect(() => {
        fetchCandidates();
    }, []);

    const fetchCandidates = async () => {
        try {
            const res = await api.get('/voting/candidates');
            setCandidates(res.data);
        } catch (err) {
            setError('Neural relay failing to fetch candidate data.');
        }
    };

    const handleVote = async () => {
        if (!selected) return;
        setLoading(true);
        setError('');
        try {
            await api.post('/voting/vote', { candidateId: selected.name });
            setHasVoted(true);
            const updatedUser = { ...user, hasVoted: true };
            localStorage.setItem('user', JSON.stringify(updatedUser));
            setShowConfirm(false);
        } catch (err) {
            setError(err.response?.data?.error || 'Vote transmission failed. Try again.');
        } finally {
            setLoading(false);
        }
    };

    if (hasVoted) {
        return (
            <div className="max-w-4xl mx-auto py-32 px-6 text-center">
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                    className="glass p-16 rounded-[3rem] border border-emerald-500/20 shadow-[0_0_80px_rgba(16,185,129,0.1)]"
                >
                    <div className="w-32 h-32 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-10 shadow-[0_0_40px_rgba(16,185,129,0.2)]">
                        <CheckCircle2 size={72} className="animate-pulse" />
                    </div>
                    <h2 className="text-5xl font-black mb-6">Vote Recorded</h2>
                    <p className="text-xl text-slate-400 max-w-lg mx-auto mb-12">
                        Your democratic participation has been encrypted and hashed into the secure voting ledger.
                        Thank you for being part of the future.
                    </p>
                    <div className="inline-flex flex-col items-center gap-2 p-6 rounded-2xl bg-white/5 border border-white/10">
                        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Digital Fingerprint</p>
                        <p className="text-primary-400 font-mono font-bold text-lg">{user.voterId}</p>
                    </div>
                </motion.div>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto py-24 px-6 relative">
            <div className="flex flex-col md:flex-row justify-between items-end gap-8 mb-20">
                <div>
                    <h2 className="text-5xl md:text-6xl font-black mb-4">Cast Your Vote</h2>
                    <p className="text-slate-500 text-lg flex items-center gap-2 italic">
                        <ShieldCheck className="text-emerald-500" size={20} /> Identity verified. Select your representative.
                    </p>
                </div>
                <div className="glass p-4 rounded-2xl flex items-center gap-4 bg-white/5">
                    <div className="w-12 h-12 rounded-xl bg-primary-500/10 flex items-center justify-center text-primary-400">
                        <User size={24} />
                    </div>
                    <div>
                        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest leading-none mb-1">Authenticated As</p>
                        <p className="text-white font-bold">{user.name}</p>
                    </div>
                </div>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-10">
                <AnimatePresence>
                    {candidates.map((candidate, idx) => (
                        <CandidateCard
                            key={candidate.name}
                            candidate={candidate}
                            isSelected={selected?.name === candidate.name}
                            onSelect={() => setSelected(candidate)}
                            delay={idx * 0.1}
                        />
                    ))}
                </AnimatePresence>
            </div>

            {error && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                    className="mt-12 p-5 bg-red-500/10 text-red-400 rounded-2xl flex items-center gap-4 border border-red-500/20"
                >
                    <AlertCircle size={24} /> <p className="font-bold">{error}</p>
                </motion.div>
            )}

            <div className="mt-20 flex justify-center sticky bottom-10 z-20">
                <button
                    onClick={() => setShowConfirm(true)}
                    disabled={!selected || loading}
                    className="group relative bg-primary-600 hover:bg-primary-500 text-white px-16 py-6 rounded-3xl text-2xl font-black transition-all active:scale-95 shadow-[0_20px_60px_rgba(14,165,233,0.3)] hover:shadow-[0_30px_80px_rgba(14,165,233,0.5)] disabled:opacity-50 disabled:grayscale disabled:scale-90"
                >
                    <div className="flex items-center gap-4">
                        <VoteIcon size={32} />
                        Confirm Vote for {selected ? selected.name : '...'}
                    </div>
                </button>
            </div>

            {/* Confirmation Modal */}
            <AnimatePresence>
                {showConfirm && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-3xl bg-slate-950/40">
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
                            className="max-w-md w-full glass p-10 rounded-[2.5rem] border border-white/10 shadow-3xl text-center"
                        >
                            <h3 className="text-3xl font-black mb-4">Final Confirmation</h3>
                            <p className="text-slate-400 mb-10">
                                You are about to cast your vote for <span className="text-white font-bold">{selected.name}</span>. This action is permanent and cannot be reversed.
                            </p>
                            <div className="flex flex-col gap-4">
                                <button
                                    onClick={handleVote} disabled={loading}
                                    className="w-full bg-primary-600 py-4 rounded-2xl font-black text-lg hover:bg-primary-500 transition-all flex items-center justify-center gap-2"
                                >
                                    {loading ? 'Encrypting...' : 'Yes, Confirm My Vote'}
                                </button>
                                <button
                                    onClick={() => setShowConfirm(false)}
                                    className="w-full bg-white/5 py-4 rounded-2xl font-bold text-slate-400 hover:bg-white/10 transition-all"
                                >
                                    Go Back
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}

function CandidateCard({ candidate, isSelected, onSelect, delay }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay, duration: 0.8 }}
            viewport={{ once: true }}
            onClick={onSelect}
            className={`relative cursor-pointer group p-1 rounded-[2.5rem] transition-all duration-500 ${isSelected ? 'bg-gradient-to-br from-primary-400 to-purple-600 shadow-[0_0_50px_rgba(14,165,233,0.2)] scale-[1.03]' : 'bg-white/5 hover:bg-white/10'
                }`}
        >
            <div className={`rounded-[2.3rem] h-full flex flex-col transition-all duration-500 overflow-hidden ${isSelected ? 'bg-slate-950/90 backdrop-blur-xl' : 'bg-transparent'
                }`}>

                {/* Candidate Image */}
                {candidate.image && (
                    <div className="relative w-full h-56 overflow-hidden">
                        <img
                            src={candidate.image}
                            alt={candidate.name}
                            className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-110"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"></div>
                        {isSelected && (
                            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute top-4 right-4 text-primary-400 bg-slate-950/60 backdrop-blur-sm rounded-full p-1.5">
                                <CheckCircle2 size={28} />
                            </motion.div>
                        )}
                    </div>
                )}

                <div className="p-8 pt-4 flex flex-col flex-grow">
                    <div className="flex justify-between items-start mb-4">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl font-black transition-all group-hover:scale-110 ${isSelected ? 'bg-primary-500 text-slate-950 shadow-[0_0_20px_rgba(14,165,233,0.5)]' : 'bg-white/10 text-slate-500 group-hover:text-primary-400 group-hover:bg-primary-500/10'
                            }`}>
                            {candidate.symbol || candidate.name[0]}
                        </div>
                        {!candidate.image && isSelected && (
                            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-primary-400">
                                <CheckCircle2 size={32} />
                            </motion.div>
                        )}
                    </div>

                    <h3 className="text-2xl font-black mb-1 leading-tight group-hover:text-primary-400 transition-colors uppercase tracking-tight">{candidate.name}</h3>
                    <p className="text-primary-500/80 font-bold mb-4 text-xs tracking-widest uppercase">{candidate.party}</p>
                    <p className="text-slate-500 text-sm leading-relaxed mb-6 flex-grow">
                        {candidate.description || "Building a better future for all citizens through innovation and transparency."}
                    </p>

                    <div className="pt-4 border-t border-white/5 flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-slate-600">
                        <span>Candidate Profile</span>
                        <div className="flex items-center gap-1 group-hover:text-primary-400 transition-colors">
                            Vote <ChevronRight size={12} />
                        </div>
                    </div>
                </div>
            </div>
        </motion.div>
    );
}
