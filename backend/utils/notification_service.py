from utils.email_service import send_order_email_with_pdfs
from utils.admin_order_alert import send_admin_order_alert
from utils.sms_service import send_order_sms, send_tracking_sms
from utils.whatsapp_service import send_order_whatsapp, send_tracking_whatsapp


def order_notifications(order: dict, pdfs: dict | None = None) -> dict:
    shipping = order.get("shipping") or {}
    user_email = order.get("email") or ""
    customer_name = order.get("customer_name") or shipping.get("name") or "Customer"
    order_number = str(order.get("order_number") or order.get("order_id") or order.get("_id"))
    results = {}
    if pdfs and user_email:
        results["customer_email"] = send_order_email_with_pdfs(
            user_email,
            customer_name,
            order_number,
            int(order.get("total_amount") or order.get("total") or 0),
            order.get("items") or [],
            shipping.get("address") or order.get("address") or "",
            order.get("payment_method") or order.get("payment") or "cod",
            order.get("payment_status") or "pending",
            pdfs,
        )
    results["admin_email"] = bool(send_admin_order_alert(
        order_number=order_number,
        customer_name=customer_name,
        customer_email=user_email,
        customer_phone=shipping.get("phone") or order.get("phone") or "",
        total_amount=float(order.get("total_amount") or order.get("total") or 0),
        payment_method=order.get("payment_method") or order.get("payment") or "cod",
        payment_status=order.get("payment_status") or "pending",
        shipping=shipping,
        items=order.get("items") or [],
    ))
    results["whatsapp"] = send_order_whatsapp(order)
    results["sms"] = send_order_sms(shipping.get("phone") or order.get("phone") or "", order_number, int(order.get("total_amount") or order.get("total") or 0))
    return results


def tracking_notifications(order: dict, status: str) -> dict:
    shipping = order.get("shipping") or {}
    phone = shipping.get("phone") or order.get("phone") or ""
    name = shipping.get("name") or order.get("name") or order.get("customer_name") or "Customer"
    order_number = str(order.get("order_number") or order.get("order_id") or order.get("_id"))
    awb = str(order.get("awb_code") or "")
    courier = str(order.get("courier_name") or "")
    return {
        "whatsapp": send_tracking_whatsapp(phone, name, status, awb, courier) if awb else False,
        "sms": send_tracking_sms(phone, order_number, status),
    }
