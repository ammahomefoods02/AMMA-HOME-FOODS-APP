import os
import base64
import resend
from config import settings

BASE_DIR = os.path.dirname(os.path.dirname(__file__))
INVOICE_DIR = os.path.join(BASE_DIR, "invoices")


def send_order_email_with_pdfs(
    to: str,
    customer_name: str,
    order_number: str,
    total: int,
    items: list,
    address: str,
    payment_method: str,
    payment_status: str,
    pdfs: dict,
) -> bool:
    try:
        resend.api_key = settings.RESEND_API_KEY

        items_html = "".join(
            f"<li>{i.get('name') or i.get('product_id')} × {i.get('quantity', 1)} - ₹{i.get('price', 0)}</li>"
            for i in items
        )

        attachments = []

        for file_name in pdfs.values():
            file_path = os.path.join(INVOICE_DIR, file_name)

            if os.path.exists(file_path):
                with open(file_path, "rb") as f:
                    attachments.append({
                        "filename": file_name,
                        "content": base64.b64encode(f.read()).decode("utf-8"),
                    })

        resend.Emails.send({
            "from": settings.RESEND_FROM,
            "to": [to],
            "subject": f"Your Amma Home Foods order {order_number}",
            "html": f"""
            <div style="background:#d8d8d8;padding:30px;font-family:Arial;">
              <div style="background:white;max-width:540px;margin:auto;padding:40px;">
                <h1 style="font-size:32px;font-weight:800;">AMMA HOME FOODS</h1>

                <p>Hi {customer_name},</p>

                <h2>Thank you for ordering from Amma Home Foods</h2>

                <hr/>

                <p><b>ORDER ID:</b> {order_number}</p>
                <p><b>Payment:</b> {payment_method.upper()}</p>
                <p><b>Status:</b> {payment_status}</p>
                <p><b>Total:</b> ₹{total}</p>
                <p><b>Address:</b> {address}</p>

                <h3>Ordered Items</h3>
                <ul>{items_html}</ul>

                <p>2 PDFs attached: Order Summary and Order Invoice.</p>

                <div style="background:#6b2f1f;color:white;padding:14px;text-align:center;border-radius:8px;">
                  Pure Homemade Taste • Freshly Prepared • Hygienic Packing
                </div>
              </div>
            </div>
            """,
            "attachments": attachments,
        })

        print("[email:sent]", to)
        return True

    except Exception as e:
        print("[email:error]", e)
        return False