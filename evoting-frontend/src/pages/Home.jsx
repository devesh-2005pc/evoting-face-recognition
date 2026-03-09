import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, UserCheck, BarChart3, MoveRight, Lock, Eye, Zap } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export default function Home() {
    const navigate = useNavigate();
    const heroRef = useRef(null);
    const featureRef = useRef(null);

    useEffect(() => {
        // Hero Animations
        const ctx = gsap.context(() => {
            gsap.from('.hero-title', {
                opacity: 0,
                y: 100,
                duration: 1.5,
                ease: 'power4.out',
                stagger: 0.2
            });

            gsap.from('.hero-desc', {
                opacity: 0,
                y: 30,
                duration: 1,
                delay: 0.8,
                ease: 'power3.out'
            });

            gsap.from('.hero-btn', {
                opacity: 0,
                scale: 0.8,
                duration: 0.8,
                delay: 1.2,
                ease: 'back.out(1.7)',
                stagger: 0.2
            });

            // Feature Cards Scroll Animation
            gsap.from('.feature-card', {
                scrollTrigger: {
                    trigger: '.feature-grid',
                    start: 'top 80%',
                },
                opacity: 0,
                y: 60,
                duration: 0.8,
                stagger: 0.2,
                ease: 'power3.out'
            });

            // Parallax Effect for Background Elements
            gsap.to('.hero-bg-node', {
                yPercent: -20,
                ease: 'none',
                scrollTrigger: {
                    trigger: heroRef.current,
                    scrub: true
                }
            });
        }, heroRef);

        return () => ctx.revert();
    }, []);

    return (
        <div className="flex flex-col items-center overflow-x-hidden" ref={heroRef}>
            {/* Hero Section */}
            <section className="relative w-full min-h-screen flex flex-col items-center justify-center px-6 pt-20">
                <div className="absolute top-1/4 -left-20 w-96 h-96 bg-primary-600/10 rounded-full blur-[120px] hero-bg-node"></div>
                <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-purple-600/10 rounded-full blur-[120px] hero-bg-node"></div>

                <div className="z-10 text-center flex flex-col items-center">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-primary-400 text-xs font-bold uppercase tracking-[0.2em] mb-8 hero-title">
                        <Zap size={14} className="animate-pulse" />
                        Empowering Democracy with AI
                    </div>
                    <h1 className="text-6xl md:text-8xl font-black text-center mb-8 leading-[0.9] hero-title">
                        SECURE. <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-400 to-purple-500">TRANSPARENT.</span> <br />
                        UNBIASED.
                    </h1>
                    <p className="text-lg md:text-xl text-slate-400 mb-12 max-w-2xl text-center hero-desc leading-relaxed">
                        The world's first decentralized e-voting platform integrated with
                        <span className="text-slate-100 font-semibold px-2">Biometric Face Recognition</span>
                        and multi-layered blockchain safety protocols.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-6 hero-btn">
                        <button
                            onClick={() => navigate('/register')}
                            className="group relative bg-white text-slate-950 px-10 py-4 rounded-2xl font-bold text-lg flex items-center gap-3 hover:scale-105 active:scale-95 transition-all shadow-[0_0_40px_rgba(255,255,255,0.2)]"
                        >
                            Start Registration
                            <MoveRight className="group-hover:translate-x-1 transition-transform" />
                        </button>
                        <button
                            onClick={() => navigate('/login')}
                            className="bg-white/5 backdrop-blur-md text-white border border-white/10 px-10 py-4 rounded-2xl font-bold text-lg hover:bg-white/10 active:scale-95 transition-all"
                        >
                            Voter Login
                        </button>
                    </div>
                </div>

                {/* Floating UI Elements (Simulated 3D) */}
                <div className="hidden lg:block absolute bottom-20 left-10 p-4 glass rounded-2xl border border-white/10 hero-btn translate-y-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center text-emerald-500">
                            <ShieldCheck size={20} />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">System Status</p>
                            <p className="text-sm font-bold text-white">Encryption: Active</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Security Features Section */}
            <section className="w-full max-w-7xl mx-auto py-32 px-6" ref={featureRef}>
                <div className="text-center mb-24">
                    <h2 className="text-4xl md:text-5xl font-black mb-6">Built for Unmatched Security</h2>
                    <p className="text-slate-500 text-lg max-w-2xl mx-auto">
                        Our platform leverages cutting-edge technology to ensure that every vote is tamper-proof and verifiable.
                    </p>
                </div>

                <div className="grid md:grid-cols-3 gap-8 feature-grid">
                    <FeatureCard
                        icon={<UserCheck size={32} />}
                        title="Biometric Auth"
                        desc="Advanced facial recognition ensures identity verification with 99.9% accuracy via DeepFace AI."
                        color="blue"
                    />
                    <FeatureCard
                        icon={<Lock size={32} />}
                        title="Multi-Step OTP"
                        desc="Secure session management with time-sensitive encrypted codes sent to registered emails."
                        color="purple"
                    />
                    <FeatureCard
                        icon={<BarChart3 size={32} />}
                        title="Live Transparency"
                        desc="Observe the democratic process in real-time with automated result verification systems."
                        color="emerald"
                    />
                </div>
            </section>

            {/* Visual Quote / CTA */}
            <section className="w-full py-40 flex items-center justify-center relative overflow-hidden px-6">
                <div className="absolute inset-0 bg-primary-600/5 -skew-y-3"></div>
                <div className="relative z-10 text-center max-w-3xl">
                    <p className="text-3xl md:text-5xl font-bold leading-tight mb-12">
                        "The future of democracy isn't just digital—it's <span className="underline decoration-primary-500 underline-offset-8">verifiable</span>."
                    </p>
                    <div className="flex justify-center gap-2">
                        {[1, 2, 3, 4, 5].map(i => (
                            <div key={i} className="w-2 h-2 rounded-full bg-primary-600/30"></div>
                        ))}
                    </div>
                </div>
            </section>
        </div>
    );
}

function FeatureCard({ icon, title, desc, color }) {
    const colors = {
        blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
        purple: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
        emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
    };

    return (
        <div className="feature-card group p-10 rounded-3xl bg-white/5 border border-white/10 hover:bg-white/[0.08] hover:border-white/20 transition-all">
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-8 transition-transform group-hover:scale-110 group-hover:rotate-3 ${colors[color]}`}>
                {icon}
            </div>
            <h3 className="text-2xl font-bold mb-4">{title}</h3>
            <p className="text-slate-400 leading-relaxed">{desc}</p>
        </div>
    );
}
