import random
import string
from flask_mail import Message, Mail

mail = Mail()

def init_mail(app):
    mail.init_app(app)

def generate_otp(length=6):
    return ''.join(random.choices(string.digits, k=length))

def send_otp_email(email, otp):
    try:
        msg = Message("Your E-Voting OTP",
                      sender="noreply@evoting.com",
                      recipients=[email])
        msg.body = f"Your OTP for login is: {otp}. It is valid for 10 minutes."
        mail.send(msg)
        return True
    except Exception as e:
        print(f"Error sending email: {e}")
        return False
