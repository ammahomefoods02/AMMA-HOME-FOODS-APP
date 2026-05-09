import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from config import settings

def send_email(to: str, subject: str, html: str) -> bool:
    if not settings.SMTP_EMAIL or not settings.SMTP_PASS:
        print(f"[email:stub] -> {to}: {subject}")
        return False
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_EMAIL
    msg["To"] = to
    msg.attach(MIMEText(html, "html"))
    try:
        with smtplib.SMTP(settings.SMTP_SERVER, settings.SMTP_PORT) as s:
            s.starttls()
            s.login(settings.SMTP_EMAIL, settings.SMTP_PASS)
            s.sendmail(settings.SMTP_EMAIL, [to], msg.as_string())
        return True
    except Exception as e:
        print(f"[email:error] {e}")
        return False

def send_order_email(to: str, order_number: str, total: int) -> bool:
    html = f"""
    <h2>Order Confirmed - Amma Home Pickles</h2>
    <p>Your order <b>#{order_number}</b> has been received.</p>
    <p>Total: <b>₹{total}</b></p>
    <p>We'll notify you when it ships. Thank you for choosing Amma Pickles!</p>
    """
    return send_email(to, f"Order #{order_number} confirmed", html)
