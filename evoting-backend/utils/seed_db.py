from pymongo import MongoClient
import bcrypt
import os

# Use local URI or environment variable
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/")
client = MongoClient(MONGO_URI)
db = client['evoting_db']

def seed_data():
    # 1. Clear existing data (Optional, be careful)
    # db.voters.delete_many({})
    # db.candidates.delete_many({})
    # db.votes.delete_many({})

    # 2. Add Admin User
    admin_voter_id = "ADMIN001"
    if not db.voters.find_one({"voterId": admin_voter_id}):
        hashed_pw = bcrypt.hashpw("admin123".encode('utf-8'), bcrypt.gensalt())
        db.voters.insert_one({
            "name": "System Administrator",
            "email": "admin@evoting.com",
            "phone": "0000000000",
            "voterId": admin_voter_id,
            "password": hashed_pw,
            "faceEmbedding": [0.0] * 128, # Dummy embedding for admin
            "hasVoted": False,
            "role": "admin"
        })
        print("Admin user created.")

    # 3. Add Candidates
    candidates = [
        {
            "name": "Alice Johnson",
            "party": "Progressive Party",
            "symbol": "☀️",
            "description": "Focusing on education and technology."
        },
        {
            "name": "Bob Smith",
            "party": "Unity Alliance",
            "symbol": "🤝",
            "description": "Building bridges for a better future."
        },
        {
            "name": "Catherine Lee",
            "party": "Green Earth",
            "symbol": "🌱",
            "description": "Sustainability and environmental protection."
        }
    ]

    for cand in candidates:
        if not db.candidates.find_one({"name": cand['name']}):
            db.candidates.insert_one(cand)
            print(f"Candidate {cand['name']} added.")

if __name__ == "__main__":
    seed_data()
    print("Database seeding completed.")
