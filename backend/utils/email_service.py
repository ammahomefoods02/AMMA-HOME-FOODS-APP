import base64
import os
import resend
from config import settings

BASE_DIR = os.path.dirname(os.path.dirname(__file__))
INVOICE_DIR = os.path.join(BASE_DIR, "invoices")


def send_email(to: str, subject: str, text: str, html: str | None = None, attachments: list | None = None) -> bool:
    if not settings.RESEND_API_KEY or not settings.RESEND_FROM or not to:
        print("[email] not configured or recipient missing")
        return False
    try:
        resend.api_key = settings.RESEND_API_KEY
        payload = {"from": settings.RESEND_FROM, "to": [to], "subject": subject, "text": text}
        if html:
            payload["html"] = html
        if attachments:
            payload["attachments"] = attachments
        resend.Emails.send(payload)
        return True
    except Exception as exc:
        print("[email] error:", exc)
        return False


def _attachments_from_pdfs(pdfs: dict) -> list:
    attachments = []
    for file_name in pdfs.values():
        safe_name = os.path.basename(str(file_name))
        file_path = os.path.join(INVOICE_DIR, safe_name)
        if os.path.isfile(file_path):
            with open(file_path, "rb") as fh:
                attachments.append({"filename": safe_name, "content": base64.b64encode(fh.read()).decode("ascii")})
    return attachments


def send_order_email_with_pdfs(to: str, customer_name: str, order_number: str, total: int, items: list, address: str, payment_method: str, payment_status: str, pdfs: dict) -> bool:
    items_html = "".join(f"<li>{i.get('name') or i.get('product_id') or 'Item'} × {i.get('quantity', 1)} - ₹{i.get('price', 0)}</li>" for i in items)
    text = (
        f"Hi {customer_name},\n\nThank you for ordering from Amma Home Foods.\n\n"
        f"Order ID: {order_number}\nPayment: {payment_method.upper()}\nStatus: {payment_status}\nTotal: ₹{total}\nAddress: {address}\n\n"
        "Your order summary and invoice are attached."
    )
    html = f"""
    <div style=\"font-family:Arial,sans-serif;background:#f4f5f1;padding:24px\">
      <div style=\"max-width:620px;margin:auto;background:#fff;padding:28px;border-radius:16px\">
        <h1>AMMA HOME FOODS</h1><p>Hi {customer_name},</p>
        <h2>Thank you for your order</h2><hr>
        <p><b>Order ID:</b> {order_number}</p><p><b>Payment:</b> {payment_method.upper()}</p>
        <p><b>Status:</b> {payment_status}</p><p><b>Total:</b> ₹{total}</p><p><b>Address:</b> {address}</p>
        <h3>Ordered Items</h3><ul>{items_html}</ul>
        <p>Your Order Summary and Invoice PDFs are attached.</p>
      </div>
    </div>
    """
    return send_email(to, f"Your Amma Home Foods order {order_number}", text, html, _attachments_from_pdfs(pdfs))


def send_status_email(to: str, customer_name: str, order_number: str, status: str) -> bool:
    return send_email(
        to,
        f"Order {order_number} update - Amma Home Foods",
        f"Hi {customer_name},\n\nYour order {order_number} is now {status}.\n\nAmma Home Foods",
    )
