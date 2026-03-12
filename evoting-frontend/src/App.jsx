import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useState, useEffect, useLayoutEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Lenis from 'lenis';

import Navbar from './components/Navbar';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Vote from './pages/Vote';
import AdminDashboard from './pages/AdminDashboard';
import ThreeBackground from './components/ThreeBackground';

function SmoothScroll({ children }) {
  useLayoutEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }

    requestAnimationFrame(raf);

    return () => {
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}

function PageWrapper({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function AnimatedRoutes({ user, setUser }) {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageWrapper><Home /></PageWrapper>} />
        <Route path="/login" element={<PageWrapper><Login setUser={setUser} /></PageWrapper>} />
        <Route path="/register" element={<PageWrapper><Register /></PageWrapper>} />
        <Route path="/vote" element={user ? <PageWrapper><Vote user={user} /></PageWrapper> : <Navigate to="/login" />} />
        <Route path="/admin" element={user?.role === 'admin' ? <PageWrapper><AdminDashboard /></PageWrapper> : <Navigate to="/" />} />
      </Routes>
    </AnimatePresence>
  );
}

function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
  }, []);

  return (
    <Router>
      <SmoothScroll>
        <div className="relative min-h-screen text-slate-100 selection:bg-primary-500/30">
          <ThreeBackground />
          <Navbar user={user} setUser={setUser} />
          <main className="relative z-10">
            <AnimatedRoutes user={user} setUser={setUser} />
          </main>
          <footer className="relative z-10 py-12 px-6 border-t border-white/5 bg-slate-950/50 backdrop-blur-sm">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
              <div className="flex items-center gap-2 text-xl font-bold text-primary-400">
                E-Vote <span className="text-sm font-medium text-slate-500 underline underline-offset-4 decoration-primary-500/30">v2.0</span>
              </div>
              <p className="text-slate-500 text-sm">© 2026 E-Voting System. Future-Proofed Encryption & Transparency.</p>
              <div className="flex gap-4 text-xs font-semibold text-slate-400 uppercase tracking-widest">
                <a href="#" className="hover:text-primary-400">Privacy</a>
                <a href="#" className="hover:text-primary-400">Security</a>
                <a href="#" className="hover:text-primary-400">Contact</a>
              </div>
            </div>
          </footer>
        </div>
      </SmoothScroll>
    </Router>
  );
}

export default App;
