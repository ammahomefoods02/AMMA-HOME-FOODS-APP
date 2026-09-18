import re
from typing import Any
import requests
from config import settings


def _phone(phone: str | None) -> str:
    digits = re.sub(r"\D", "", str(phone or ""))
    if len(digits) == 10:
        digits = "91" + digits
    return digits


def _send_template(to: str, template_name: str, components: list[dict[str, Any]]) -> bool:
    if not settings.WHATSAPP_ACCESS_TOKEN or not settings.WHATSAPP_PHONE_NUMBER_ID:
        print("[whatsapp] not configured")
        return False
    recipient = _phone(to)
    if not recipient:
        return False
    url = f"https://graph.facebook.com/{settings.WHATSAPP_GRAPH_VERSION}/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
    payload = {
        "messaging_product": "whatsapp",
        "to": recipient,
        "type": "template",
        "template": {
            "name": template_name,
            "language": {"code": settings.WHATSAPP_TEMPLATE_LANGUAGE},
            "components": components,
        },
    }
    try:
        response = requests.post(
            url,
            json=payload,
            headers={
                "Authorization": f"Bearer {settings.WHATSAPP_ACCESS_TOKEN}",
                "Content-Type": "application/json",
            },
            timeout=20,
        )
        response.raise_for_status()
        print("[whatsapp] sent", template_name, recipient)
        return True
    except Exception as exc:
        print("[whatsapp] error:", getattr(response, "text", ""), exc)
        return False


def send_order_whatsapp(order: dict) -> bool:
    shipping = order.get("shipping") or {}
    phone = shipping.get("phone") or order.get("phone")
    items = order.get("items") or []
    item_text = ", ".join(
        f"{i.get('name') or i.get('product_id') or 'Item'} x{int(i.get('quantity') or i.get('qty') or 1)}"
        for i in items
    )
    order_id = str(order.get("order_number") or order.get("order_id") or order.get("_id") or "N/A")
    components = [{
        "type": "body",
        "parameters": [
            {"type": "text", "text": str(order.get("customer_name") or shipping.get("name") or "Customer")},
            {"type": "text", "text": _phone(phone)},
            {"type": "text", "text": str(order.get("payment_method") or order.get("payment") or "Online")},
            {"type": "text", "text": item_text or "Items"},
            {"type": "text", "text": str(order.get("total_amount") or order.get("total") or 0)},
            {"type": "text", "text": str(shipping.get("address") or order.get("address") or "Address not provided")},
            {"type": "text", "text": order_id},
        ],
    }, {
        "type": "button", "sub_type": "quick_reply", "index": "0",
    }, {
        "type": "button", "sub_type": "url", "index": "1",
        "parameters": [{"type": "text", "text": order_id}],
    }]
    return _send_template(phone, settings.WHATSAPP_ORDER_TEMPLATE, components)


def send_tracking_whatsapp(phone: str, name: str, status: str, awb: str, courier: str = "") -> bool:
    if not phone or not awb:
        return False
    components = [{
        "type": "body",
        "parameters": [
            {"type": "text", "text": name or "Customer"},
            {"type": "text", "text": courier or "Courier"},
            {"type": "text", "text": status or "Shipped"},
        ],
    }, {
        "type": "button", "sub_type": "url", "index": "0",
        "parameters": [{"type": "text", "text": str(awb)}],
    }]
    return _send_template(phone, settings.WHATSAPP_TRACKING_TEMPLATE, components)
