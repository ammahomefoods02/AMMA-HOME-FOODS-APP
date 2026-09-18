# Amma Home Foods App — Complete Separate System

This project is intentionally **separate from the Website project**.

## Architecture

```text
Android / App Frontend
        |
        v
App FastAPI Backend (separate Render service)
        |
        +--> SAME MongoDB database as Website
        +--> SAME Razorpay account
        +--> SAME Shiprocket account
        +--> Resend email
        +--> WhatsApp Cloud API
        +--> MSG91 SMS
        +--> Instagram/Meta webhook + DM
```

The Website source is not included in this project and must not be merged into it.

## App now includes

- Customer signup/login/OTP/password reset
- Verified Google ID-token login
- Products + variants from shared MongoDB
- Server-side price validation at checkout
- Server-backed cart
- Saved addresses with ownership protection
- COD and Razorpay payments
- Razorpay payment verification + webhook
- PDF Order Summary + Invoice generation
- Customer order email with PDFs
- Admin order email alerts
- WhatsApp order notification
- WhatsApp shipment/tracking notification
- MSG91 order/tracking SMS
- Shiprocket order creation
- Shiprocket AWB assignment
- Shiprocket webhook
- Live Shiprocket tracking
- Delivery-boy records and order assignment
- Admin status updates
- Admin invoice regeneration/download
- Admin customer/contacts/product/order views
- Admin notification controls
- Instagram webhook verification + automated DM replies
- Shared MongoDB-compatible order fields (`order_id`, `order_number`, `total`, `total_amount`, `payment`, `payment_method`, etc.)
- App-specific Capacitor/Android functionality remains independent

## Render backend settings

For the App backend Render service:

- Root Directory: `backend`
- Build Command: `pip install -r requirements.txt`
- Start Command: `uvicorn app:app --host 0.0.0.0 --port $PORT`
- Branch: `main`
- Auto Deploy: On Commit
- `ENV=production`

Do not point this service at the Website repository.

## Environment variables

Use `backend/.env.example` as the template. Put real secrets only in Render Environment Variables or an ignored local `.env`.

Important shared values:

- `MONGODB_URL` and `DATABASE_NAME` must point to the same database used by the Website.
- Razorpay secret stays in the App backend only.
- Shiprocket credentials stay in the App backend only.
- WhatsApp token stays in the App backend only.
- Resend/MSG91/Instagram secrets stay in the App backend only.

The Android app must never contain private backend credentials.

## Webhook endpoints

Use the App backend URL:

- Shiprocket: `/shiprocket/webhook`
- Razorpay: `/razorpay/webhook`
- Instagram: `/instagram-webhook`

If the same Shiprocket/Razorpay/Instagram account is currently configured to deliver the same event to the Website, do not register duplicate competing handlers for the same event. Choose the canonical webhook receiver and let both systems read shared MongoDB state.

## Shared database rule

Both systems can create/read orders. App-created orders are marked `source: "app"`; Website-created orders can keep their existing source. Both systems use the same order collection.

## Local development

```bash
npm install
npm run dev
```

Backend:

```bash
cd backend
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```

Set `VITE_API_URL=http://localhost:8000` for local frontend testing.

## Production safety

- Do not commit `.env` files.
- Rotate any credentials that were previously stored in old repository history.
- Keep Google ID-token verification enabled.
- Do not reintroduce the old unauthenticated Google email fallback.
- Do not trust client-side product prices; checkout resolves prices from MongoDB.
- Do not create a second Shiprocket shipment when an order already has a shipment ID/AWB.
