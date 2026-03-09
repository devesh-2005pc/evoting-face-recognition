import { useState, useEffect } from 'react';
import api from '../api';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { Users, UserPlus, PlayCircle, StopCircle, RefreshCw, ShieldCheck, Activity, Database, Zap } from 'lucide-react';
import { motion } from 'framer-motion';

export default function AdminDashboard() {
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [totalVotes, setTotalVotes] = useState(0);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await api.get('/voting/results');
            setResults(res.data);
            setTotalVotes(res.data.reduce((acc, curr) => acc + curr.votes, 0));
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const COLORS = ['#0ea5e9', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444'];

    return (
        <div className="max-w-7xl mx-auto py-24 px-6 relative">
            {/* Background Decor */}
            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary-500/5 rounded-full blur-[120px] -z-10 animate-pulse"></div>

            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-16">
                <div>
                    <h2 className="text-5xl font-black mb-2 uppercase tracking-tighter italic">Command <span className="text-primary-500">Center</span></h2>
                    <p className="text-slate-500 font-bold tracking-widest text-xs uppercase flex items-center gap-2">
                        <Zap size={14} className="text-primary-400" /> Live Neural Monitoring / Election 2026
                    </p>
                </div>
                <button
                    onClick={fetchData}
                    className="flex items-center gap-2 bg-white/5 border border-white/10 text-white px-6 py-3 rounded-2xl font-bold hover:bg-white/10 transition-all active:scale-95 group"
                >
                    <RefreshCw size={20} className={`group-hover:rotate-180 transition-transform duration-700 ${loading ? 'animate-spin' : ''}`} />
                    Force Sync
                </button>
            </div>

            {/* Hero Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
                <StatCard icon={<Database className="text-blue-500" />} label="Database Ledger" value={totalVotes} suffix="Votes" />
                <StatCard icon={<Users className="text-purple-500" />} label="Voter Enrollment" value="1,240" />
                <StatCard icon={<Activity className="text-emerald-500" />} label="Network Load" value="12.4" suffix="ms" />
                <StatCard icon={<ShieldCheck className="text-amber-500" />} label="Protocol" value="V4.0" />
            </div>

            <div className="grid lg:grid-cols-3 gap-10">
                {/* Results Analytics */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                    className="lg:col-span-2 glass p-10 rounded-[3rem] border border-white/5 shadow-2xl"
                >
                    <div className="flex justify-between items-center mb-12">
                        <h3 className="text-2xl font-black flex items-center gap-3">
                            <div className="w-2 h-8 bg-primary-500 rounded-full"></div>
                            Vote Distribution
                        </h3>
                        <div className="flex gap-2">
                            <span className="px-3 py-1 bg-primary-500/10 text-primary-400 text-[10px] font-bold rounded-full border border-primary-500/20">REAL-TIME</span>
                        </div>
                    </div>

                    <div className="h-[450px] w-full mt-4">
                        {results.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={results} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                                    <YAxis hide />
                                    <Tooltip
                                        cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                                        contentStyle={{ borderRadius: '20px', backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }}
                                    />
                                    <Bar dataKey="votes" radius={[12, 12, 0, 0]} barSize={60}>
                                        {results.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center gap-4 border-2 border-dashed border-white/5 rounded-[2rem]">
                                <Loader2 className="text-slate-700 animate-spin" size={48} />
                                <p className="text-slate-500 font-bold tracking-widest uppercase text-xs">Waiting for Neural Relay Sync...</p>
                            </div>
                        )}
                    </div>
                </motion.div>

                {/* Action Panel & Secondary Analytics */}
                <div className="space-y-10">
                    <motion.div
                        initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }}
                        className="bg-slate-900 border border-white/5 p-10 rounded-[3rem] shadow-3xl overflow-hidden relative"
                    >
                        <div className="absolute -top-10 -right-10 w-40 h-40 bg-red-500/10 rounded-full blur-3xl"></div>
                        <h3 className="text-xl font-bold mb-8 flex items-center gap-2">
                            <StopCircle size={20} className="text-red-500" /> Node Controls
                        </h3>
                        <div className="space-y-4">
                            <ActionButton label="Halt Election" desc="Immediate system freeze" color="bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20" />
                            <ActionButton label="Clear Ledger" desc="Reset all current tallies" color="bg-white/5 text-slate-400 border-white/10 hover:bg-white/10" />
                            <ActionButton label="Download Audit" desc="Generate encrypted PDF" color="bg-primary-500/10 text-primary-400 border-primary-500/20 hover:bg-primary-500/20" />
                        </div>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}
                        className="glass p-10 rounded-[3rem] border border-white/5"
                    >
                        <h3 className="text-xl font-bold mb-8 flex items-center gap-2 uppercase tracking-tighter italic font-black">
                            <ShieldCheck size={20} className="text-primary-500" /> Integrity Log
                        </h3>
                        <div className="space-y-6">
                            <LogItem type="success" time="1m" action="Block Validated" user="Node-77" />
                            <LogItem type="success" time="4m" action="Auth Success" user="Voter-82" />
                            <LogItem type="info" time="12m" action="Sync Complete" user="System" />
                            <LogItem type="error" time="18m" action="Auth Reject" user="Proxy-01" />
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
}

function StatCard({ icon, label, value, suffix }) {
    return (
        <motion.div
            whileHover={{ y: -5 }}
            className="glass p-8 rounded-[2.5rem] border border-white/5 flex flex-col justify-between group h-full shadow-lg"
        >
            <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center text-xl mb-6 transition-all group-hover:bg-primary-500 group-hover:text-slate-950 shadow-inner">
                {icon}
            </div>
            <div>
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] mb-1">{label}</p>
                <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black italic tracking-tighter">{value}</span>
                    {suffix && <span className="text-xs font-bold text-slate-600">{suffix}</span>}
                </div>
            </div>
        </motion.div>
    );
}

function ActionButton({ label, desc, color }) {
    return (
        <button className={`w-full p-5 rounded-2xl border text-left transition-all group ${color}`}>
            <p className="font-bold text-sm mb-0.5">{label}</p>
            <p className="text-[10px] opacity-60 uppercase tracking-widest font-black">{desc}</p>
        </button>
    );
}

function LogItem({ type, time, action, user }) {
    const dotColor = {
        success: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]',
        info: 'bg-primary-500 shadow-[0_0_8px_rgba(14,165,233,0.5)]',
        error: 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]'
    };

    return (
        <div className="flex justify-between items-center group">
            <div className="flex items-center gap-4">
                <div className={`w-2 h-2 rounded-full ${dotColor[type]}`}></div>
                <div>
                    <p className="text-sm font-bold text-slate-200 group-hover:text-white transition-colors">{action}</p>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{user}</p>
                </div>
            </div>
            <span className="text-[10px] font-black text-slate-600">{time} AGO</span>
        </div>
    );
}

function Loader2(props) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
            <path d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
    );
}
