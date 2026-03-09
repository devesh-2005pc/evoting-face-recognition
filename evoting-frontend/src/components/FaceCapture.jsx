import { useState, useRef, useEffect, useCallback } from 'react';
import Webcam from 'react-webcam';
import { Camera, RefreshCcw, AlertTriangle, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const FaceCapture = ({ onCapture, error, setError, loading, initialImage = null }) => {
    const [mountReady, setMountReady] = useState(false);
    const [isCameraReady, setIsCameraReady] = useState(false);
    const [faceImage, setFaceImage] = useState(initialImage);
    const webcamRef = useRef(null);
    const cameraStarted = useRef(false);
    const [permissionState, setPermissionState] = useState(null);
    const [retryCount, setRetryCount] = useState(0);

    // Permission state debugging
    useEffect(() => {
        if (navigator.permissions && navigator.permissions.query) {
            navigator.permissions.query({ name: 'camera' }).then(result => {
                setPermissionState(result.state);
                console.log("Camera permission state:", result.state);
                result.onchange = () => setPermissionState(result.state);
            });
        }
    }, []);

    // Stabilized Initialization Flow
    useEffect(() => {
        // Reset flag on unmount or retry
        cameraStarted.current = false;
        setMountReady(false);
        setIsCameraReady(false);

        // Initialization Delay (800ms as requested)
        // This gives Three.js and UI rendering time to settle
        const timer = setTimeout(() => {
            if (!cameraStarted.current) {
                setMountReady(true);
                cameraStarted.current = true;
                console.log("Initializing camera after 800ms delay...");
            }
        }, 800);

        return () => {
            clearTimeout(timer);
            stopCamera();
            cameraStarted.current = false;
        };
    }, [retryCount]);

    const stopCamera = () => {
        if (webcamRef.current && webcamRef.current.video && webcamRef.current.video.srcObject) {
            const stream = webcamRef.current.video.srcObject;
            stream.getTracks().forEach(track => {
                track.stop();
                console.log("Camera track stopped and released.");
            });
            webcamRef.current.video.srcObject = null;
        }
    };

    const handleCapture = useCallback(() => {
        if (!webcamRef.current) return;
        const imageSrc = webcamRef.current.getScreenshot();
        if (imageSrc) {
            setFaceImage(imageSrc);
            onCapture(imageSrc);
        } else {
            setError('Camera session not ready for capture.');
        }
    }, [onCapture, setError]);

    const handleReset = () => {
        setFaceImage(null);
        onCapture(null);
        setIsCameraReady(false);
        handleRetry(); // Force a fresh initialization
    };

    const handleRetry = () => {
        setError('');
        setRetryCount(prev => prev + 1);
    };

    const handleUserMedia = (stream) => {
        setIsCameraReady(true);
        setError('');
        console.log("Webcam stream successfully acquired.");
    };

    const handleUserMediaError = (err) => {
        console.error("Webcam error:", err);

        if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
            setError("Permission Denied: Please authorize camera access in your browser.");
        } else if (err.name === "AbortError" || err.message.includes("Timeout")) {
            setError("Camera Timeout: hardware is busy or slow to respond. Retrying in 2 seconds...");
            // Automatic retry logic
            setTimeout(() => {
                handleRetry();
            }, 2000);
        } else {
            setError(`Hardware Error: ${err.message || 'Access failed'}. Close other apps and try 'Retry'.`);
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
                    {!faceImage ? (
                        <motion.div
                            key={`webcam-${retryCount}`}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="w-full h-full relative flex items-center justify-center"
                        >
                            {mountReady ? (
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

                            {loading && (
                                <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm flex flex-col items-center justify-center z-20">
                                    <Loader2 size={48} className="text-primary-500 animate-spin mb-4" />
                                    <p className="text-white font-bold tracking-widest text-xs uppercase">Mapping Bio-Nodes...</p>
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
                            <img src={faceImage} alt="captured" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-primary-500/10 mix-blend-overlay"></div>
                            {loading && (
                                <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm flex flex-col items-center justify-center z-20">
                                    <Loader2 size={48} className="text-primary-500 animate-spin mb-4" />
                                    <p className="text-white font-bold tracking-widest text-xs uppercase">Verifying Stream...</p>
                                </div>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {error && (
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
                    onClick={!faceImage ? handleCapture : handleReset}
                    className={`px-10 py-4 rounded-2xl font-bold flex items-center gap-3 transition-all active:scale-95 ${!faceImage
                            ? (isCameraReady ? 'bg-primary-500 text-white shadow-[0_0_30px_rgba(14,165,233,0.3)] hover:scale-105' : 'bg-slate-800 text-slate-500 cursor-not-allowed')
                            : 'bg-white/10 text-white hover:bg-white/20'
                        }`}
                    disabled={(!faceImage && !isCameraReady) || loading}
                >
                    {!faceImage ? <><Camera size={20} /> Authenticate Bio-Link</> : <><RefreshCcw size={20} /> Reset Session</>}
                </button>
                <p className="mt-4 text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em]">
                    {permissionState === 'granted' ? 'Security Protocol: ACTIVE' : 'Awaiting Hardware Access'}
                </p>
            </div>
        </div>
    );
};

export default FaceCapture;
