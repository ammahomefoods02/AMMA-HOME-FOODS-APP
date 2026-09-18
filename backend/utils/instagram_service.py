import hashlib
import hmac
import requests
from config import settings


def verify_signature(raw_body: bytes, signature_header: str | None) -> bool:
    if not settings.INSTAGRAM_APP_SECRET:
        return True
    if not signature_header or not signature_header.startswith("sha256="):
        return False
    expected = hmac.new(settings.INSTAGRAM_APP_SECRET.encode(), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature_header.split("=", 1)[1])


def build_reply(username: str, incoming_text: str) -> str:
    text = (incoming_text or "").lower()
    if "price" in text or "menu" in text:
        return (
            f"Hello {username or 'Customer'}!\n\n"
            "Pickle & Pindi Vantalu menu available on our website.\n\n"
            f"Order online: {settings.FRONTEND_URL}\n\n"
            "Reply with the item name + city for help."
        )
    if "order" in text:
        return (
            f"Hello {username or 'Customer'}!\n\n"
            f"Place your order here: {settings.FRONTEND_URL}\n\n"
            "We prepare fresh homemade products."
        )
    return (
        f"Hello {username or 'Customer'}!\n\n"
        "Welcome to Amma Home Foods.\n"
        f"Order online: {settings.FRONTEND_URL}\n\n"
        "Reply menu, price, or order for help."
    )


def send_instagram_dm(user_id: str, username: str = "Customer", incoming_text: str = "") -> bool:
    if not settings.INSTAGRAM_PAGE_ACCESS_TOKEN or not user_id:
        return False
    try:
        response = requests.post(
            f"https://graph.facebook.com/{settings.META_GRAPH_VERSION}/me/messages",
            json={"recipient": {"id": user_id}, "message": {"text": build_reply(username, incoming_text)}},
            headers={
                "Authorization": f"Bearer {settings.INSTAGRAM_PAGE_ACCESS_TOKEN}",
                "Content-Type": "application/json",
            },
            timeout=20,
        )
        response.raise_for_status()
        return True
    except Exception as exc:
        print("[instagram] DM error:", getattr(response, "text", ""), exc)
        return False
