from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token
from database.db import get_db
from services.face_recognition_service import generate_embedding, verify_faces
from services.otp_service import generate_otp, send_otp_email
import bcrypt
import uuid

auth_bp = Blueprint('auth', __name__)
db = get_db()

# Temporary store for OTPs (In production, use Redis or MongoDB with TTL)
temp_otps = {}

@auth_bp.route('/register', methods=['POST'])
def register():
    try:
        data = request.json
        name = data.get('name')
        email = data.get('email')
        phone = data.get('phone')
        voter_id = data.get('voterId')
        password = data.get('password')
        face_image = data.get('faceImage') # Base64

        if db.voters.find_one({"voterId": voter_id}):
            return jsonify({"error": "Voter ID already registered"}), 400

        # Generate face embedding
        embedding = generate_embedding(face_image)
        if not embedding:
            return jsonify({"error": "Could not process face image"}), 400

        hashed_pw = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())

        voter_data = {
            "name": name,
            "email": email,
            "phone": phone,
            "voterId": voter_id,
            "password": hashed_pw,
            "faceEmbedding": embedding,
            "hasVoted": False,
            "role": "voter"
        }

        db.voters.insert_one(voter_data)
        return jsonify({"message": "Voter registered successfully"}), 201

    except Exception as e:
        return jsonify({"error": str(e)}), 500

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
        "message": "Step 1 Success: Proceed to Face Recognition",
        "voterId": voter_id
    }), 200

@auth_bp.route('/verify-face', methods=['POST'])
def verify_face():
    data = request.json
    voter_id = data.get('voterId')
    face_image = data.get('faceImage')

    voter = db.voters.find_one({"voterId": voter_id})
    if not voter:
        return jsonify({"error": "Voter not found"}), 404

    is_matched = verify_faces(voter['faceEmbedding'], face_image)
    if not is_matched:
        return jsonify({"error": "Face recognition failed"}), 401

    # If matched, send OTP
    otp = generate_otp()
    temp_otps[voter_id] = otp
    send_otp_email(voter['email'], otp)

    return jsonify({"message": "Face matched. OTP sent to registered email"}), 200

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
