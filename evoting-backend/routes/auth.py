from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token
from database.db import get_db
from services.face_recognition_service import generate_embedding, verify_faces
from services.liveness_service import (
    generate_challenge,
    verify_liveness,
    validate_liveness_token,
)
from services.otp_service import generate_otp, send_otp_email
import bcrypt

auth_bp = Blueprint('auth', __name__)
db = get_db()

# Temporary store for OTPs (In production, use Redis or MongoDB with TTL)
temp_otps = {}


# =====================================================================
# Registration
# =====================================================================
@auth_bp.route('/register', methods=['POST'])
def register():
    try:
        data = request.json
        name = data.get('name')
        email = data.get('email')
        phone = data.get('phone')
        voter_id = data.get('voterId')
        password = data.get('password')
        face_image = data.get('faceImage')  # Base64

        if not all([name, email, voter_id, password, face_image]):
            return jsonify({"error": "Missing required fields"}), 400

        if db.voters.find_one({"voterId": voter_id}):
            return jsonify({"error": "Voter ID already registered"}), 400

        if db.voters.find_one({"email": email}):
            return jsonify({"error": "Email already registered"}), 400

        # Generate ArcFace embedding from face image
        embedding = generate_embedding(face_image)
        if not embedding:
            return jsonify({"error": "Could not detect a face in the image. Please ensure your face is clearly visible."}), 400

        hashed_pw = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())

        voter_data = {
            "name": name,
            "email": email,
            "phone": phone,
            "voterId": voter_id,
            "password": hashed_pw,
            "faceEmbedding": embedding,  # 512-D ArcFace vector
            "hasVoted": False,
            "role": "voter"
        }

        db.voters.insert_one(voter_data)
        print(f"[AUTH] ✅ Voter registered: {voter_id} (embedding: {len(embedding)}-D)")
        return jsonify({"message": "Voter registered successfully"}), 201

    except Exception as e:
        print(f"[AUTH] ❌ Register error: {e}")
        return jsonify({"error": str(e)}), 500


# =====================================================================
# Login (Step 1: Credentials)
# =====================================================================
@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.json
    voter_id = data.get('voterId')
    password = data.get('password')

    voter = db.voters.find_one({"voterId": voter_id})
    if not voter:
        return jsonify({"error": "Invalid Voter ID"}), 401

    if not bcrypt.checkpw(password.encode('utf-8'), voter['password']):
        return jsonify({"error": "Invalid Password"}), 401

    return jsonify({
        "message": "Step 1 Success: Proceed to Liveness Check",
        "voterId": voter_id
    }), 200


# =====================================================================
# Liveness Challenge (Step 2: Get random challenge)
# =====================================================================
@auth_bp.route('/liveness-challenge', methods=['GET'])
def get_liveness_challenge():
    """Generate and return a liveness challenge for a specific step (1 or 2)."""
    try:
        step = request.args.get('step', 1, type=int)
        challenge = generate_challenge(step=step)
        print(f"[AUTH] Liveness challenge issued (Step {step}): {challenge['action']} (id={challenge['challengeId'][:8]}...)")
        return jsonify(challenge), 200
    except Exception as e:
        print(f"[AUTH] ❌ Challenge generation error: {e}")
        return jsonify({"error": str(e)}), 500


# =====================================================================
# Verify Liveness (Step 3: Validate frames against challenge)
# =====================================================================
@auth_bp.route('/verify-liveness', methods=['POST'])
def verify_liveness_route():
    """Validate multi-frame liveness against the issued challenge."""
    try:
        data = request.json
        challenge_id = data.get('challengeId')
        frames = data.get('frames', [])

        if not challenge_id:
            return jsonify({"error": "Challenge ID is required"}), 400

        if not frames or len(frames) < 5:
            return jsonify({"error": "At least 5 frames are required for liveness verification"}), 400

        print(f"[AUTH] Liveness verification — {len(frames)} frames, challenge={challenge_id[:8]}...")

        result = verify_liveness(challenge_id, frames)

        if result["passed"]:
            print(f"[AUTH] ✅ Liveness passed — token={result['livenessToken'][:8]}...")
            return jsonify(result), 200
        else:
            print(f"[AUTH] ❌ Liveness failed — {result['reason']}")
            return jsonify(result), 401

    except Exception as e:
        print(f"[AUTH] ❌ Liveness verify error: {e}")
        return jsonify({"error": str(e)}), 500


# =====================================================================
# Generate Embedding (for Node.js proxy during registration)
# =====================================================================
@auth_bp.route('/generate-embedding', methods=['POST'])
def generate_embedding_route():
    """Generate a face embedding from a base64 image. Used by Node.js backend."""
    try:
        data = request.json
        face_image = data.get('faceImage')

        if not face_image:
            return jsonify({"error": "Face image is required"}), 400

        embedding = generate_embedding(face_image)
        if not embedding:
            return jsonify({"error": "Could not detect a face in the image"}), 400

        return jsonify({"embedding": embedding}), 200

    except Exception as e:
        print(f"[AUTH] ❌ Embedding generation error: {e}")
        return jsonify({"error": str(e)}), 500


# =====================================================================
# Verify Face (Step 4: Compare embeddings + require liveness token)
# =====================================================================
@auth_bp.route('/verify-face', methods=['POST'])
def verify_face():
    """
    Compare login face against stored embedding.
    Requires a valid liveness token from the verify-liveness step.
    """
    try:
        data = request.json
        voter_id = data.get('voterId')
        face_image = data.get('faceImage')
        liveness_token = data.get('livenessToken')
        stored_embedding = data.get('storedEmbedding')

        # Validate liveness token
        if not liveness_token:
            return jsonify({"error": "Liveness verification required before face match"}), 401

        if not validate_liveness_token(liveness_token):
            return jsonify({"error": "Liveness token is invalid or expired. Please complete liveness check again."}), 401

        if not face_image:
            return jsonify({"error": "Face image is required"}), 400

        if not stored_embedding:
            return jsonify({"error": "No stored embedding found for this voter"}), 400

        # Compare embeddings
        match_result = verify_faces(stored_embedding, face_image)

        if match_result["matched"]:
            print(f"[AUTH] ✅ Face matched for voter (distance={match_result['distance']})")
            return jsonify({
                "matched": True,
                "distance": match_result["distance"],
                "threshold": match_result["threshold"],
            }), 200
        else:
            print(f"[AUTH] ❌ Face mismatch (distance={match_result['distance']})")
            return jsonify({
                "matched": False,
                "distance": match_result["distance"],
                "threshold": match_result["threshold"],
                "error": "Face does not match the registered profile",
            }), 401

    except Exception as e:
        print(f"[AUTH] ❌ Face verify error: {e}")
        return jsonify({"error": str(e)}), 500


# =====================================================================
# Verify OTP (Step 5: Final authorization)
# =====================================================================
@auth_bp.route('/verify-otp', methods=['POST'])
def verify_otp():
    data = request.json
    voter_id = data.get('voterId')
    otp = data.get('otp')

    if voter_id in temp_otps and temp_otps[voter_id] == otp:
        del temp_otps[voter_id]
        voter = db.voters.find_one({"voterId": voter_id})
        access_token = create_access_token(identity={"voterId": voter_id, "role": voter['role']})
        return jsonify({"token": access_token, "voter": {"name": voter['name'], "hasVoted": voter['hasVoted']}}), 200

    return jsonify({"error": "Invalid OTP"}), 401
