import requests
from config import settings


def send_sms(phone: str, message: str) -> bool:
    if not settings.MSG91_API_KEY:
        print("[sms] MSG91 not configured")
        return False
    digits = "".join(ch for ch in str(phone or "") if ch.isdigit())
    if len(digits) == 10:
        digits = "91" + digits
    try:
        r = requests.post(
            "https://api.msg91.com/api/v5/flow/",
            headers={"authkey": settings.MSG91_API_KEY, "Content-Type": "application/json"},
            json={
                "sender": settings.MSG91_SENDER,
                "route": settings.MSG91_ROUTE,
                "country": "91",
                "sms": [{"message": message, "to": [digits]}],
            },
            timeout=10,
        )
        return r.ok
    except Exception as exc:
        print("[sms] error:", exc)
        return False


def send_order_sms(phone: str, order_number: str, total: int) -> bool:
    return send_sms(phone, f"Amma Home Foods: Order #{order_number} confirmed. Total Rs.{total}. Thank you!")


def send_tracking_sms(phone: str, order_number: str, status: str) -> bool:
    return send_sms(phone, f"Amma Home Foods: Order #{order_number} update: {status}.")
