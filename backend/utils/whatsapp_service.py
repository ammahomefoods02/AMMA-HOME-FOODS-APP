import requests
from config import settings

def _phone(value: str) -> str:
    digits = "".join(ch for ch in str(value or "") if ch.isdigit())
    if digits.startswith("91") and len(digits) >= 12:
        return digits
    return "91" + digits if digits else ""

def _send(payload: dict) -> bool:
    if not settings.WHATSAPP_ACCESS_TOKEN or not settings.WHATSAPP_PHONE_NUMBER_ID:
        print("[whatsapp:stub] not configured")
        return False
    try:
        url = f"https://graph.facebook.com/{settings.WHATSAPP_API_VERSION}/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
        r = requests.post(url, json=payload, headers={
            "Authorization": f"Bearer {settings.WHATSAPP_ACCESS_TOKEN}",
            "Content-Type": "application/json",
        }, timeout=15)
        if not r.ok:
            print("[whatsapp:error]", r.status_code, r.text[:1000])
        return r.ok
    except Exception as exc:
        print("[whatsapp:error]", exc)
        return False

def send_order_whatsapp(order: dict) -> bool:
    phone = _phone(order.get("phone") or order.get("customer_phone") or order.get("shipping", {}).get("phone"))
    if not phone:
        return False
    items = order.get("items") or []
    items_text = ", ".join(f"{i.get('name') or i.get('product_id') or 'Item'} x{int(i.get('quantity') or i.get('qty') or 1)}" for i in items)
    order_id = str(order.get("order_number") or order.get("order_id") or order.get("_id") or "N/A")
    address = order.get("address") or order.get("shipping", {}).get("address") or "Address not provided"
    params = [
        str(order.get("customer_name") or order.get("name") or "Customer"),
        phone,
        str(order.get("payment_method") or order.get("payment") or "Online"),
        items_text or "Items",
        str(order.get("total_amount") or order.get("total") or 0),
        address,
        order_id,
    ]
    payload = {
        "messaging_product": "whatsapp", "to": phone, "type": "template",
        "template": {"name": settings.WHATSAPP_ORDER_TEMPLATE, "language": {"code": "en"}, "components": [
            {"type": "body", "parameters": [{"type": "text", "text": p} for p in params]},
        ]},
    }
    return _send(payload)

def send_tracking_whatsapp(order: dict, status: str | None = None) -> bool:
    phone = _phone(order.get("phone") or order.get("customer_phone") or order.get("shipping", {}).get("phone"))
    awb = str(order.get("awb_code") or "").strip()
    if not phone or not awb:
        return False
    payload = {
        "messaging_product": "whatsapp", "to": phone, "type": "template",
        "template": {"name": settings.WHATSAPP_TRACKING_TEMPLATE, "language": {"code": "en"}, "components": [
            {"type": "body", "parameters": [
                {"type": "text", "text": str(order.get("customer_name") or order.get("name") or "Customer")},
                {"type": "text", "text": str(order.get("courier_name") or "Courier")},
                {"type": "text", "text": str(status or order.get("shipment_status") or order.get("status") or "Shipped")},
            ]},
            {"type": "button", "sub_type": "url", "index": "0", "parameters": [{"type": "text", "text": awb}]},
        ]},
    }
    return _send(payload)
