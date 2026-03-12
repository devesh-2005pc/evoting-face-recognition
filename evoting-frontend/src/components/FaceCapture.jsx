import { useState, useRef, useEffect, useCallback } from 'react';
import Webcam from 'react-webcam';
import { Camera, RefreshCcw, AlertTriangle, Loader2, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * FaceCapture Component
 *
 * Props:
 *   mode      — "register" (single capture, returns base64) or "login" (returns base64 for verify-face)
 *   onCapture — callback(base64Image) when capture is complete
 *   error     — external error message
 *   setError  — error setter
 *   loading   — external loading state
 */
const FaceCapture = ({ mode = "register", onCapture, error, setError, loading }) => {
    const [mountReady, setMountReady] = useState(false);
    const [isCameraReady, setIsCameraReady] = useState(false);
    const [capturedPreview, setCapturedPreview] = useState(null);
    const [biometricVerified, setBiometricVerified] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const webcamRef = useRef(null);
    const cameraStarted = useRef(false);
    const [permissionState, setPermissionState] = useState(null);
    const [retryCount, setRetryCount] = useState(0);

    // Permission state (best-effort, safely wrapped for broader browser support)
    useEffect(() => {
        try {
            if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
                navigator.permissions.query({ name: 'camera' }).then(result => {
                    setPermissionState(result.state);
                    result.onchange = () => setPermissionState(result.state);
                }).catch(() => {
                    // Permissions API not fully supported — fall back silently.
                });
            }
        } catch {
            // Some browsers throw on unsupported permission names; ignore.
        }
    }, []);

    // Camera Initialization
    useEffect(() => {
        if (biometricVerified) return;

        cameraStarted.current = false;
        setMountReady(false);
        setIsCameraReady(false);

        const timer = setTimeout(() => {
            if (!cameraStarted.current && !biometricVerified) {
                setMountReady(true);
                cameraStarted.current = true;
            }
        }, 800);

        return () => {
            clearTimeout(timer);
            stopCamera();
            cameraStarted.current = false;
        };
    }, [retryCount, biometricVerified]);

    const stopCamera = () => {
        if (webcamRef.current?.video?.srcObject) {
            const stream = webcamRef.current.video.srcObject;
            stream.getTracks().forEach(track => track.stop());
            webcamRef.current.video.srcObject = null;
        }
    };

    const handleCapture = useCallback(async () => {
        if (!webcamRef.current || biometricVerified || isUploading) return;
        const imageSrc = webcamRef.current.getScreenshot();
        if (!imageSrc) {
            setError('Camera session not ready for capture.');
            return;
        }

        setCapturedPreview(imageSrc);
        setIsUploading(true);
        setError('');

        try {
            // In both modes, we now return the base64 image directly
            // The parent component handles sending it to the appropriate API
            stopCamera();
            setBiometricVerified(true);
            onCapture(imageSrc); // Always return base64
        } catch (err) {
            console.error("Capture error:", err);
            setError("Failed to process biometric data.");
            setCapturedPreview(null);
        } finally {
            setIsUploading(false);
        }
    }, [onCapture, setError, biometricVerified, isUploading, mode]);

    const handleReset = () => {
        setCapturedPreview(null);
        setBiometricVerified(false);
        onCapture(null);
        setIsCameraReady(false);
        setError('');
        setRetryCount(prev => prev + 1);
    };

    const handleRetry = () => {
        setError('');
        setRetryCount(prev => prev + 1);
    };

    const handleUserMedia = () => {
        setIsCameraReady(true);
        setError('');
    };

    const handleUserMediaError = (err) => {
        if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
            setError("Permission Denied: Please authorize camera access in your browser.");
        } else if (err.name === "AbortError" || (err.message && err.message.includes("Timeout"))) {
            setError("Initial hardware response delayed. Please wait or check if another app is using your camera.");
        } else {
            setError(`Hardware Error: ${err.name || 'Access failed'}. ${err.message || ''}`);
        }
    };

    const videoConstraints = {
        width: { ideal: 640 },
        height: { ideal: 480 },
        facingMode: "user"
    };

    return (
        <div className="flex flex-col items-center w-full max-w-md mx-auto">
            <div className="relative w-full aspect-square rounded-[2.5rem] overflow-hidden border-4 border-white/10 shadow-2xl bg-slate-900 group">
                <AnimatePresence mode="wait">
                    {!capturedPreview ? (
                        <motion.div
                            key={`webcam-${retryCount}`}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="w-full h-full relative flex items-center justify-center"
                        >
                            {mountReady && !biometricVerified ? (
                                <Webcam
                                    audio={false}
                                    ref={webcamRef}
                                    mirrored={true}
                                    screenshotFormat="image/jpeg"
                                    onUserMedia={handleUserMedia}
                                    onUserMediaError={handleUserMediaError}
                                    className="w-full h-full object-cover grayscale-[0.2]"
                                    videoConstraints={videoConstraints}
                                />
                            ) : (
                                <div className="flex flex-col items-center gap-4">
                                    <Loader2 className="animate-spin text-primary-500" size={32} />
                                    <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Waking Hardware...</p>
                                </div>
                            )}

                            {/* Scanning UI */}
                            <div className="absolute inset-0 pointer-events-none">
                                <div className="absolute inset-0 border-[30px] border-slate-950/40"></div>
                                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-80 border-2 border-primary-500/20 rounded-full border-dashed animate-[spin_30s_linear_infinite]"></div>
                                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-80 border-2 border-primary-500/40 rounded-full">
                                    <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 bg-primary-500 rounded-full shadow-[0_0_15px_#0ea5e9]"></div>
                                    <div className="absolute inset-x-0 top-0 h-1 bg-primary-500 shadow-[0_0_15px_#0ea5e9] opacity-30 animate-[scan_3s_ease-in-out_infinite]"></div>
                                </div>
                            </div>

                            {/* Center Instruction Overlay */}
                            {isCameraReady && !isUploading && !loading && (
                                <div className="absolute top-10 left-1/2 -translate-x-1/2 z-10 w-full px-8 text-center">
                                    <motion.p
                                        initial={{ opacity: 0, y: -10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="text-white/90 text-sm font-black tracking-widest uppercase bg-slate-950/60 backdrop-blur-md px-4 py-2 rounded-xl inline-block border border-white/5"
                                    >
                                        Position your face in the frame
                                    </motion.p>
                                </div>
                            )}

                            {(loading || isUploading) && (
                                <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm flex flex-col items-center justify-center z-20">
                                    <Loader2 size={48} className="text-primary-500 animate-spin mb-4" />
                                    <p className="text-white font-bold tracking-widest text-xs uppercase">
                                        {isUploading ? "Capturing..." : "Mapping Bio-Nodes..."}
                                    </p>
                                </div>
                            )}
                        </motion.div>
                    ) : (
                        <motion.div
                            key="preview"
                            initial={{ scale: 1.1, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="w-full h-full relative"
                        >
                            <img src={capturedPreview} alt="captured" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-primary-500/10 mix-blend-overlay"></div>

                            {biometricVerified && (
                                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-emerald-500/90 text-white px-6 py-2 rounded-full text-xs font-bold uppercase tracking-widest flex items-center gap-2 shadow-lg">
                                    <CheckCircle2 size={14} /> Captured
                                </div>
                            )}

                            {(loading || isUploading) && (
                                <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm flex flex-col items-center justify-center z-20">
                                    <Loader2 size={48} className="text-primary-500 animate-spin mb-4" />
                                    <p className="text-white font-bold tracking-widest text-xs uppercase">Processing...</p>
                                </div>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {error && !biometricVerified && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-6 p-4 w-full rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-medium flex flex-col gap-3"
                >
                    <div className="flex items-center gap-3">
                        <AlertTriangle size={18} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                    {(error.includes("Timeout") || error.includes("Error")) && (
                        <button
                            onClick={handleRetry}
                            className="text-xs font-bold text-white bg-red-500/30 hover:bg-red-500/50 py-2.5 rounded-xl transition-all border border-red-500/40 active:scale-95"
                        >
                            <RefreshCcw size={14} className="inline mr-2" /> Force Component Reset
                        </button>
                    )}
                </motion.div>
            )}

            <div className="mt-8 flex flex-col items-center">
                <button
                    type="button"
                    onClick={!capturedPreview ? handleCapture : handleReset}
                    className={`px-10 py-4 rounded-2xl font-bold flex items-center gap-3 transition-all active:scale-95 ${!capturedPreview
                        ? (isCameraReady ? 'bg-primary-500 text-white shadow-[0_0_30px_rgba(14,165,233,0.3)] hover:scale-105' : 'bg-slate-800 text-slate-500 cursor-not-allowed')
                        : 'bg-white/10 text-white hover:bg-white/20'
                        }`}
                    disabled={(!capturedPreview && !isCameraReady) || loading || isUploading}
                >
                    {!capturedPreview ? <><Camera size={20} /> Capture Face</> : <><RefreshCcw size={20} /> Reset & Retake</>}
                </button>
                <p className="mt-4 text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] flex items-center gap-2">
                    {biometricVerified ? (
                        <span className="text-emerald-500 flex items-center gap-1">
                            <CheckCircle2 size={12} /> Face captured successfully
                        </span>
                    ) : (
                        permissionState === 'granted' ? 'Security Protocol: ACTIVE' : 'Awaiting Hardware Access'
                    )}
                </p>
            </div>
        </div>
    );
};

export default FaceCapture;
