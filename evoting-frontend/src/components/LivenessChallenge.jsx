import { useState, useRef, useEffect, useCallback } from 'react';
import Webcam from 'react-webcam';
import api from '../api';
import { Eye, Smile, CircleDot, ArrowLeft, ArrowRight, ArrowUp, Loader2, ShieldCheck, AlertTriangle, RefreshCcw, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// Icon map for each challenge action
const ACTION_ICONS = {
    blink: Eye,
    smile: Smile,
    open_mouth: CircleDot,
};

const PHASE = {
    LOADING: 'loading',
    INITIALIZING_CAMERA: 'initializing_camera',
    CHALLENGE_READY: 'challenge_ready', // Unified start state
    CAPTURING: 'capturing',
    VERIFYING: 'verifying',
    PASSED: 'passed',
    FAILED: 'failed',
};

const TOTAL_FRAMES = 25;
const CAPTURE_INTERVAL_MS = 180; // Slower rate allows for clearer motion between frames

export default function LivenessChallenge({ onComplete, onError }) {
    const [phase, setPhase] = useState(PHASE.LOADING);
    const [challenge, setChallenge] = useState(null);
    const [currentStep, setCurrentStep] = useState(1);
    const [isCameraReady, setIsCameraReady] = useState(false);
    const [statusMsg, setStatusMsg] = useState('Initializing Camera...');
    const [countdown, setCountdown] = useState(3);
    const [captureProgress, setCaptureProgress] = useState(0);
    const [checks, setChecks] = useState(null);
    const [auditData, setAuditData] = useState(null);
    const [errorMsg, setErrorMsg] = useState('');
    const webcamRef = useRef(null);
    const framesRef = useRef([]);
    const firstFrameRef = useRef(null);
    const captureTimerRef = useRef(null);

    useEffect(() => {
        fetchChallenge(1);
        return () => {
            if (captureTimerRef.current) clearInterval(captureTimerRef.current);
        };
    }, []);

    // Start countdown ONLY when both challenge is loaded AND camera is ready
    useEffect(() => {
        console.log(`[LIVENESS] Effect checking state: challenge=${!!challenge}, isCameraReady=${isCameraReady}, phase=${phase}`);
        if (challenge && isCameraReady && phase === PHASE.INITIALIZING_CAMERA) {
            console.log("[LIVENESS] Conditions met! Moving to CHALLENGE_READY and starting countdown.");
            setPhase(PHASE.CHALLENGE_READY);
            setStatusMsg('Camera active');
            setTimeout(() => {
                startCountdown();
            }, 1000);
        }
    }, [challenge, isCameraReady, phase]);

    const fetchChallenge = async () => {
        console.log("[LIVENESS] Fetching challenge...");
        // Only set opaque loading on first initialization if we aren't already further along
        if (phase === PHASE.LOADING || phase === PHASE.INITIALIZING_CAMERA) {
            setPhase(PHASE.LOADING);
        }
        setErrorMsg('');
        try {
            const res = await api.get(`/auth/liveness-challenge?step=1`);
            console.log("[LIVENESS] Challenge fetched:", res.data);
            setChallenge(res.data);
            // Always set phase to INITIALIZING_CAMERA and let the useEffect handle transitioning to CHALLENGE_READY
            // This prevents stale closure issues from the first render.
            setPhase(PHASE.INITIALIZING_CAMERA);
        } catch (err) {
            console.error("[LIVENESS] Challenge fetch failed:", err);
            setErrorMsg('Could not fetch liveness challenge.');
            setPhase(PHASE.FAILED);
        }
    };

    const handleCameraReady = () => {
        console.log("[LIVENESS] Webcam stream active (onUserMedia fired)");
        setIsCameraReady(true);
        setErrorMsg('');
    };

    const handleCameraError = (err) => {
        console.error("[LIVENESS] Webcam error:", err);
        setErrorMsg("Camera access denied or failed. Please check browser permissions and ensure no other app is using the camera.");
        setPhase(PHASE.FAILED);
    };

    // 2. Countdown before auto-capture
    const startCountdown = () => {
        setCountdown(3);
        let count = 3;
        const timer = setInterval(() => {
            count--;
            setCountdown(count);
            if (count <= 0) {
                clearInterval(timer);
                startCapture();
            }
        }, 1000);
    };

    // 3. Submit frames for liveness verification
    const submitFrames = async () => {
        setPhase(PHASE.VERIFYING);
        setStatusMsg('Analyzing facial patterns...');
        try {
            const res = await api.post('/auth/verify-liveness', {
                challengeId: challenge.challengeId,
                frames: framesRef.current,
            });

            setChecks(res.data.checks);
            setAuditData(res.data.audit);

            if (res.data.passed) {
                console.log("[LIVENESS] ✅ Step Passed:", res.data.checks);
                setStatusMsg('Liveness verified');
                if (!firstFrameRef.current) {
                    firstFrameRef.current = framesRef.current[Math.floor(framesRef.current.length / 2)];
                }

                setPhase(PHASE.PASSED);
                setTimeout(() => {
                    onComplete(res.data.livenessToken, firstFrameRef.current);
                }, 1500);
            } else {
                console.warn("[LIVENESS] ❌ Step Failed:", res.data.checks);
                setStatusMsg('Liveness failed');
                setErrorMsg(res.data.reason || 'Liveness check failed');
                setPhase(PHASE.FAILED);
            }
        } catch (err) {
            const msg = err.response?.data?.reason || err.response?.data?.error || 'Liveness verification failed';
            setErrorMsg(msg);
            setChecks(err.response?.data?.checks || null);
            setAuditData(err.response?.data?.audit || null);
            setPhase(PHASE.FAILED);
            if (onError) onError(msg);
        }
    };

    // 4. Auto-capture frames
    const startCapture = () => {
        console.log("[LIVENESS] Starting capture sequence...");
        setPhase(PHASE.CAPTURING);
        framesRef.current = [];
        setCaptureProgress(0);

        let captured = 0;
        let attempts = 0;
        const maxAttempts = TOTAL_FRAMES * 3; // Allow some failed frames

        captureTimerRef.current = setInterval(() => {
            attempts++;

            if (webcamRef.current) {
                const video = webcamRef.current.video;
                // Double check if video is actually playing and ready
                if (video && video.readyState >= 2) {
                    const screenshot = webcamRef.current.getScreenshot();
                    if (screenshot) {
                        framesRef.current.push(screenshot);
                        captured++;
                        setCaptureProgress(Math.round((captured / TOTAL_FRAMES) * 100));
                    }
                }
            }

            if (captured >= TOTAL_FRAMES) {
                console.log(`[LIVENESS] Capture complete. Collected ${captured} frames.`);
                clearInterval(captureTimerRef.current);
                submitFrames();
            } else if (attempts >= maxAttempts) {
                console.error(`[LIVENESS] Capture timed out. Only got ${captured}/${TOTAL_FRAMES} frames.`);
                clearInterval(captureTimerRef.current);
                setErrorMsg("Camera capture timeout. Please ensure your webcam is working and try again.");
                setPhase(PHASE.FAILED);
            }
        }, CAPTURE_INTERVAL_MS);
    };

    const handleRetry = () => {
        framesRef.current = [];
        firstFrameRef.current = null;
        setCaptureProgress(0);
        setChallenge(null); // Reset challenge to trigger "Refreshing" UI
        setChecks(null);
        setAuditData(null);
        setErrorMsg('');

        // If camera is already ready, go straight to READY state to keep camera visible
        if (isCameraReady) {
            setPhase(PHASE.CHALLENGE_READY);
        }

        fetchChallenge(1);
    };

    const ActionIcon = challenge ? (ACTION_ICONS[challenge.action] || Eye) : Eye;

    const videoConstraints = {
        width: { ideal: 640 },
        height: { ideal: 480 },
        facingMode: 'user',
    };

    return (
        <div className="flex flex-col items-center w-full max-w-md mx-auto">
            {/* Camera viewport */}
            <div className="relative w-full aspect-square rounded-[2.5rem] overflow-hidden border-4 border-white/10 shadow-2xl bg-slate-900">
                <Webcam
                    audio={false}
                    ref={webcamRef}
                    mirrored={true}
                    screenshotFormat="image/jpeg"
                    className="w-full h-full object-cover"
                    videoConstraints={videoConstraints}
                    onUserMedia={handleCameraReady}
                    onUserMediaError={handleCameraError}
                />

                {/* Overlay based on phase */}
                <AnimatePresence mode="wait">
                    {/* Challenge instruction overlay */}
                    {(phase === PHASE.CHALLENGE_READY || phase === PHASE.LOADING || phase === PHASE.INITIALIZING_CAMERA) && (
                        <motion.div
                            key="challenge-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px] flex flex-col items-center justify-center z-20 p-8"
                        >
                            {(phase === PHASE.LOADING || phase === PHASE.INITIALIZING_CAMERA) ? (
                                <>
                                    <Loader2 size={48} className="text-primary-500 animate-spin mb-4" />
                                    <p className="text-white font-bold tracking-widest text-xs uppercase">
                                        {statusMsg}
                                    </p>
                                    {!isCameraReady && phase === PHASE.INITIALIZING_CAMERA && (
                                        <p className="text-slate-400 text-[10px] mt-2 italic">Webcam starting up, please wait...</p>
                                    )}
                                </>
                            ) : (
                                <>
                                    <motion.div
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        transition={{ type: 'spring', stiffness: 200, damping: 15 }}
                                        className="w-24 h-24 rounded-3xl bg-primary-500/20 flex items-center justify-center mb-6"
                                    >
                                        <ShieldCheck size={48} className="text-primary-500" />
                                    </motion.div>

                                    <h3 className="text-white text-xl font-black mb-2 text-center text-balance">
                                        {challenge?.instruction || 'Liveness Verification'}
                                    </h3>

                                    <p className="text-slate-400 text-sm mb-8 text-center px-4">
                                        Action required: <strong>{challenge?.instruction}</strong>
                                    </p>

                                    <motion.div
                                        key={countdown}
                                        initial={{ scale: 2, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        exit={{ scale: 0.5, opacity: 0 }}
                                        className="w-20 h-20 rounded-full bg-primary-500 flex items-center justify-center shadow-[0_0_40px_rgba(14,165,233,0.5)]"
                                    >
                                        <span className="text-slate-950 text-3xl font-black">{countdown}</span>
                                    </motion.div>

                                    <p className="text-primary-400 text-[10px] mt-6 font-bold uppercase tracking-[0.3em]">Starting in {countdown}s</p>
                                </>
                            )}

                            {/* Subtle loading indicator for background challenge refresh */}
                            {!challenge && phase === PHASE.CHALLENGE_READY && (
                                <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm flex flex-col items-center justify-center">
                                    <Loader2 className="animate-spin text-primary-500 mb-2" size={32} />
                                    <p className="text-white text-[10px] font-bold uppercase">Refreshing Challenge...</p>
                                </div>
                            )}
                        </motion.div>
                    )}

                    {/* Capturing overlay */}
                    {phase === PHASE.CAPTURING && (
                        <motion.div
                            key="capture-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 flex flex-col items-center justify-between z-20 pointer-events-none p-6"
                        >
                            {/* Top instruction */}
                            <div className="bg-slate-950/80 backdrop-blur-xl px-6 py-3 rounded-2xl border border-primary-500/30 flex items-center gap-3 shadow-xl">
                                <ActionIcon size={20} className="text-primary-500" />
                                <span className="text-primary-400 font-bold text-sm tracking-wide uppercase">{challenge?.instruction}</span>
                            </div>

                            {/* Scanning ring */}
                            <div className="w-64 h-80 border-2 border-primary-500/50 rounded-full animate-pulse shadow-[0_0_30px_rgba(14,165,233,0.2)]" />

                            {/* Progress bar */}
                            <div className="w-full max-w-xs">
                                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                                    <motion.div
                                        className="h-full bg-gradient-to-r from-primary-500 to-cyan-400 rounded-full"
                                        animate={{ width: `${captureProgress}%` }}
                                        transition={{ duration: 0.1 }}
                                    />
                                </div>
                                <p className="text-center text-[10px] text-primary-400 font-bold mt-2 uppercase tracking-widest">
                                    Capturing frames... {captureProgress}%
                                </p>
                            </div>
                        </motion.div>
                    )}

                    {/* Verifying overlay */}
                    {phase === PHASE.VERIFYING && (
                        <motion.div
                            key="verify-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-slate-950/80 backdrop-blur-lg flex flex-col items-center justify-center z-20"
                        >
                            <Loader2 size={56} className="text-primary-500 animate-spin mb-4" />
                            <p className="text-white font-bold text-sm">{statusMsg}</p>
                            <p className="text-slate-500 text-xs mt-2 uppercase tracking-widest font-bold">MediaPipe Neural Pipeline</p>
                        </motion.div>
                    )}

                    {/* Passed overlay */}
                    {phase === PHASE.PASSED && (
                        <motion.div
                            key="passed-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-emerald-950/80 backdrop-blur-lg flex flex-col items-center justify-center z-20"
                        >
                            <motion.div
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={{ type: 'spring', stiffness: 200 }}
                            >
                                <CheckCircle2 size={72} className="text-emerald-400 mb-4" />
                            </motion.div>
                            <p className="text-emerald-300 font-black text-xl">Liveness Verified</p>
                            <p className="text-emerald-500/70 text-xs mt-2">Face verification in progress...</p>
                        </motion.div>
                    )}

                    {/* Failed overlay - Made semi-transparent to keep camera visible */}
                    {phase === PHASE.FAILED && (
                        <motion.div
                            key="failed-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm flex flex-col items-center justify-center z-20 p-8"
                        >
                            {/* Debug Information */}
                            {(checks?.motion || auditData) && (
                                <div className="w-full max-w-sm bg-slate-900/80 border border-white/5 rounded-2xl p-4 mb-6 shadow-2xl backdrop-blur-xl">
                                    <h4 className="text-[10px] text-primary-400 font-bold uppercase tracking-[0.2em] mb-4 flex items-center justify-between">
                                        Audit Pipeline Logs
                                        <span className={`px-2 py-0.5 rounded-full ${checks?.motion?.passed ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                                            {checks?.motion?.passed ? 'PASS' : 'FAIL'}
                                        </span>
                                    </h4>

                                    <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                                        <div className="space-y-1">
                                            <p className="text-slate-500 text-[9px] uppercase tracking-wider">Blink Detected</p>
                                            <p className={`text-xs font-mono font-bold ${checks?.blink ? 'text-emerald-400' : 'text-slate-400'}`}>
                                                {checks?.blink ? 'TRUE' : 'FALSE'}
                                            </p>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-slate-500 text-[9px] uppercase tracking-wider">Smile Detected</p>
                                            <p className={`text-xs font-mono font-bold ${checks?.smile ? 'text-emerald-400' : 'text-slate-400'}`}>
                                                {checks?.smile ? 'TRUE' : 'FALSE'}
                                            </p>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-slate-500 text-[9px] uppercase tracking-wider">Mouth Open</p>
                                            <p className={`text-xs font-mono font-bold ${checks?.open_mouth ? 'text-emerald-400' : 'text-slate-400'}`}>
                                                {checks?.open_mouth ? 'TRUE' : 'FALSE'}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-4 pt-4 border-t border-white/5">
                                        <p className="text-slate-500 text-[9px] uppercase tracking-wider mb-1">Challenge Outcome</p>
                                        <div className="flex items-center gap-2">
                                            <div className={`w-1.5 h-1.5 rounded-full ${checks?.[challenge?.action] ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                                            <p className={`text-[11px] font-bold ${checks?.[challenge?.action] ? 'text-emerald-400' : 'text-red-400'}`}>
                                                {checks?.[challenge?.action] ? `SUCCESS: ${challenge?.action}` : `MISSING: ${challenge?.action}`}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="flex flex-col gap-3 w-full max-w-xs">
                                <button
                                    onClick={handleRetry}
                                    disabled={!challenge && phase === PHASE.CHALLENGE_READY}
                                    className={`w-full py-4 rounded-2xl font-black text-sm transition-all active:scale-95 flex items-center justify-center gap-2 shadow-lg ${(!challenge && phase === PHASE.CHALLENGE_READY)
                                        ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                        : 'bg-primary-500 hover:bg-primary-400 text-slate-950 shadow-[0_0_20px_rgba(14,165,233,0.3)]'
                                        }`}
                                >
                                    {(!challenge && phase === PHASE.CHALLENGE_READY) ? (
                                        <><Loader2 className="animate-spin" size={18} /> Refreshing...</>
                                    ) : (
                                        <><RefreshCcw size={18} /> Try Again</>
                                    )}
                                </button>
                                <p className="text-slate-500 text-[10px] text-center px-4">
                                    Tip: Make sure you are in a well-lit area and perform the requested action clearly.
                                </p>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Status text below camera */}
            <div className="mt-6 text-center">
                {phase === PHASE.CHALLENGE_READY && (
                    <div className="flex items-center gap-2 text-primary-400 text-xs font-bold uppercase tracking-widest">
                        <ShieldCheck size={14} />
                        <span>Anti-Spoofing Protocol Active</span>
                    </div>
                )}
                {phase === PHASE.CAPTURING && (
                    <p className="text-primary-400 text-xs font-bold uppercase tracking-widest animate-pulse">
                        Perform the action now
                    </p>
                )}
            </div>
        </div>
    );
}
