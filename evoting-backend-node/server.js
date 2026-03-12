import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import dotenv from "dotenv";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";

// Configuration
dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Request logging
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
});

// ============================================================
// MongoDB Connection with Retry & Local Fallback
// ============================================================
let dbConnected = false;

const connectDB = async () => {
    // Build connection URIs to try
    const atlasURI = process.env.MONGO_URI;
    const localURI = "mongodb://127.0.0.1:27017/evoting_db";

    // Ensure atlas URI has a database name
    let primaryURI = atlasURI;
    if (atlasURI && !atlasURI.includes(".mongodb.net/evoting")) {
        primaryURI = atlasURI.replace(".mongodb.net/", ".mongodb.net/evoting_db?").replace("??", "?");
    }

    const urisToTry = [primaryURI, localURI].filter(Boolean);

    for (const uri of urisToTry) {
        const label = uri.includes("mongodb.net") ? "MongoDB Atlas" : "Local MongoDB";
        try {
            console.log(`[DB] Attempting connection to ${label}...`);
            await mongoose.connect(uri, {
                serverSelectionTimeoutMS: 8000,
                connectTimeoutMS: 8000,
            });
            dbConnected = true;
            console.log(`[DB] ✅ Connected successfully to ${label}`);
            return;
        } catch (err) {
            console.error(`[DB] ❌ ${label} failed: ${err.message}`);
        }
    }

    console.error("[DB] ⚠️  ALL MongoDB connections failed. Auth routes will return 503.");
    console.error("[DB] ⚠️  Upload and file-based features will still work.");
};

// Track connection state changes
mongoose.connection.on('connected', () => { dbConnected = true; });
mongoose.connection.on('disconnected', () => { dbConnected = false; });
mongoose.connection.on('error', (err) => {
    console.error("[DB] Connection error:", err.message);
    dbConnected = false;
});

// Middleware: check DB before routes that need it
const requireDB = (req, res, next) => {
    if (!dbConnected || mongoose.connection.readyState !== 1) {
        console.error(`[DB] Route ${req.path} blocked — MongoDB not connected (state: ${mongoose.connection.readyState})`);
        return res.status(503).json({
            error: "Database is not connected. Please check your MongoDB connection string in .env",
            hint: "Ensure MONGO_URI is correct and your IP is whitelisted in MongoDB Atlas",
            dbState: mongoose.connection.readyState
        });
    }
    next();
};

// ============================================================
// Schemas
// ============================================================
const imageSchema = new mongoose.Schema({
    filename: String,
    path: String,
    metadata: Object,
    createdAt: { type: Date, default: Date.now }
});
const Image = mongoose.model("Image", imageSchema);

const voterSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone: String,
    voterId: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    faceImagePath: String,
    faceEmbedding: { type: [Number], default: [] },  // 512-D ArcFace embedding
    hasVoted: { type: Boolean, default: false },
    role: { type: String, default: "voter" }
});
const Voter = mongoose.model("Voter", voterSchema);

// Python ML backend URL
const PYTHON_BACKEND = "http://127.0.0.1:5001";

const candidateSchema = new mongoose.Schema({
    name: { type: String, required: true },
    party: String,
    symbol: String,
    description: String,
    image: String,
    votes: { type: Number, default: 0 }
});
const Candidate = mongoose.model("Candidate", candidateSchema);

// Seed candidates on first connection
const seedCandidates = async () => {
    try {
        // Always re-seed: drop old candidates and insert fresh data
        await Candidate.deleteMany({});
        await Candidate.insertMany([
            { name: "Narendra Modi", party: "Bharatiya Janata Party (BJP)", symbol: "🪷", image: "/candidates/narendra_modi.png", description: "Current Prime Minister of India and senior BJP leader focused on economic growth, digital transformation, and infrastructure development." },
            { name: "Rahul Gandhi", party: "Indian National Congress (INC)", symbol: "✋", image: "/candidates/rahul_gandhi.png", description: "Senior Congress leader and Member of Parliament advocating social welfare, economic inclusion, and democratic governance." },
            { name: "Arvind Kejriwal", party: "Aam Aadmi Party (AAP)", symbol: "🧹", image: "/candidates/arvind_kejriwal.png", description: "Founder of AAP and former Chief Minister of Delhi known for education, healthcare, and anti-corruption policies." },
            { name: "Mamata Banerjee", party: "All India Trinamool Congress (TMC)", symbol: "🌸", image: "/candidates/mamata_banerjee.png", description: "Chief Minister of West Bengal and leader of TMC known for regional development initiatives." },
            { name: "Akhilesh Yadav", party: "Samajwadi Party (SP)", symbol: "🚲", image: "/candidates/akhilesh_yadav.png", description: "Former Chief Minister of Uttar Pradesh and leader of the Samajwadi Party focusing on youth development and infrastructure." },
        ]);
        console.log("[DB] ✅ Candidate seed data inserted (5 Indian political leaders).");
    } catch (err) {
        console.error("[DB] Seeding failed:", err.message);
    }
};
mongoose.connection.once('open', seedCandidates);

// ============================================================
// Multer (File Upload)
// ============================================================
const uploadDir = process.env.UPLOAD_PATH || "uploads";
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage });

// ============================================================
// OTP System
// ============================================================
const tempOTPs = new Map();

// Email Transporter
const emailTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

const sendOTPEmail = async (toEmail, otp, voterName) => {
    const mailOptions = {
        from: `"E-Vote Security" <${process.env.EMAIL_USER}>`,
        to: toEmail,
        subject: '🔐 Your E-Voting Verification Code',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 30px; background: #0f172a; color: #e2e8f0; border-radius: 16px;">
                <h2 style="color: #0ea5e9; margin-bottom: 8px;">E-Vote Security</h2>
                <p style="color: #94a3b8; font-size: 14px;">Hi ${voterName || 'Voter'},</p>
                <p style="color: #94a3b8; font-size: 14px;">Your one-time verification code is:</p>
                <div style="background: #1e293b; padding: 20px; border-radius: 12px; text-align: center; margin: 20px 0; border: 1px solid #334155;">
                    <span style="font-size: 36px; font-weight: bold; letter-spacing: 12px; color: #0ea5e9; font-family: monospace;">${otp}</span>
                </div>
                <p style="color: #64748b; font-size: 12px;">This code expires in <strong>5 minutes</strong>.</p>
                <p style="color: #64748b; font-size: 12px;">If you did not request this, please ignore this email.</p>
                <hr style="border: 1px solid #1e293b; margin: 20px 0;" />
                <p style="color: #475569; font-size: 10px; text-align: center;">E-Voting Platform • Secured by AI Biometrics</p>
            </div>
        `
    };

    try {
        if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
            await emailTransporter.sendMail(mailOptions);
            console.log(`[EMAIL] OTP sent to ${toEmail}`);
            return true;
        } else {
            console.log(`[DEV MODE] Email not configured. OTP for ${toEmail}: ${otp}`);
            return false;
        }
    } catch (err) {
        console.error(`[EMAIL ERROR] Failed to send to ${toEmail}:`, err.message);
        return false;
    }
};

// ============================================================
// API ROUTES
// ============================================================

// --- Image Upload (works WITHOUT MongoDB) ---
app.post("/api/upload", upload.single("image"), async (req, res) => {
    try {
        console.log("[UPLOAD] Request received");

        if (!req.file) {
            return res.status(400).json({ error: "No file received" });
        }

        const filePath = `uploads/${req.file.filename}`;
        console.log(`[UPLOAD] File saved to disk: ${filePath} (${req.file.size} bytes)`);

        // Try MongoDB metadata save (non-blocking)
        let dbRecord = null;
        if (dbConnected) {
            try {
                const newImage = new Image({ filename: req.file.filename, path: req.file.path });
                dbRecord = await newImage.save();
                console.log("[UPLOAD] Metadata saved to MongoDB");
            } catch (dbErr) {
                console.warn("[UPLOAD] MongoDB save skipped:", dbErr.message);
            }
        }

        res.status(200).json({
            success: true,
            message: "Image uploaded successfully",
            path: filePath,
            filename: req.file.filename,
            data: dbRecord
        });
    } catch (err) {
        console.error("[UPLOAD] Critical error:", err);
        res.status(500).json({ error: "Could not process image", details: err.message });
    }
});

// --- Auth: Register (REQUIRES MongoDB) ---
app.post("/api/auth/register", requireDB, async (req, res) => {
    try {
        const { name, email, phone, voterId, password, faceImage } = req.body;
        console.log(`[AUTH] Register request for voterId: ${voterId}`);

        if (!name || !email || !voterId || !password) {
            return res.status(400).json({ error: "Missing required fields: name, email, voterId, password" });
        }

        if (!faceImage) {
            return res.status(400).json({ error: "Face image is required for biometric enrollment" });
        }

        const existingVoter = await Voter.findOne({ $or: [{ voterId }, { email }] });
        if (existingVoter) {
            if (existingVoter.voterId === voterId) {
                return res.status(400).json({ error: "Voter ID already registered" });
            }
            return res.status(400).json({ error: "Email already registered" });
        }

        // Proxy to Python backend for ArcFace embedding generation
        let embedding = [];
        try {
            const pyRes = await fetch(`${PYTHON_BACKEND}/api/auth/generate-embedding`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ faceImage }),
            });
            const pyData = await pyRes.json();
            if (!pyRes.ok || !pyData.embedding) {
                return res.status(400).json({ error: pyData.error || "Failed to generate face embedding" });
            }
            embedding = pyData.embedding;
            console.log(`[AUTH] Face embedding generated (${embedding.length}-D)`);
        } catch (pyErr) {
            console.error("[AUTH] Python backend error:", pyErr.message);
            return res.status(503).json({ error: "Face recognition service unavailable. Ensure Python backend is running on port 5001." });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newVoter = new Voter({
            name,
            email,
            phone,
            voterId,
            password: hashedPassword,
            faceImagePath: faceImage,
            faceEmbedding: embedding,
        });

        await newVoter.save();
        console.log(`[AUTH] ✅ Voter registered: ${voterId} (embedding: ${embedding.length}-D)`);
        res.status(201).json({ success: true, message: "Voter registered successfully" });
    } catch (err) {
        console.error("[AUTH] Register error:", err);
        res.status(500).json({ error: err.message });
    }
});

// --- Auth: Login (REQUIRES MongoDB) ---
app.post("/api/auth/login", requireDB, async (req, res) => {
    try {
        const { voterId, password } = req.body;
        console.log(`[AUTH] Login attempt for voterId: ${voterId}`);

        if (!voterId || !password) {
            return res.status(400).json({ error: "Voter ID and password are required" });
        }

        const voter = await Voter.findOne({ voterId });

        if (!voter) {
            console.log(`[AUTH] ❌ Voter not found: ${voterId}`);
            return res.status(401).json({ error: "Invalid credentials" });
        }

        const passwordMatch = await bcrypt.compare(password, voter.password);
        if (!passwordMatch) {
            console.log(`[AUTH] ❌ Wrong password for: ${voterId}`);
            return res.status(401).json({ error: "Invalid credentials" });
        }

        console.log(`[AUTH] ✅ Login step 1 passed for: ${voterId}`);
        res.status(200).json({ success: true, message: "Credentials verified", voterId });
    } catch (err) {
        console.error("[AUTH] Login error:", err);
        res.status(500).json({ error: err.message });
    }
});

// --- Auth: Liveness Challenge (proxy to Python) ---
app.get("/api/auth/liveness-challenge", async (req, res) => {
    try {
        const step = req.query.step || 1;
        const pyRes = await fetch(`${PYTHON_BACKEND}/api/auth/liveness-challenge?step=${step}`);
        const data = await pyRes.json();
        res.status(pyRes.status).json(data);
    } catch (err) {
        console.error("[AUTH] Liveness challenge proxy error:", err.message);
        res.status(503).json({ error: "Liveness service unavailable" });
    }
});

// --- Auth: Verify Liveness (proxy to Python) ---
app.post("/api/auth/verify-liveness", async (req, res) => {
    try {
        console.log(`[AUTH] Liveness verification — ${req.body.frames?.length || 0} frames`);
        const pyRes = await fetch(`${PYTHON_BACKEND}/api/auth/verify-liveness`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(req.body),
        });
        const data = await pyRes.json();
        res.status(pyRes.status).json(data);
    } catch (err) {
        console.error("[AUTH] Liveness verify proxy error:", err.message);
        res.status(503).json({ error: "Liveness service unavailable" });
    }
});

// --- Auth: Verify Face → Send OTP (REQUIRES MongoDB + Liveness Token) ---
app.post("/api/auth/verify-face", requireDB, async (req, res) => {
    try {
        const { voterId, faceImage, livenessToken } = req.body;
        console.log(`[AUTH] Face verification for: ${voterId}`);

        if (!livenessToken) {
            return res.status(401).json({ error: "Liveness verification required before face match" });
        }

        const voter = await Voter.findOne({ voterId });
        if (!voter) return res.status(404).json({ error: "Voter not found" });
        if (!faceImage) return res.status(400).json({ error: "Biometric data required" });

        if (!voter.faceEmbedding || voter.faceEmbedding.length === 0) {
            return res.status(400).json({ error: "No face embedding on file. Please re-register with biometric enrollment." });
        }

        // Proxy to Python backend for face comparison
        let matched = false;
        try {
            const pyRes = await fetch(`${PYTHON_BACKEND}/api/auth/verify-face`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    voterId,
                    faceImage,
                    livenessToken,
                    storedEmbedding: voter.faceEmbedding,
                }),
            });
            const pyData = await pyRes.json();

            if (!pyRes.ok || !pyData.matched) {
                console.log(`[AUTH] ❌ Face mismatch for ${voterId} (distance=${pyData.distance})`);
                return res.status(401).json({
                    error: pyData.error || "Face recognition failed. Your face does not match the registered profile.",
                    distance: pyData.distance,
                    threshold: pyData.threshold,
                });
            }

            matched = true;
            console.log(`[AUTH] ✅ Face matched for ${voterId} (distance=${pyData.distance})`);
        } catch (pyErr) {
            console.error("[AUTH] Python face verify error:", pyErr.message);
            return res.status(503).json({ error: "Face recognition service unavailable" });
        }

        if (!matched) {
            return res.status(401).json({ error: "Face recognition failed" });
        }

        // Face matched — Generate OTP with 5-minute expiration
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = Date.now() + 5 * 60 * 1000;
        tempOTPs.set(voterId, { otp, expiresAt });

        console.log(`[SECURE] ========================================`);
        console.log(`[SECURE] OTP for ${voterId}: ${otp}`);
        console.log(`[SECURE] Expires at: ${new Date(expiresAt).toTimeString()}`);
        console.log(`[SECURE] ========================================`);

        const emailSent = await sendOTPEmail(voter.email, otp, voter.name);

        res.status(200).json({
            success: true,
            message: emailSent
                ? "Face matched. OTP sent to your registered email."
                : "Face matched. OTP generated (check server console).",
            emailSent
        });
    } catch (err) {
        console.error("[AUTH] Face verify error:", err);
        res.status(500).json({ error: err.message });
    }
});

// --- Auth: Verify OTP → Issue JWT (REQUIRES MongoDB) ---
app.post("/api/auth/verify-otp", requireDB, async (req, res) => {
    try {
        const { voterId, otp } = req.body;
        console.log(`[AUTH] OTP verification for: ${voterId}`);

        const stored = tempOTPs.get(voterId);

        if (!stored) {
            return res.status(401).json({ error: "No OTP found. Please request a new one." });
        }

        if (Date.now() > stored.expiresAt) {
            tempOTPs.delete(voterId);
            return res.status(401).json({ error: "OTP expired. Please verify your face again." });
        }

        if (stored.otp !== otp) {
            return res.status(401).json({ error: "Invalid OTP. Please try again." });
        }

        // OTP valid — issue JWT
        tempOTPs.delete(voterId);
        const voter = await Voter.findOne({ voterId });

        const token = jwt.sign(
            { voterId: voter.voterId, role: voter.role },
            process.env.JWT_SECRET || "super-secret-key",
            { expiresIn: "1h" }
        );

        console.log(`[AUTH] ✅ ${voterId} fully authenticated. JWT issued.`);

        res.status(200).json({
            success: true,
            token,
            voter: { name: voter.name, hasVoted: voter.hasVoted, voterId: voter.voterId }
        });
    } catch (err) {
        console.error("[AUTH] OTP verify error:", err);
        res.status(500).json({ error: err.message });
    }
});

// --- Voting: Get Candidates (REQUIRES MongoDB) ---
app.get("/api/voting/candidates", requireDB, async (req, res) => {
    try {
        const candidates = await Candidate.find({}, { name: 1, party: 1, symbol: 1, description: 1, image: 1, _id: 0 });
        res.json(candidates);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- Voting: Cast Vote (REQUIRES MongoDB + JWT) ---
app.post("/api/voting/vote", requireDB, async (req, res) => {
    try {
        const { candidateId } = req.body;
        const token = req.headers.authorization?.split(' ')[1];

        if (!token) return res.status(401).json({ error: "Not authenticated" });

        const decoded = jwt.verify(token, process.env.JWT_SECRET || "super-secret-key");
        const voter = await Voter.findOne({ voterId: decoded.voterId });

        if (!voter) return res.status(404).json({ error: "Voter not found" });
        if (voter.hasVoted) return res.status(403).json({ error: "You have already voted" });

        const candidate = await Candidate.findOne({ name: candidateId });
        if (!candidate) return res.status(404).json({ error: "Candidate not found" });

        candidate.votes += 1;
        await candidate.save();
        voter.hasVoted = true;
        await voter.save();

        console.log(`[VOTE] ✅ ${voter.voterId} voted for ${candidate.name}`);
        res.json({ success: true, message: "Vote recorded successfully" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- Voting: Results (REQUIRES MongoDB) ---
app.get("/api/voting/results", requireDB, async (req, res) => {
    try {
        const results = await Candidate.find({}, { name: 1, party: 1, votes: 1, _id: 0 });
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- Health Check ---
app.get("/", (req, res) => {
    res.json({
        message: "E-Voting Node Backend is running",
        dbConnected,
        dbState: mongoose.connection.readyState,
        routes: [
            "POST /api/upload",
            "POST /api/auth/register",
            "POST /api/auth/login",
            "GET  /api/auth/liveness-challenge",
            "POST /api/auth/verify-liveness",
            "POST /api/auth/verify-face",
            "POST /api/auth/verify-otp",
            "GET  /api/voting/candidates",
            "POST /api/voting/vote",
            "GET  /api/voting/results"
        ]
    });
});

// ============================================================
// Start Server
// ============================================================
const startServer = async () => {
    // Connect to MongoDB (tries Atlas first, then local)
    await connectDB();

    app.listen(PORT, () => {
        console.log(`\n🚀 Server running on http://localhost:${PORT}`);
        console.log(`📦 Database: ${dbConnected ? '✅ Connected' : '❌ NOT connected — auth routes will return 503'}`);
        console.log(`📁 Uploads: ./${uploadDir}/`);
        console.log(`📧 Email: ${process.env.EMAIL_USER ? '✅ Configured' : '⚠️  Not configured (OTP via console only)'}`);
        console.log("");
    });
};

startServer();
