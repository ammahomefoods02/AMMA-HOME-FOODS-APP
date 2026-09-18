import os
from dotenv import load_dotenv

load_dotenv()


def env_bool(name: str, default: bool = False) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


class Settings:
    MONGODB_URL = os.getenv("MONGODB_URL")
    DATABASE_NAME = os.getenv("DATABASE_NAME", "amma-home-pickles-app")

    SECRET_KEY = os.getenv("SECRET_KEY")
    ALGORITHM = os.getenv("ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "10080"))

    RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID")
    RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET")
    RAZORPAY_WEBHOOK_SECRET = os.getenv("RAZORPAY_WEBHOOK_SECRET")

    RESEND_API_KEY = os.getenv("RESEND_API_KEY")
    RESEND_FROM = os.getenv("RESEND_FROM", "Amma Home Foods <noreply@ammahomepickles.in>")
    ORDER_ALERT_EMAIL = os.getenv("ORDER_ALERT_EMAIL") or os.getenv("ADMIN_EMAIL")

    MSG91_API_KEY = os.getenv("MSG91_API_KEY")
    MSG91_ROUTE = os.getenv("MSG91_ROUTE", "4")
    MSG91_SENDER = os.getenv("MSG91_SENDER", "AMMAPK")
    MSG91_WELCOME_FLOW_ID = os.getenv("MSG91_WELCOME_FLOW_ID")

    ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "").strip().lower()

    FRONTEND_URL = os.getenv("FRONTEND_URL", "https://app.ammahomepickles.in").rstrip("/")
    BACKEND_URL = os.getenv("BACKEND_URL", "https://amma-home-foods-app.onrender.com").rstrip("/")
    ENV = os.getenv("ENV", "production").lower()

    GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")

    SHIPROCKET_EMAIL = os.getenv("SHIPROCKET_EMAIL")
    SHIPROCKET_PASSWORD = os.getenv("SHIPROCKET_PASSWORD")
    SHIPROCKET_PICKUP_LOCATION = os.getenv("SHIPROCKET_PICKUP_LOCATION", "Business Seller")
    SHIPROCKET_WEBHOOK_TOKEN = os.getenv("SHIPROCKET_WEBHOOK_TOKEN")

    # WhatsApp Cloud API. Keep secrets server-side only.
    WHATSAPP_ACCESS_TOKEN = os.getenv("WHATSAPP_ACCESS_TOKEN")
    WHATSAPP_PHONE_NUMBER_ID = os.getenv("WHATSAPP_PHONE_NUMBER_ID")
    WHATSAPP_GRAPH_VERSION = os.getenv("WHATSAPP_GRAPH_VERSION", "v18.0")
    WHATSAPP_ORDER_TEMPLATE = os.getenv("WHATSAPP_ORDER_TEMPLATE", "new_order_notification")
    WHATSAPP_TRACKING_TEMPLATE = os.getenv("WHATSAPP_TRACKING_TEMPLATE", "order_tracking_update")
    WHATSAPP_TEMPLATE_LANGUAGE = os.getenv("WHATSAPP_TEMPLATE_LANGUAGE", "en")

    # Instagram/Meta messaging.
    INSTAGRAM_VERIFY_TOKEN = os.getenv("INSTAGRAM_VERIFY_TOKEN") or os.getenv("IG_VERIFY_TOKEN")
    INSTAGRAM_PAGE_ACCESS_TOKEN = os.getenv("INSTAGRAM_PAGE_ACCESS_TOKEN") or os.getenv("IG_ACCESS_TOKEN")
    INSTAGRAM_APP_SECRET = os.getenv("INSTAGRAM_APP_SECRET")
    INSTAGRAM_APP_ID = os.getenv("INSTAGRAM_APP_ID")
    META_GRAPH_VERSION = os.getenv("META_GRAPH_VERSION", WHATSAPP_GRAPH_VERSION)

    # Optional local-delivery provider. Disabled by default; Shiprocket remains primary.
    SHIPDAY_API_KEY = os.getenv("SHIPDAY_API_KEY")
    SHIPDAY_BASE_URL = os.getenv("SHIPDAY_BASE_URL", "https://api.shipday.com")

    ALLOW_HTTP_LOCAL = env_bool("ALLOW_HTTP_LOCAL", False)


settings = Settings()

if not settings.MONGODB_URL:
    raise RuntimeError("MONGODB_URL is required")
if not settings.SECRET_KEY:
    raise RuntimeError("SECRET_KEY is required")
