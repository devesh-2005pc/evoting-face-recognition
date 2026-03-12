from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.db import get_db
from datetime import datetime

voting_bp = Blueprint('voting', __name__)
db = get_db()

@voting_bp.route('/candidates', methods=['GET'])
def get_candidates():
    candidates = list(db.candidates.find({}, {"_id": 0}))
    return jsonify(candidates), 200

@voting_bp.route('/vote', methods=['POST'])
@jwt_required()
def cast_vote():
    current_user = get_jwt_identity()
    voter_id = current_user['voterId']
    data = request.json
    candidate_id = data.get('candidateId')

    voter = db.voters.find_one({"voterId": voter_id})
    if voter.get('hasVoted'):
        return jsonify({"error": "You have already cast your vote"}), 400

    # Record vote
    db.votes.insert_one({
        "voterId": voter_id,
        "candidateId": candidate_id,
        "timestamp": datetime.now()
    })

    # Update voter status
    db.voters.update_one({"voterId": voter_id}, {"$set": {"hasVoted": True}})

    return jsonify({"message": "Vote cast successfully"}), 201

@voting_bp.route('/results', methods=['GET'])
def get_results():
    pipeline = [
        {"$group": {"_id": "$candidateId", "count": {"$sum": 1}}}
    ]
    results = list(db.votes.aggregate(pipeline))
    
    # Map candidate IDs to names
    formatted_results = []
    for res in results:
        candidate = db.candidates.find_one({"name": res['_id']}) # Assuming ID is name for simplicity here
        formatted_results.append({
            "name": res['_id'],
            "votes": res['count']
        })
    
    return jsonify(formatted_results), 200

# Admin routes for candidate management (should have role check)
@voting_bp.route('/admin/candidates', methods=['POST'])
@jwt_required()
def add_candidate():
    current_user = get_jwt_identity()
    if current_user['role'] != 'admin':
        return jsonify({"error": "Unauthorized"}), 403
    
    data = request.json
    db.candidates.insert_one({
        "name": data.get('name'),
        "party": data.get('party'),
        "symbol": data.get('symbol'),
        "description": data.get('description')
    })
    return jsonify({"message": "Candidate added"}), 201
