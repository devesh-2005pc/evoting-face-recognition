from flask import Flask
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from services.otp_service import init_mail
from routes.auth import auth_bp
from routes.voting import voting_bp
import os

app = Flask(__name__)
CORS(app)

# Configurations
app.config['JWT_SECRET_KEY'] = 'super-secret-key' # Change in production
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = 3600

# Email Config (Example for Gmail)
app.config['MAIL_SERVER'] = 'smtp.gmail.com'
app.config['MAIL_PORT'] = 587
app.config['MAIL_USE_TLS'] = True
app.config['MAIL_USERNAME'] = os.getenv('MAIL_USERNAME', 'your-email@gmail.com')
app.config['MAIL_PASSWORD'] = os.getenv('MAIL_PASSWORD', 'your-app-password')

jwt = JWTManager(app)
init_mail(app)

# Register Blueprints
app.register_blueprint(auth_bp, url_prefix='/api/auth')
app.register_blueprint(voting_bp, url_prefix='/api/voting')

@app.route('/')
def home():
    return {"message": "E-Voting System API is running"}

if __name__ == '__main__':
    app.run(debug=True, port=5000)
