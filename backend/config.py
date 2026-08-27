import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    MONGODB_URL = os.getenv("MONGODB_URL")
    DATABASE_NAME = os.getenv("DATABASE_NAME", "amma-home-pickles-app")

    SECRET_KEY = os.getenv("SECRET_KEY")
    ALGORITHM = os.getenv("ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "10080")
    )

    RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID")
    RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET")

    RESEND_API_KEY = os.getenv("RESEND_API_KEY")
    RESEND_FROM = os.getenv("RESEND_FROM")

    MSG91_API_KEY = os.getenv("MSG91_API_KEY")
    MSG91_ROUTE = os.getenv("MSG91_ROUTE", "4")
    MSG91_SENDER = os.getenv("MSG91_SENDER", "AMMAPK")

    ADMIN_EMAIL = os.getenv("ADMIN_EMAIL")
    ORDER_ALERT_EMAIL = os.getenv("ORDER_ALERT_EMAIL")

    FRONTEND_URL = os.getenv(
        "FRONTEND_URL",
        "https://amma-home-foods-app.onrender.com",
    )
    BACKEND_URL = os.getenv(
        "BACKEND_URL",
        "https://amma-home-foods-app.onrender.com",
    )

    GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")

    SHIPROCKET_EMAIL = os.getenv("SHIPROCKET_EMAIL")
    SHIPROCKET_PASSWORD = os.getenv("SHIPROCKET_PASSWORD")
    SHIPROCKET_PICKUP_LOCATION = os.getenv(
        "SHIPROCKET_PICKUP_LOCATION",
        "Business seller",
    )
    SHIPROCKET_WEBHOOK_TOKEN = os.getenv(
        "SHIPROCKET_WEBHOOK_TOKEN"
    )

    ENV = os.getenv("ENV", "production")


settings = Settings()
