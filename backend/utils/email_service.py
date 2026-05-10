import resend
from config import settings


def send_email(to: str, subject: str, html: str) -> bool:

    try:
        if not settings.RESEND_API_KEY:
            print("[email:error] RESEND_API_KEY missing")
            return False

        resend.api_key = settings.RESEND_API_KEY

        resend.Emails.send({
            "from": settings.RESEND_FROM,
            "to": [to],
            "subject": subject,
            "html": html,
        })

        print(f"[email:sent] -> {to}: {subject}")

        return True

    except Exception as e:
        print(f"[email:error] {e}")
        return False


def send_order_email(to: str, order_number: str, total: int) -> bool:

    html = f"""
    <h2>Order Confirmed - Amma Home Pickles</h2>

    <p>Your order <b>#{order_number}</b> has been received.</p>

    <p>Total: <b>₹{total}</b></p>

    <p>
        We'll notify you when it ships.
        Thank you for choosing Amma Home Pickles!
    </p>
    """

    return send_email(
        to,
        f"Order #{order_number} confirmed",
        html
    )