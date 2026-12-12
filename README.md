# Amma Home Foods App

This repository contains the Amma Home Foods customer app and mobile-friendly Admin dashboard.

## Production architecture

The app frontend uses the existing Amma Home Foods Website API and shared business database:

```text
Web app / Android app
        |
        v
https://api.ammahomepickles.in/api
        |
        +--> Shared customer accounts and sessions
        +--> Products, variants and offers
        +--> Saved addresses and orders
        +--> COD and Razorpay
        +--> Website Admin APIs and 2FA
        +--> Shiprocket, notifications and campaign services
```

The app must not create a second customer database or a separate administrator login. Authentication uses the Website API's HttpOnly session cookie and CSRF protection. Administrator access uses the existing Website Admin login and mandatory 2FA.

The `backend/` folder is retained as the earlier standalone FastAPI implementation for reference and local development. It is not the production API for this shared-API integration branch. Do not deploy it as a second production API or enable its disabled admin middleware as a shortcut.

## Frontend

- React + TypeScript + Vite
- Capacitor Android project
- Shared API client in `src/lib/api.ts`
- Production API base: `https://api.ammahomepickles.in/api`

## Environment variables

Set these in the frontend build environment:

- `VITE_API_URL=https://api.ammahomepickles.in/api`
- `VITE_GOOGLE_CLIENT_ID=<the approved public Google OAuth client ID>`

Do not place private Google, Razorpay, MongoDB, Shiprocket, email or messaging credentials in frontend variables.

## Build and checks

```bash
npm ci
npm test
npm run build
```

Production build output: `dist/`.

The included Wrangler configuration enables single-page-app fallback for client-side routes.

## Website Admin access from the app

1. Open the Website Admin login from the app.
2. Complete the existing password and authenticator 2FA flow on the website.
3. Return to the app and choose **I completed 2FA — verify session**.
4. The app checks a protected Website Admin API endpoint before showing the dashboard.

Never bypass the server-side admin role check or store admin bearer tokens in browser storage.

## Release requirements

Before production deployment, verify the Website API response-sanitization patch, API CORS credentials for the app origin, customer signup/login, Google login, address ownership, server-authoritative checkout totals, Razorpay verification, COD, order history, tracking and Website Admin 2FA. See `APP-COMPLETE-SETUP.md` for the deployment checklist.
