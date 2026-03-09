from deepface import DeepFace
import numpy as np
import cv2
import base64
import os

def generate_embedding(image_data):
    """
    image_data: base64 encoded string or file path
    Returns: list (embedding)
    """
    try:
        # If it's base64, save it to a temp file or convert to image
        if image_data.startswith('data:image'):
            # decode base64
            header, encoded = image_data.split(",", 1)
            data = base64.b64decode(encoded)
            temp_filename = f"temp_face_{uuid.uuid4().hex}.jpg"
            with open(temp_filename, "wb") as f:
                f.write(data)
            path = temp_filename
        else:
            path = image_data

        objs = DeepFace.represent(img_path=path, model_name="VGG-Face", enforce_detection=True)
        
        # Cleanup temp file if created
        if 'temp_filename' in locals() and os.path.exists(temp_filename):
            os.remove(temp_filename)

        if objs:
            return objs[0]["embedding"]
        return None
    except Exception as e:
        print(f"Error generating embedding: {e}")
        return None

def verify_faces(stored_embedding, current_image_data):
    """
    stored_embedding: list
    current_image_data: base64 string
    Returns: bool
    """
    try:
        current_embedding = generate_embedding(current_image_data)
        if not current_embedding:
            return False

        # DeepFace.verify can also be used if we have images, 
        # but since we store embeddings, we can use cosine similarity manually or let DeepFace handle it if we mock images.
        # For simplicity, we'll use cosine similarity.
        
        from scipy.spatial.distance import cosine
        distance = cosine(stored_embedding, current_embedding)
        
        # Threshold for VGG-Face is usually around 0.4 for cosine
        return distance < 0.4
    except Exception as e:
        print(f"Error verifying faces: {e}")
        return False
