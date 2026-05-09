import requests
from config import settings

def send_sms(phone: str, message: str) -> bool:
    if not settings.MSG91_API_KEY:
        print(f"[sms:stub] -> +91{phone}: {message}")
        return False
    try:
        r = requests.post(
            "https://api.msg91.com/api/v5/flow/",
            headers={"authkey": settings.MSG91_API_KEY, "Content-Type": "application/json"},
            json={
                "sender": settings.MSG91_SENDER,
                "route": settings.MSG91_ROUTE,
                "country": "91",
                "sms": [{"message": message, "to": [phone]}],
            },
            timeout=10,
        )
        return r.status_code == 200
    except Exception as e:
        print(f"[sms:error] {e}")
        return False

def send_order_sms(phone: str, order_number: str, total: int) -> bool:
    return send_sms(phone, f"Amma Pickles: Order #{order_number} confirmed. Total Rs.{total}. Thank you!")
