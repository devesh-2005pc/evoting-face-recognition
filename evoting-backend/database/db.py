from pymongo import MongoClient
import os

# You can use an environment variable for the MONGO_URI
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/")

client = MongoClient(MONGO_URI)
db = client['evoting_db']

def get_db():
    return db

def test_connection():
    try:
        client.admin.command('ping')
        print("MongoDB connected successfully!")
    except Exception as e:
        print(f"MongoDB connection failed: {e}")
