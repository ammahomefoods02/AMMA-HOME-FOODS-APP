import os
import base64
from datetime import datetime, timezone

import resend
from config import settings
from motor.motor_asyncio import AsyncIOMotorClient


BASE_DIR = os.path.dirname(os.path.dirname(__file__))
INVOICE_DIR = os.path.join(BASE_DIR, "invoices")

db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


def _log_email(
    to: str,
    subject: str,
    status: str,
    error: str = "",
):
    try:
        import asyncio

        asyncio.create_task(
            db.email_logs.insert_one(
                {
                    "to": to,
                    "subject": subject,
                    "status": status,
                    "error": error,
                    "created_at": datetime.now(timezone.utc),
                }
            )
        )
    except Exception as exc:
        print("[email:log-error]", exc)


def send_email(
    to: str,
    subject: str,
    message: str,
) -> bool:
    """
    General-purpose email used by authentication flows:
    signup, login alerts, signup OTP, password reset, etc.
    """

    try:
        if not settings.RESEND_API_KEY or not settings.RESEND_FROM or not to:
            print("[email:stub] not configured")
            return False

        resend.api_key = settings.RESEND_API_KEY

        html_message = (
            str(message)
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\n", "<br>")
        )

        resend.Emails.send(
            {
                "from": settings.RESEND_FROM,
                "to": [to],
                "subject": subject,
                "html": f"""
                    <div style="
                        background:#d8d8d8;
                        padding:30px;
                        font-family:Arial,sans-serif;
                    ">
                        <div style="
                            background:#ffffff;
                            max-width:540px;
                            margin:auto;
                            padding:40px;
                        ">
                            <h1>AMMA HOME FOODS</h1>

                            <hr>

                            <p>{html_message}</p>

                            <br>

                            <p>
                                Thank you,<br>
                                <b>Amma Home Foods</b>
                            </p>
                        </div>
                    </div>
                """,
            }
        )

        _log_email(to, subject, "sent")
        print("[email:sent]", to)

        return True

    except Exception as exc:
        _log_email(to, subject, "failed", str(exc))
        print("[email:error]", exc)

        return False


def send_status_email(
    to: str,
    customer_name: str,
    order_number: str,
    status: str,
) -> bool:
    """
    Shipment-status email used by the Shiprocket webhook.
    """

    subject = (
        f"Order {order_number} status update - Amma Home Foods"
    )

    status_labels = {
        "shipped": "Shipped",
        "out_for_delivery": "Out for Delivery",
        "delivered": "Delivered",
    }

    status_label = status_labels.get(
        str(status).lower(),
        str(status).replace("_", " ").title(),
    )

    try:
        if not settings.RESEND_API_KEY or not settings.RESEND_FROM or not to:
            print("[email:stub] not configured")
            return False

        resend.api_key = settings.RESEND_API_KEY

        resend.Emails.send(
            {
                "from": settings.RESEND_FROM,
                "to": [to],
                "subject": subject,
                "html": f"""
                    <div style="
                        background:#d8d8d8;
                        padding:30px;
                        font-family:Arial,sans-serif;
                    ">
                        <div style="
                            background:#ffffff;
                            max-width:540px;
                            margin:auto;
                            padding:40px;
                        ">
                            <h1>AMMA HOME FOODS</h1>

                            <p>
                                Hi {customer_name},
                            </p>

                            <h2>
                                Your order status has been updated
                            </h2>

                            <hr>

                            <p>
                                <b>ORDER ID:</b>
                                {order_number}
                            </p>

                            <p>
                                <b>Current Status:</b>
                                {status_label}
                            </p>

                            <p>
                                Your Amma Home Foods order is now
                                <b>{status_label}</b>.
                            </p>

                            <p>
                                Thank you for choosing
                                Amma Home Foods.
                            </p>

                            <br>

                            <p>
                                Regards,<br>
                                <b>Amma Home Foods</b>
                            </p>
                        </div>
                    </div>
                """,
            }
        )

        _log_email(to, subject, "sent")
        print("[email:status-sent]", to, status_label)

        return True

    except Exception as exc:
        _log_email(to, subject, "failed", str(exc))
        print("[email:status-error]", exc)

        return False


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
    """
    Order confirmation email with generated invoice PDFs.
    """

    subject = f"Your Amma Home Foods order {order_number}"

    try:
        if not settings.RESEND_API_KEY or not settings.RESEND_FROM or not to:
            print("[email:stub] not configured")
            return False

        resend.api_key = settings.RESEND_API_KEY

        items_html = "".join(
            f"""
            <li>
                {i.get('name') or i.get('product_id')}
                × {i.get('quantity', 1)}
                - ₹{i.get('price', 0)}
            </li>
            """
            for i in items
        )

        attachments = []

        for file_name in (pdfs or {}).values():
            file_path = os.path.join(
                INVOICE_DIR,
                file_name,
            )

            if os.path.exists(file_path):
                with open(file_path, "rb") as f:
                    attachments.append(
                        {
                            "filename": file_name,
                            "content": base64.b64encode(
                                f.read()
                            ).decode("utf-8"),
                        }
                    )

        resend.Emails.send(
            {
                "from": settings.RESEND_FROM,
                "to": [to],
                "subject": subject,
                "html": f"""
                    <div style="
                        background:#d8d8d8;
                        padding:30px;
                        font-family:Arial,sans-serif;
                    ">
                        <div style="
                            background:#ffffff;
                            max-width:540px;
                            margin:auto;
                            padding:40px;
                        ">
                            <h1>AMMA HOME FOODS</h1>

                            <p>
                                Hi {customer_name},
                            </p>

                            <h2>
                                Thank you for ordering
                                from Amma Home Foods
                            </h2>

                            <hr>

                            <p>
                                <b>ORDER ID:</b>
                                {order_number}
                            </p>

                            <p>
                                <b>Payment:</b>
                                {payment_method.upper()}
                            </p>

                            <p>
                                <b>Status:</b>
                                {payment_status}
                            </p>

                            <p>
                                <b>Total:</b>
                                ₹{total}
                            </p>

                            <p>
                                <b>Address:</b>
                                {address}
                            </p>

                            <h3>Ordered Items</h3>

                            <ul>
                                {items_html}
                            </ul>

                            <p>
                                Order Summary and Invoice
                                are attached.
                            </p>
                        </div>
                    </div>
                """,
                "attachments": attachments,
            }
        )

        _log_email(to, subject, "sent")
        print("[email:sent]", to)

        return True

    except Exception as exc:
        _log_email(to, subject, "failed", str(exc))
        print("[email:error]", exc)

        return False