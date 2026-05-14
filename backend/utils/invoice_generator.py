import os
from datetime import datetime
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

BASE_DIR = os.path.dirname(os.path.dirname(__file__))
INVOICE_DIR = os.path.join(BASE_DIR, "invoices")
LOGO_PATH = os.path.join(BASE_DIR, "assets", "logo.jpg")

BUSINESS = {
    "name": "AMMA HOME FOODS",
    "address": "Bellampalli, Mancherial Dist\nTelangana - 500001",
    "pickup": "H.No: 1-36/1/11/RRNC/2\nMS PLAZA Opposite HDFC Bank\nAmeenpur Main Road\nRajender Reddy Nagar Colony\nChanda Nagar, Ameenpur\nTelangana - 500050",
    "email": "ammahomefoods02@gmail.com",
    "phone": "6300787801",
    "delivery": 40,
}


def _ensure_dir():
    os.makedirs(INVOICE_DIR, exist_ok=True)


def _money(v):
    return f"Rs.{int(v or 0)}"


def _header(c, title):
    if os.path.exists(LOGO_PATH):
        c.drawImage(LOGO_PATH, 45, 760, width=45, height=45, preserveAspectRatio=True)

    c.setFont("Helvetica-Bold", 22)
    c.drawString(105, 785, BUSINESS["name"])

    c.setFont("Helvetica", 9)
    y = 768
    for line in BUSINESS["address"].split("\n"):
        c.drawString(105, y, line)
        y -= 12

    c.drawString(105, y - 2, f'Phone: {BUSINESS["phone"]} | Email: {BUSINESS["email"]}')

    c.setFont("Helvetica-Bold", 16)
    c.drawCentredString(297, 705, title)


def _order_details(c, order):
    shipping = order.get("shipping", {})
    y = 665

    rows = [
        ("Order ID", order.get("order_number", "")),
        ("Date", str(order.get("created_at", datetime.utcnow()))),
        ("Customer Name", shipping.get("name", "")),
        ("Phone", shipping.get("phone", "")),
        ("Payment Method", order.get("payment_method", "").upper()),
        ("Payment Status", order.get("payment_status", "pending")),
    ]

    if order.get("razorpay_payment_id"):
        rows.append(("Payment ID", order.get("razorpay_payment_id")))

    c.setFont("Helvetica", 10)

    for label, value in rows:
        c.drawString(60, y, f"{label}:")
        c.drawString(180, y, str(value))
        y -= 15

    y -= 8
    c.setFont("Helvetica-Bold", 10)
    c.drawString(60, y, "Delivery Address:")
    y -= 14

    c.setFont("Helvetica", 10)
    c.drawString(60, y, shipping.get("address", ""))
    y -= 15
    c.drawString(60, y, f'{shipping.get("city", "")} - {shipping.get("pincode", "")}')

    y -= 28
    c.setFont("Helvetica-Bold", 10)
    c.drawString(60, y, "Seller Pickup Address:")
    y -= 14

    c.setFont("Helvetica", 10)
    for line in BUSINESS["pickup"].split("\n"):
        c.drawString(60, y, line)
        y -= 13

    return y - 20


def _items_table(c, order, y):
    items = order.get("items", [])

    c.setFont("Helvetica-Bold", 10)
    c.drawString(60, y, "Item")
    c.drawString(330, y, "Qty")
    c.drawString(390, y, "Price")
    c.drawString(475, y, "Total")

    y -= 12
    c.line(60, y, 535, y)
    y -= 18

    subtotal = 0

    c.setFont("Helvetica", 10)
    for item in items:
        name = item.get("name") or item.get("product_id") or "Item"
        qty = int(item.get("qty") or item.get("quantity") or 1)
        price = int(item.get("price") or 0)
        total = qty * price
        subtotal += total

        c.drawString(60, y, name[:38])
        c.drawString(335, y, str(qty))
        c.drawString(390, y, _money(price))
        c.drawString(475, y, _money(total))
        y -= 22

    grand = subtotal + BUSINESS["delivery"]

    y -= 10
    c.setFont("Helvetica-Bold", 10)
    c.drawRightString(535, y, f"Subtotal: {_money(subtotal)}")
    y -= 15
    c.drawRightString(535, y, f'Delivery Charge: {_money(BUSINESS["delivery"])}')
    y -= 15
    c.drawRightString(535, y, f"Grand Total: {_money(grand)}")

    return y - 35


def _footer(c, y):
    c.setFont("Helvetica", 8)
    c.drawString(60, y, "GST: Not applicable | FSSAI: Not applicable")
    y -= 12
    c.drawString(60, y, "This is a simple order receipt for homemade food products.")
    y -= 25
    c.setFont("Helvetica-Bold", 10)
    c.drawCentredString(297, y, "Thank you for ordering from Amma Home Foods!")


def _create_pdf(order, filename, title):
    _ensure_dir()
    path = os.path.join(INVOICE_DIR, filename)

    c = canvas.Canvas(path, pagesize=A4)
    _header(c, title)
    y = _order_details(c, order)
    y = _items_table(c, order, y)
    _footer(c, max(y, 80))
    c.save()

    return filename


def create_order_pdfs(order):
    order_id = order.get("order_number") or str(order.get("_id"))

    summary = _create_pdf(
        order,
        f"Order_ID_{order_id}.pdf",
        "Amma Home Foods Order: Summary and Receipt",
    )

    invoice = _create_pdf(
        order,
        f"Order_Invoice_{order_id}.pdf",
        "Order Invoice",
    )

    return {
        "summary": summary,
        "invoice": invoice,
    }