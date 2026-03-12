import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Vote, User, LogOut, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Navbar({ user, setUser }) {
    const navigate = useNavigate();
    const location = useLocation();

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
        navigate('/');
    };

    return (
        <nav className="fixed top-0 left-0 right-0 z-[100] px-6 py-6 pointer-events-none">
            <div className="max-w-7xl mx-auto flex justify-between items-center glass p-4 px-8 rounded-3xl border border-white/10 shadow-[0_20px_40px_rgba(0,0,0,0.3)] pointer-events-auto">
                <Link to="/" className="flex items-center gap-3 group">
                    <div className="w-10 h-10 bg-primary-500 rounded-xl flex items-center justify-center text-slate-950 transition-transform group-hover:scale-110 shadow-[0_0_20px_rgba(14,165,233,0.3)]">
                        <Vote size={24} />
                    </div>
                    <div className="flex flex-col">
                        <span className="text-xl font-black tracking-tighter leading-none italic uppercase">E-<span className="text-primary-400">Vote</span></span>
                        <span className="text-[8px] font-bold text-slate-500 uppercase tracking-widest leading-none mt-1">Secured by AI</span>
                    </div>
                </Link>

                <div className="flex items-center gap-8">
                    <div className="hidden md:flex items-center gap-6">
                        <NavLink to="/" label="Platform" active={location.pathname === '/'} />
                        {user ? (
                            <>
                                {user.role === 'admin' && (
                                    <NavLink to="/admin" label="Dashboard" active={location.pathname === '/admin'} icon={<LayoutDashboard size={14} />} />
                                )}
                                <NavLink to="/vote" label="Voting Session" active={location.pathname === '/vote'} icon={<ShieldCheck size={14} />} />
                            </>
                        ) : (
                            <NavLink to="/register" label="Register Identity" active={location.pathname === '/register'} />
                        )}
                    </div>

                    <div className="flex items-center gap-4 pl-8 border-l border-white/10">
                        {user ? (
                            <div className="flex items-center gap-6">
                                <div className="flex flex-col items-end">
                                    <span className="text-xs font-black text-white italic">{user.name}</span>
                                    <span className="text-[8px] font-bold text-primary-400 uppercase tracking-widest">Authenticated</span>
                                </div>
                                <button
                                    onClick={handleLogout}
                                    className="w-10 h-10 rounded-xl bg-red-400/10 text-red-400 flex items-center justify-center hover:bg-red-400 hover:text-white transition-all active:scale-95"
                                    title="Terminate Session"
                                >
                                    <LogOut size={20} />
                                </button>
                            </div>
                        ) : (
                            <Link
                                to="/login"
                                className="bg-white text-slate-950 px-6 py-2.5 rounded-xl font-black text-sm hover:bg-primary-400 transition-all active:scale-95 shadow-xl shadow-white/5 uppercase italic"
                            >
                                Access Portal
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        </nav>
    );
}

function NavLink({ to, label, active, icon }) {
    return (
        <Link
            to={to}
            className={`relative py-1 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-colors ${active ? 'text-primary-400' : 'text-slate-400 hover:text-white'
                }`}
        >
            {icon} {label}
            {active && (
                <motion.div layoutId="nav-underline" className="absolute -bottom-1 left-0 right-0 h-0.5 bg-primary-500 rounded-full" />
            )}
        </Link>
    );
}
