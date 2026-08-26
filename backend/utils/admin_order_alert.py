import resend

from config import settings



ADMIN_ORDER_EMAIL = settings.ORDER_ALERT_EMAIL


def send_admin_order_alert(
    *,
    order_number: str,
    customer_name: str,
    customer_email: str,
    customer_phone: str,
    total_amount: float,
    payment_method: str,
    payment_status: str,
    shipping: dict,
    items: list,
):
    try:
        if not settings.RESEND_API_KEY:
            print(
                "ADMIN ORDER ALERT: RESEND_API_KEY missing"
            )
            return

        resend.api_key = settings.RESEND_API_KEY

        item_lines = []

        for item in items:
            name = item.get("name", "Item")
            quantity = item.get(
                "quantity",
                item.get("qty", 1),
            )
            price = item.get("price", 0)

            item_lines.append(
                f"- {name} x {quantity} - Rs. {price}"
            )

        items_text = "\n".join(item_lines)

        address = ", ".join(
            str(value)
            for value in [
                shipping.get("address"),
                shipping.get("city"),
                shipping.get("state"),
                shipping.get("pincode"),
            ]
            if value
        )

        subject = (
            f"🔔 New Order Received - "
            f"{order_number} - "
            f"Rs. {total_amount:.2f}"
        )

        body = f"""
NEW ORDER RECEIVED

Order ID:
{order_number}

Customer:
{customer_name}

Customer Email:
{customer_email}

Phone:
{customer_phone}

------------------------

ORDER ITEMS

{items_text}

------------------------

Total:
Rs. {total_amount:.2f}

Payment Method:
{payment_method.upper()}

Payment Status:
{payment_status.upper()}

------------------------

DELIVERY ADDRESS

{address}

------------------------

A new order has been received on Amma Home Foods.

Open the admin dashboard to process the order.
""".strip()

        result = resend.Emails.send(
            {
                "from": settings.RESEND_FROM,
                "to": [ADMIN_ORDER_EMAIL],
                "subject": subject,
                "text": body,
            }
        )

        print(
            "ADMIN ORDER ALERT SENT:",
            order_number,
            result,
        )

    except Exception as error:
        # IMPORTANT:
        # notification failure must never fail the order
        print(
            "ADMIN ORDER ALERT ERROR:",
            error,
        )