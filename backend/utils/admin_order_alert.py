import resend
from config import settings


def send_admin_order_alert(*, order_number: str, customer_name: str, customer_email: str, customer_phone: str, total_amount: float, payment_method: str, payment_status: str, shipping: dict, items: list):
    if not settings.RESEND_API_KEY or not settings.ORDER_ALERT_EMAIL:
        print("[admin-email] not configured")
        return False
    try:
        resend.api_key = settings.RESEND_API_KEY
        item_lines = [f"- {i.get('name') or i.get('product_id') or 'Item'} x {i.get('quantity', i.get('qty', 1))} - Rs. {i.get('price', 0)}" for i in items]
        address = ", ".join(str(v) for v in [shipping.get("address"), shipping.get("city"), shipping.get("state"), shipping.get("pincode")] if v)
        result = resend.Emails.send({
            "from": settings.RESEND_FROM,
            "to": [settings.ORDER_ALERT_EMAIL],
            "subject": f"New Order - {order_number} - Rs. {total_amount:.2f}",
            "text": (
                "NEW ORDER RECEIVED\n\n"
                f"Order ID: {order_number}\nCustomer: {customer_name}\nEmail: {customer_email}\nPhone: {customer_phone}\n\n"
                "ORDER ITEMS\n" + "\n".join(item_lines) + "\n\n"
                f"Total: Rs. {total_amount:.2f}\nPayment: {payment_method.upper()}\nPayment Status: {payment_status.upper()}\n\n"
                f"Delivery Address: {address}\n"
            ),
        })
        print("[admin-email] sent", order_number, result)
        return True
    except Exception as exc:
        print("[admin-email] error:", exc)
        return False
