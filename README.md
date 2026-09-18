# Amma Home Foods App

Independent Android/App codebase for Amma Home Foods.

**This project is intentionally separate from the Website.** It has its own frontend, FastAPI backend, Render deployment, and mobile runtime. It shares the business database and external service accounts with the Website only through server-side APIs/data.

See **APP-COMPLETE-SETUP.md** for the complete architecture, integrations, environment variables, Render settings, and webhook configuration.

## Active backend

`backend/` — FastAPI

## Active frontend

`src/` — React/Vite/Capacitor

## Shared business infrastructure

- MongoDB
- Razorpay
- Shiprocket
- Resend
- WhatsApp Cloud API
- MSG91
- Instagram/Meta

Private credentials belong only in the App backend environment. Never bundle them into Android.
