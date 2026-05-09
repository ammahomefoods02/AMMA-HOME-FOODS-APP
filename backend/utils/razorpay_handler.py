import razorpay
import hmac
import hashlib
from config import settings

def get_client():
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        return None
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))

def create_order(amount_rupees: int, receipt: str) -> dict | None:
    c = get_client()
    if not c:
        return None
    return c.order.create({"amount": amount_rupees * 100, "currency": "INR", "receipt": receipt})

def verify_signature(order_id: str, payment_id: str, signature: str) -> bool:
    body = f"{order_id}|{payment_id}".encode()
    expected = hmac.new(settings.RAZORPAY_KEY_SECRET.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)
