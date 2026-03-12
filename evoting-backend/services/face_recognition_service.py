import numpy as np
import base64
import os
import uuid

# Try importing DeepFace — it requires TensorFlow which may not be installed
try:
    from deepface import DeepFace
    import cv2
    DEEPFACE_AVAILABLE = True
    print("[FACE] DeepFace loaded successfully.")
except ImportError:
    DEEPFACE_AVAILABLE = False
    print("[FACE] ⚠️  DeepFace not available — face recognition will use placeholder mode.")

# ---------- Configuration ----------
FACE_MODEL = "ArcFace"         # 512-D embeddings, superior accuracy over VGG-Face
SIMILARITY_THRESHOLD = 0.6     # Cosine distance: lower = stricter (0.0–1.0). 0.6-0.7 range for ArcFace.
DETECTOR_BACKEND = "opencv"    # Fast & reliable for webcam images


def _decode_base64_to_file(image_data):
    """Decode a base64 data-URI to a temp JPEG file. Returns the file path."""
    if image_data and image_data.startswith("data:image"):
        header, encoded = image_data.split(",", 1)
        data = base64.b64decode(encoded)
    else:
        data = base64.b64decode(image_data)

    temp_filename = f"temp_face_{uuid.uuid4().hex}.jpg"
    with open(temp_filename, "wb") as f:
        f.write(data)
    return temp_filename


def _cleanup(path):
    """Remove a temp file if it exists."""
    try:
        if path and os.path.exists(path):
            os.remove(path)
    except OSError:
        pass


def generate_embedding(image_data):
    """
    Generate a face embedding from a base64-encoded image.

    Args:
        image_data: base64 string (optionally with data-URI header) or file path

    Returns:
        list[float] — 512-D embedding vector, or None on failure
    """
    if not DEEPFACE_AVAILABLE:
        print("[FACE] Placeholder mode: returning dummy embedding")
        return [0.0] * 512  # Dummy for development

    temp_path = None
    try:
        # Resolve input to a file path
        if image_data and (image_data.startswith("data:image") or not os.path.exists(image_data)):
            temp_path = _decode_base64_to_file(image_data)
            path = temp_path
        else:
            path = image_data

        objs = DeepFace.represent(
            img_path=path,
            model_name=FACE_MODEL,
            detector_backend=DETECTOR_BACKEND,
            enforce_detection=True,
        )

        if objs and len(objs) > 0:
            embedding = objs[0]["embedding"]
            print(f"[FACE] ✅ Embedding generated ({len(embedding)}-D, model={FACE_MODEL})")
            return embedding

        print("[FACE] ❌ No face detected in image")
        return None

    except Exception as e:
        print(f"[FACE] ❌ Embedding error: {e}")
        return None
    finally:
        _cleanup(temp_path)


def verify_faces(stored_embedding, current_image_data, threshold=None):
    """
    Compare a stored embedding with a new face image.

    Args:
        stored_embedding: list[float] — the registered embedding
        current_image_data: base64 string of the login face image
        threshold: float — cosine distance threshold (optional, defaults to SIMILARITY_THRESHOLD)

    Returns:
        dict with keys: matched (bool), distance (float), threshold (float)
    """
    if threshold is None:
        threshold = SIMILARITY_THRESHOLD

    result = {"matched": False, "distance": 1.0, "threshold": threshold}

    if not DEEPFACE_AVAILABLE:
        print("[FACE] Placeholder mode: auto-accepting face verification")
        result["matched"] = True
        result["distance"] = 0.0
        return result

    try:
        current_embedding = generate_embedding(current_image_data)
        if current_embedding is None:
            print("[FACE] ❌ Could not generate embedding for login image")
            return result

        # Cosine distance: 0 = identical, 1 = orthogonal, 2 = opposite
        from numpy.linalg import norm
        a = np.array(stored_embedding)
        b = np.array(current_embedding)
        cosine_similarity = np.dot(a, b) / (norm(a) * norm(b) + 1e-10)
        distance = 1.0 - cosine_similarity

        result["distance"] = round(float(distance), 4)
        result["matched"] = distance < threshold

        status = "✅ MATCH" if result["matched"] else "❌ NO MATCH"
        print(f"[FACE] {status} — distance={result['distance']:.4f} (threshold={threshold})")

        return result

    except Exception as e:
        print(f"[FACE] ❌ Verification error: {e}")
        return result
