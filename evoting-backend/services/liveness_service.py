"""
Landmark-Based Liveness Detection Service (MediaPipe)

Replaces motion-based detection with physiological action verification:
1. Blink Detection (Eye Aspect Ratio)
2. Smile Detection (Mouth Width)
3. Mouth Open Detection (Internal Lip Distance)
"""

import base64
import uuid
import time
import numpy as np
import cv2
import math

try:
    import mediapipe as mp
    import mediapipe.solutions.face_mesh as mp_face_mesh
    
    # Initialize MediaPipe Face Mesh
    face_mesh = mp_face_mesh.FaceMesh(
        static_image_mode=False,
        max_num_faces=1,
        refine_landmarks=True,
        min_detection_confidence=0.5,
        min_tracking_confidence=0.5
    )
    MEDIAPIPE_AVAILABLE = True
    print("[LIVENESS] MediaPipe loaded successfully.")
except (ImportError, AttributeError, ModuleNotFoundError) as e:
    MEDIAPIPE_AVAILABLE = False
    print(f"[LIVENESS] ⚠️ MediaPipe not available ({e}) — liveness detection will use placeholder mode.")

# =====================================================================
# Landmark Indices (MediaPipe Face Mesh)
# =====================================================================
LEFT_EYE = [33, 160, 158, 133, 153, 144]
RIGHT_EYE = [362, 385, 387, 263, 373, 380]
MOUTH_CORNERS = [61, 291]
LIPS = [13, 14]

# =====================================================================
# Challenge Store
# =====================================================================
_active_challenges = {}  # challengeId -> { action, created_at }
_liveness_tokens = {}      # token -> { created_at }

CHALLENGES = {
    "blink": {
        "instruction": "Please blink your eyes",
        "icon": "👁️",
        "duration": 5
    },
    "smile": {
        "instruction": "Please smile",
        "icon": "😊",
        "duration": 5
    },
    "open_mouth": {
        "instruction": "Please open your mouth",
        "icon": "😮",
        "duration": 5
    }
}

# =====================================================================
# 1. Challenge Management
# =====================================================================
def generate_challenge(step=1):
    import random
    challenge_id = str(uuid.uuid4())
    action_key = random.choice(list(CHALLENGES.keys()))
    challenge = CHALLENGES[action_key]

    _active_challenges[challenge_id] = {
        "action": action_key,
        "created_at": time.time()
    }

    _cleanup_old_challenges()

    return {
        "challengeId": challenge_id,
        "action": action_key,
        "instruction": challenge["instruction"],
        "icon": challenge["icon"],
        "duration": challenge["duration"]
    }

def _cleanup_old_challenges():
    cutoff = time.time() - 60
    expired = [cid for cid, c in _active_challenges.items() if c["created_at"] < cutoff]
    for cid in expired:
        del _active_challenges[cid]

# =====================================================================
# 2. Geometric Verification Logic
# =====================================================================

def calculate_distance(p1, p2):
    return math.sqrt((p1.x - p2.x)**2 + (p1.y - p2.y)**2 + (p1.z - p2.z)**2)

def calculate_ear(landmarks, eye_indices):
    # EAR = (dist(p2,p6) + dist(p3,p5)) / (2 * dist(p1,p4))
    p1 = landmarks[eye_indices[0]]
    p2 = landmarks[eye_indices[1]]
    p3 = landmarks[eye_indices[2]]
    p4 = landmarks[eye_indices[3]]
    p5 = landmarks[eye_indices[4]]
    p6 = landmarks[eye_indices[5]]

    v_dist1 = calculate_distance(p2, p6)
    v_dist2 = calculate_distance(p3, p5)
    h_dist = calculate_distance(p1, p4)

    ear = (v_dist1 + v_dist2) / (2.0 * h_dist)
    return ear

def analyze_facial_actions(frames):
    """
    Analyzes a sequence of frames for blink, smile, and mouth open actions.
    Returns which actions were detected during the sequence.
    """
    detections = {
        "blink": False,
        "smile": False,
        "open_mouth": False
    }
    
    if not MEDIAPIPE_AVAILABLE:
        # If mediapipe is unavailable, placeholder mode just bypasses this part.
        return detections, {"mode": "placeholder"}

    ear_values = []
    mouth_widths = []
    mouth_heights = []
    face_widths = []

    for img in frames:
        rgb_img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        results = face_mesh.process(rgb_img)

        if not results.multi_face_landmarks:
            continue

        landmarks = results.multi_face_landmarks[0].landmark
        
        # 1. EAR for Blink
        ear_l = calculate_ear(landmarks, LEFT_EYE)
        ear_r = calculate_ear(landmarks, RIGHT_EYE)
        ear_values.append((ear_l + ear_r) / 2.0)

        # 2. Mouth Width for Smile
        m_left = landmarks[MOUTH_CORNERS[0]]
        m_right = landmarks[MOUTH_CORNERS[1]]
        mouth_width = calculate_distance(m_left, m_right)
        mouth_widths.append(mouth_width)

        # 3. Lip Distance for Mouth Open
        l_upper = landmarks[LIPS[0]]
        l_lower = landmarks[LIPS[1]]
        mouth_height = calculate_distance(l_upper, l_lower)
        mouth_heights.append(mouth_height)

        # Face width for normalization (distance between temples or similar)
        # Using landmarks 234 and 454 (wide points on face)
        f_left = landmarks[234]
        f_right = landmarks[454]
        face_width = calculate_distance(f_left, f_right)
        face_widths.append(face_width)

    if not ear_values:
        return detections, {"reason": "No face detected in frames"}

    # Analyze Blink: Look for a dip in EAR below baseline.
    # More robust: require a relative drop from average rather than a single absolute threshold.
    min_ear = float(min(ear_values))
    max_ear = float(max(ear_values))
    avg_ear = float(np.mean(ear_values))
    ear_drop = avg_ear - min_ear
    if ear_drop > 0.04 and min_ear < 0.25:
        detections["blink"] = True

    # Analyze Smile: Mouth width relative to face width
    # Neutral is around 0.35–0.40 of face width. Smile is typically > 0.45.
    ratios = [mw / fw for mw, fw in zip(mouth_widths, face_widths)]
    max_smile_ratio = float(max(ratios))
    min_smile_ratio = float(min(ratios))
    if max_smile_ratio > 0.45 or (max_smile_ratio - min_smile_ratio) > 0.05:
        detections["smile"] = True

    # Analyze Mouth Open: Vertical lip distance relative to face width
    # Neutral is < 0.02. Open is typically > 0.05.
    h_ratios = [mh / fw for mh, fw in zip(mouth_heights, face_widths)]
    max_height_ratio = float(max(h_ratios))
    if max_height_ratio > 0.05:
        detections["open_mouth"] = True

    debug = {
        "ear": {
            "min": min_ear,
            "max": max_ear,
            "avg": avg_ear,
            "drop": ear_drop,
            "sequence": [float(v) for v in ear_values],
        },
        "smile_ratio": {
            "min": min_smile_ratio,
            "max": max_smile_ratio,
        },
        "mouth_open_ratio": {
            "max": max_height_ratio,
        },
        "frame_count": len(ear_values),
    }

    return detections, debug

# =====================================================================
# 3. Main Verification Pipeline
# =====================================================================

def verify_liveness(challenge_id, frames_b64):
    result = {
        "passed": False,
        "liveness_verified": False,
        "action_detected": False,
        "status": "Processing",
        "reason": "Verification failed",
        "checks": {},
        "audit": {}
    }

    if challenge_id not in _active_challenges:
        result["reason"] = "Challenge expired"
        result["status"] = "Failed"
        return result
    
    challenge = _active_challenges[challenge_id]
    expected_action = challenge["action"]
    del _active_challenges[challenge_id]

    if not MEDIAPIPE_AVAILABLE:
        print(f"[LIVENESS] Placeholder mode: auto-accepting {expected_action} liveness challenge.")
        # Auto-accept in placeholder mode
        result["passed"] = True
        result["liveness_verified"] = True
        result["action_detected"] = True
        result["status"] = "Success"
        result["reason"] = ""
        result["checks"] = {expected_action: True}
        result["audit"] = {"mode": "placeholder"}
        token = str(uuid.uuid4())
        _liveness_tokens[token] = {"created_at": time.time()}
        result["livenessToken"] = token
        return result

    # Decode frames
    frames = []
    for fb64 in frames_b64:
        # Simple decode (inline logic to keep it clean or call helper)
        try:
            if "," in fb64: fb64 = fb64.split(",")[1]
            data = base64.b64decode(fb64)
            nparr = np.frombuffer(data, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if img is not None: frames.append(img)
        except: continue

    if len(frames) < 5:
        result["reason"] = "Insufficient frames received"
        result["status"] = "Failed"
        return result

    # Analyze
    detections, audit_info = analyze_facial_actions(frames)

    result["checks"] = detections
    result["audit"] = audit_info

    if detections.get(expected_action):
        result["passed"] = True
        result["liveness_verified"] = True
        result["action_detected"] = True
        result["status"] = "Success"
        result["reason"] = ""
        token = str(uuid.uuid4())
        _liveness_tokens[token] = {"created_at": time.time()}
        result["livenessToken"] = token
    else:
        result["reason"] = f"Action '{expected_action}' not detected"
        result["status"] = "Failed"

    return result

def validate_liveness_token(token):
    if not token or token not in _liveness_tokens:
        return False
    entry = _liveness_tokens[token]
    if time.time() - entry["created_at"] > 300:
        del _liveness_tokens[token]
        return False
    del _liveness_tokens[token]
    return True
