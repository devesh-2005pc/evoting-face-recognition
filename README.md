# E-Voting System using Face Recognition

A secure digital voting platform built with React, Flask, and MongoDB.

## Features
- **Face Recognition**: Biometric verification using DeepFace.
- **OTP Verification**: Email-based two-factor authentication.
- **Voter Panel**: Secure voting process with one-vote-per-voter integrity.
- **Admin Dashboard**: Real-time result visualization and election management.

## Tech Stack
- **Frontend**: React (Vite), Tailwind CSS, Chart.js, Axios.
- **Backend**: Python Flask, JWT, Flask-Mail, PyMongo.
- **Database**: MongoDB.
- **AI**: DeepFace (VGG-Face model).

## Setup Instructions

### 1. Prerequisites
- Python 3.9+
- Node.js & npm
- MongoDB (Running locally or via Atlas)

### 2. Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd evoting-backend
   ```
2. Set environment variables (optional but recommended):
   ```bash
   # On Windows (PowerShell)
   $env:MAIL_USERNAME="your-email@gmail.com"
   $env:MAIL_PASSWORD="your-app-password"
   ```
3. Run the seeding script to create admin and candidates:
   ```bash
   python utils/seed_db.py
   ```
4. Start the Flask server:
   ```bash
   python app.py
   ```

### 3. Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd evoting-frontend
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```

## Admin Credentials
- **Voter ID**: `ADMIN001`
- **Password**: `admin123`

---
*Note: For DeepFace to work, it will download necessary models (VGG-Face) on the first run. This might take a few minutes.*
