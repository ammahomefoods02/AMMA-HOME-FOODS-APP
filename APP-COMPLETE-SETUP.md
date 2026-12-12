# Amma Home Foods App — Live Integration and Deployment

## 1. Production architecture

The app frontend is a separate React/Vite/Capacitor interface, but it uses the existing Website API as the single production backend.

```text
App frontend (web / Android)
        |
        | HTTPS + HttpOnly session cookie + CSRF
        v
https://api.ammahomepickles.in/api
        |
        +--> Shared MongoDB customer and product data
        +--> Website authentication and admin 2FA
        +--> Addresses, checkout, orders and invoices
        +--> Razorpay and COD
        +--> Shiprocket and tracking updates
        +--> Email, SMS, WhatsApp and campaigns
```

Do not deploy a second production backend for this integration. The `backend/` folder is the earlier standalone App API and is retained for reference. It has a different authentication model and must not be treated as the active production API.

## 2. Authentication

### Customers
- Email/password login uses the Website API.
- Signup uses the Website API's email/phone OTP flow.
- Password recovery uses the Website API OTP flow.
- Google login sends the verified Google ID token to the Website API.
- Sessions are held in an HttpOnly API cookie; the frontend does not use a localStorage JWT.

### Administrators
- Use the existing Website Admin password login and authenticator 2FA.
- The app opens the Website Admin login in a separate tab.
- After 2FA succeeds, return to the app and verify the existing session.
- The app checks the protected `/admin/stats` endpoint. A browser-stored role flag is never sufficient for admin access.
- Keep the App backend's blanket admin denial in place; do not remove it as a shortcut.

## 3. Frontend environment

Set:

```env
VITE_API_URL=https://api.ammahomepickles.in/api
VITE_GOOGLE_CLIENT_ID=your-approved-public-google-oauth-client-id
```

The API URL must include `/api`. The client ID is public OAuth configuration, not a private secret. Keep all provider secrets on the Website API server.

## 4. Cloudflare Pages deployment

Recommended frontend settings:

- Repository: `ammahomefoods02/AMMA-HOME-FOODS-APP`
- Production branch: merge the reviewed integration branch into `main` only after all release gates pass
- Build command: `npm ci && npm run build`
- Build output directory: `dist`
- Environment variables: `VITE_API_URL`, `VITE_GOOGLE_CLIENT_ID`
- Configure the app's custom domain in Cloudflare Pages after verifying the build and API session flow.

The Wrangler configuration already sets single-page-app fallback for client-side routes.

## 5. Required production checks

### Website API security — release blocker
The current Website API's recursive `clean_doc()` serializer converts MongoDB values but does not filter sensitive user/session fields. Before release, the Website API must remove password hashes, OTP values/hashes, admin TOTP secrets, recovery-code hashes, session token hashes and CSRF hashes from every user-facing response. This includes login/session responses, `/auth/me`, admin customer/order details and raw collection views. The App UI has been changed not to request `/auth/me` or raw session/OTP collections, but that does not replace the backend fix.

The GitHub integration currently has write access to this App repository but read-only access to the Website repository, so the Website API security change still needs an authorized write path.

### CORS and cookies
- Confirm `https://app.ammahomepickles.in` remains in the Website API's exact CORS/auth-origin allow-list.
- Confirm credentialed CORS is enabled and `X-CSRF-Token` is accepted.
- Keep the API session cookie HttpOnly, Secure in production, SameSite=Lax and host-only on the API host.

### Customer and commerce flows
- Email/password login and logout
- Signup OTP and password-reset OTP
- Google login on web and Android
- Add/update mobile number
- Product list, images, variants and offers
- Saved-address create/update/delete and ownership checks
- Server-authoritative product prices and delivery charges
- COD order creation and pending payment status
- Razorpay order creation, server amount, signature verification and success handling
- Customer order history and account-owned tracking information
- Invoice download and notifications

### Admin flows
- Website Admin password login and 2FA
- Session verification from the app
- Orders, customer records, products, delivery settings and campaign tools
- Image uploads with session cookie and CSRF token
- COD collection, invoice download and Shiprocket creation
- No raw password/OTP/session/2FA data in the app dashboard

## 6. Local development

```bash
npm ci
npm run dev
```

For a local Website API, set `VITE_API_URL` to its local API base ending in `/api`. Do not point the integrated app at the old standalone App API unless intentionally testing that legacy backend.

## 7. Android build

```bash
npm ci
npm run build
npx cap sync android
```

Open the Android project in Android Studio and build the signed release there. Never bundle private API credentials into the Android app.

## 8. Deployment safety

- Keep `main` unchanged until the integration branch passes review and tests.
- Do not deploy the App backend as a second production API.
- Do not register duplicate Razorpay, Shiprocket or Instagram webhook receivers.
- Do not merge or deploy while the Website API security blocker remains unresolved.
