import os
from dotenv import load_dotenv
load_dotenv()

class Settings:
    MONGODB_URL = os.getenv("MONGODB_URL", "mongodb+srv://ammahomefoods02_db_user:xwZ8NCO39K9uorVu@cluster0.ru4ke0a.mongodb.net/amma-home-pickles-app?retryWrites=true&w=majority&appName=Cluster0")
    DATABASE_NAME = os.getenv("DATABASE_NAME", "amma-home-pickles-app")
    SECRET_KEY = os.getenv("SECRET_KEY", "amma_super_secret_key_1234567890_secure")
    ALGORITHM = os.getenv("ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))
    RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "rzp_test_SnC7TlJ4dZvNn6")
    RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "ZGHG0NAu0E5I9mAZ4Z5f1ZlQ")
    RESEND_API_KEY = os.getenv("RESEND_API_KEY", "re_KamEW5bE_7DFGY2mjTzkC138P5bZ4ihZs")
    RESEND_FROM = os.getenv("RESEND_FROM", "Amma Home Foods <noreply@ammahomepickles.in>")
    MSG91_API_KEY = os.getenv("MSG91_API_KEY", "513957A58K1EmjKIV69f98da9P1")
    MSG91_ROUTE = os.getenv("MSG91_ROUTE", "4")
    MSG91_SENDER = os.getenv("MSG91_SENDER", "AMMAPK")
    ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "ammahomefoods02@gmail.com")
    FRONTEND_URL = os.getenv("FRONTEND_URL", "https://amma-home-foods-app.onrender.com")
    BACKEND_URL = os.getenv("BACKEND_URL", "https://amma-home-foods-app.onrender.com")
    #SHIPROCKET_EMAIL = os.getenv("SHIPROCKET_EMAIL", "ammahomefoods02@gmail.com")
    SHIPDAY_API_KEY = os.getenv("SHIPDAY_API_KEY", "zUv3cIzQNp.sNbX9NqLtF0I6pbzLYdB")
    SHIPDAY_BASE_URL= os.getenv("SHIPDAY_BASE_URL", "https://api.shipday.com")
    GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "535089149968-djh5r9kvh6eikgdfceakmk256qfd8cba.apps.googleusercontent.com")
    ENV = os.getenv("ENV", "development")
    ORDER_ALERT_EMAIL = os.getenv("ORDER_ALERT_EMAIL", "silvansanni@gmail.com")
    #SHIPROCKET_PASSWORD = os.getenv("SHIPROCKET_PASSWORD", "^MPqBi@aDuPMio#32kvxMB!2P0Yz#r^Y")
    #SHIPROCKET_PICKUP_LOCATION = os.getenv("SHIPROCKET_PICKUP_LOCATION", "Business seller")
    #SHIPROCKET_WEBHOOK_TOKEN = os.getenv("SHIPROCKET_WEBHOOK_TOKEN", "0b99eb7536a8d6338cea5da2318e497f3d3ac3097fa76b2e")
    

settings = Settings()