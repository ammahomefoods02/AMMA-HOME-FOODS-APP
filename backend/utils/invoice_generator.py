import os
from datetime import datetime, timezone
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

BASE_DIR = os.path.dirname(os.path.dirname(__file__))
INVOICE_DIR = os.path.join(BASE_DIR, "invoices")
LOGO_PATH = os.path.join(BASE_DIR, "assets", "logo.jpg")
BUSINESS = {
    "name": "AMMA HOME FOODS",
    "address": "Bellampalli, Mancherial District, Telangana",
    "pickup": "H.No: 1-36/1/11/RRNC/2, MS PLAZA, Opp. HDFC Bank, Ameenpur Main Road, Rajender Reddy Nagar Colony, Chanda Nagar, Ameenpur, Telangana - 500050",
    "email": "ammahomefoods02@gmail.com",
    "phone": "6300787801",
    "delivery": 40,
}


def _money(value):
    return f"Rs.{float(value or 0):,.2f}"


def _ensure_dir():
    os.makedirs(INVOICE_DIR, exist_ok=True)


def _safe_filename(order_id: str) -> str:
    return "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in str(order_id))


def _header(c, title):
    if os.path.exists(LOGO_PATH):
        c.drawImage(LOGO_PATH, 45, 760, width=45, height=45, preserveAspectRatio=True, mask="auto")
    c.setFont("Helvetica-Bold", 20); c.drawString(105, 785, BUSINESS["name"])
    c.setFont("Helvetica", 8)
    y = 768
    for line in BUSINESS["address"].split(", "):
        c.drawString(105, y, line); y -= 10
    c.drawString(105, y, f"Phone: {BUSINESS['phone']} | Email: {BUSINESS['email']}")
    c.setFont("Helvetica-Bold", 15); c.drawCentredString(297, 705, title)


def create_order_pdf(order: dict, filename: str, title: str) -> str:
    _ensure_dir()
    path = os.path.join(INVOICE_DIR, os.path.basename(filename))
    c = canvas.Canvas(path, pagesize=A4)
    _header(c, title)
    shipping = order.get("shipping") or {}
    y = 665
    rows = [
        ("Order ID", order.get("order_number") or order.get("order_id") or ""),
        ("Date", str(order.get("created_at") or datetime.now(timezone.utc))),
        ("Customer", shipping.get("name") or order.get("name") or ""),
        ("Phone", shipping.get("phone") or order.get("phone") or ""),
        ("Payment", str(order.get("payment_method") or order.get("payment") or "").upper()),
        ("Payment Status", str(order.get("payment_status") or "pending").upper()),
    ]
    if order.get("razorpay_payment_id"):
        rows.append(("Payment ID", order["razorpay_payment_id"]))
    c.setFont("Helvetica", 9)
    for label, value in rows:
        c.drawString(60, y, f"{label}:"); c.drawString(175, y, str(value)); y -= 14
    y -= 8; c.setFont("Helvetica-Bold", 9); c.drawString(60, y, "Delivery Address:"); y -= 13
    c.setFont("Helvetica", 9)
    address = ", ".join(str(v) for v in [shipping.get("address"), shipping.get("city"), shipping.get("state"), shipping.get("pincode")] if v)
    c.drawString(60, y, address[:100]); y -= 25
    c.setFont("Helvetica-Bold", 9); c.drawString(60, y, "Items"); y -= 15
    c.drawString(60, y, "Item"); c.drawString(350, y, "Qty"); c.drawString(405, y, "Price"); c.drawString(480, y, "Total"); y -= 10; c.line(60, y, 535, y); y -= 18
    subtotal = 0
    c.setFont("Helvetica", 9)
    for item in order.get("items") or []:
        name = str(item.get("name") or item.get("product_id") or "Item")
        qty = int(item.get("quantity") or item.get("qty") or 1)
        price = float(item.get("price") or 0)
        line_total = qty * price; subtotal += line_total
        c.drawString(60, y, name[:42]); c.drawString(350, y, str(qty)); c.drawString(405, y, _money(price)); c.drawString(480, y, _money(line_total)); y -= 18
        if y < 90:
            c.showPage(); _header(c, title); y = 680; c.setFont("Helvetica", 9)
    delivery_value = order.get("delivery_charge")
    if delivery_value is None:
        delivery_value = order.get("delivery_fee")
    delivery = float(delivery_value if delivery_value is not None else BUSINESS["delivery"])
    discount = float(order.get("discount") or 0)
    grand = float(order.get("total_amount") or order.get("total") or subtotal - discount + delivery)
    y -= 8; c.setFont("Helvetica-Bold", 9)
    c.drawRightString(535, y, f"Subtotal: {_money(subtotal)}"); y -= 14
    if discount:
        c.drawRightString(535, y, f"Discount: -{_money(discount)}"); y -= 14
    c.drawRightString(535, y, f"Delivery: {_money(delivery)}"); y -= 14
    c.drawRightString(535, y, f"Grand Total: {_money(grand)}"); y -= 28
    c.setFont("Helvetica", 8); c.drawString(60, y, "GST/FSSAI details as configured by the business. This receipt is generated electronically.")
    y -= 20; c.setFont("Helvetica-Bold", 10); c.drawCentredString(297, y, "Thank you for ordering from Amma Home Foods!")
    c.save()
    return os.path.basename(path)


def create_order_pdfs(order: dict) -> dict:
    order_id = _safe_filename(order.get("order_number") or order.get("order_id") or order.get("_id"))
    return {
        "summary": create_order_pdf(order, f"Order_ID_{order_id}.pdf", "Amma Home Foods Order Summary"),
        "invoice": create_order_pdf(order, f"Order_Invoice_{order_id}.pdf", "Order Invoice"),
    }
