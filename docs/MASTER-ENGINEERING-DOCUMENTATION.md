# AMMA HOME FOODS — Android / Customer App
## Complete Product & Engineering Documentation

**Document type:** Product Requirements Document (PRD) • UI/Design Rulebook • Architecture • Data & API Contracts • Authentication • Native Android • Integrations • CI/CD • Testing • Debugging • Source of Truth  
**Baseline date:** 2026-12-22  
**Repository:** [ammahomefoods02/AMMA-HOME-FOODS-APP](https://github.com/ammahomefoods02/AMMA-HOME-FOODS-APP)  
**Baseline branch / commit:** `main` / `9fe05928da30da51cb9956115487534c719059a2`  
**Release baseline:** tag `v1.8`; Android `versionName=1.8`, `versionCode=12`  
**Production API:** `https://api.ammahomepickles.in/api`  
**Application ID:** `com.ammahomepickles.app`

> This is the source-based engineering baseline for the current repository main branch. It is not a claim that every production integration has been live-tested. Update this document whenever app routes, API contracts, authentication, native plugins, build/release workflows, or production dependencies change.

---

## 1. Executive Summary

Amma Home Foods is a customer ordering application with a React web interface and an Android application packaged using Capacitor. The app is a separate frontend client, but it intentionally shares the Website API and business database. It is not intended to operate a second production customer database or a duplicate administrator identity system.

The application supports product discovery, variants and offers, customer accounts, saved addresses, cart and checkout, COD and Razorpay payments, order history, tracking, notifications, customer profile management, and a mobile-accessible administration interface.

**System-of-record rule:** the Website API at `https://api.ammahomepickles.in/api` is authoritative for customer identity, product catalogue, current prices, addresses, orders, payment verification, shipment data, and admin authorization.

## 2. Product Requirements Document (PRD)

### 2.1 Product goals
- Provide a mobile-first ordering experience for Amma Home Foods customers.
- Reuse existing website accounts and order history.
- Keep prices, discounts, delivery fees, coupon rules, and payment status server-authoritative.
- Provide reliable order visibility and notification deep links.
- Reuse Website Admin authentication and mandatory 2FA rather than creating an app-only admin account.
- Preserve existing Android install identity and signing continuity across releases.

### 2.2 User roles
| Role | Capabilities |
|---|---|
| Visitor | Sign in, sign up, recover account, view public legal/about information. |
| Customer | Browse products after authentication, manage cart/addresses, place orders, view orders, tracking and notifications, manage profile and consent. |
| Administrator | Access the existing Website Admin account after password/Google sign-in and TOTP 2FA; app verifies server-side admin authorization. |

### 2.3 Functional scope
- Authentication: email/password, Google credential, signup OTP, password recovery, logout, session refresh.
- Catalogue: Pickles and Pindi Vantalu categories, product details, variants/weights, search, menu and product images.
- Cart: add/update/remove items and retain cart state through the app's cart context.
- Checkout: address selection and management, server pricing, delivery settings, COD, Razorpay, payment reconciliation and retry recovery.
- Orders: customer order history, order detail/tracking and invoice path where provided by the API.
- Notifications: in-app notification list/read state, Android push registration, notification channel routing and deep links.
- Profile: account phone update, marketing consent and push preferences.
- Administration: stats, orders, products, customers, delivery settings, email logs, COD collection, invoices and manual Shiprocket actions.

### 2.4 Non-functional requirements
- HTTPS for production API traffic.
- No provider secrets in Vite variables, Android assets, or source control.
- Android access token stored using the native secure-token plugin; never persist it as a localStorage JWT.
- Browser requests use credentialed cookies and CSRF protection.
- Backend calculates order totals from current product records.
- Admin access must be verified by the server, not a client-side role flag.
- Production release must retain the existing application ID and production signing identity.

## 3. UI Route Inventory

Routes are taken from `src/App.tsx`. Protected routes require an authenticated user unless noted.

| Route | Screen | Access |
|---|---|---|
| `/`, `/login` | Login | Public |
| `/signup` | Signup / OTP request | Public |
| `/verify-signup` | Signup OTP verification | Public |
| `/forgot-password` | Password recovery | Public |
| `/home` | Home / catalogue showcase | Customer |
| `/pickles` | Pickles category | Customer |
| `/pindi-vantalu` | Pindi Vantalu category | Customer |
| `/product/:id` | Product detail | Customer |
| `/cart` | Cart | Customer |
| `/checkout` | Checkout / payment | Customer |
| `/profile` | Profile and preferences | Customer |
| `/orders` | Order history | Customer |
| `/notifications` | Notifications | Customer |
| `/campaign/:campaignId` | Campaign landing | Customer |
| `/message` | Push-message landing | Customer |
| `/search` | Search | Customer |
| `/menu` | Menu | Customer |
| `/contact` | Contact | Customer |
| `/addresses` | Saved addresses | Customer |
| `/track` | Order tracking | Customer |
| `/admin`, `/ops-admin-7k9x` | Admin dashboard entry | Authenticated; server admin check required |
| `/privacy`, `/terms`, `/about` | Legal and about content | Public |
| `/refund-policy`, `/shipping-policy` | Policy documents | Public |
| `*` | Not found | Public |

The root route currently renders Login; it is not the same route as the protected Home screen.

## 4. Design Rulebook

### 4.1 Current implementation
- React 18 + TypeScript + Vite.
- React Router 7 for client-side navigation.
- Tailwind CSS and shadcn/ui / Radix-based components.
- TanStack Query for asynchronous server state where used.
- Lucide React icons and Framer Motion for interaction/transition effects.
- Capacitor Android shell with native Java plugins.

### 4.2 Design and interaction rules
- Treat Android as a mobile-first product; keep touch targets, safe areas, keyboard behavior and scroll behavior usable on small screens.
- Keep shared UI primitives in `src/components/ui/`; avoid duplicating primitive implementations.
- Keep route-level screens in `src/pages/`, reusable navigation and product surfaces in `src/components/`, and shared state in `src/context/`.
- Use INR for customer-facing prices and preserve the server's current variant/offer values.
- Provide explicit loading, empty, validation, network-error and success states for checkout/auth flows.
- Do not show a successful payment/order state until the API verifies or reconciles the transaction.
- Preserve notification route/deep-link handling and pending Razorpay recovery behavior.
- Do not introduce a local-only admin permission state.

### 4.3 Frontend code organization
- `src/App.tsx`: route tree, route protection, app-level native event/push wiring.
- `src/context/AuthContext.tsx`: customer session and order context.
- `src/context/CartContext.tsx`: cart state.
- `src/lib/api.ts`: API base URL, credentials, CSRF, native bearer token and response helpers.
- `src/lib/secureToken.ts`: secure native token bridge.
- `src/pages/`: customer, checkout, admin, policy and campaign screens.
- `src/components/`: navigation, product cards, banners, campaign and shared UI.
- `src/data/products.ts`: local/static product data retained for compatibility; production catalogue should be read from API where the screen uses API data.

## 5. System Architecture

```text
Customer browser / Android app
        |
        | React + Vite; Android packaged by Capacitor
        |
        +-- Browser: HttpOnly session cookie + CSRF header
        |
        +-- Android: revocable 7-day Bearer token in Android secure storage
        |
        v
https://api.ammahomepickles.in/api
        |
        +-- Website authentication + customer records
        +-- Products, variants, offers and coupons
        +-- Addresses, pricing, delivery settings and orders
        +-- Razorpay payment verification and reconciliation
        +-- COD collection and invoices
        +-- Shiprocket and tracking webhooks
        +-- Email / SMS / WhatsApp / push / campaign services
        |
        v
Shared MongoDB business database
```

### 5.1 Active versus legacy backend
The repository's `backend/` directory is an earlier standalone FastAPI app with its own settings, JWT model, MongoDB configuration and route modules. The current app README and setup guide explicitly identify it as retained reference/local-development code, **not the production API for the shared-Website-API integration**.

The `legacy/supabase/` directory contains earlier Supabase Edge Functions and a migration. It is also not the active production source of truth for the integrated app.

Do not deploy either legacy backend as a second production API or redirect the integrated app to it by accident.

## 6. Configuration and Environment

### 6.1 App frontend build variables
| Variable | Purpose | Classification |
|---|---|---|
| `VITE_API_URL` | API base; production value includes `/api` | Public build configuration |
| `VITE_GOOGLE_CLIENT_ID` | Approved public Google OAuth client ID | Public client identifier |

Default API in `src/lib/api.ts`: `https://api.ammahomepickles.in/api`. The client normalizes the base to end in `/api`.

Do not place Google client secrets, Razorpay secret, MongoDB URI, Shiprocket credentials, Firebase service-account JSON, Resend key, WhatsApp tokens or JWT signing keys in `VITE_*` variables.

### 6.2 Legacy backend environment
`backend/.env.example` lists `MONGODB_URL`, `DATABASE_NAME`, `SECRET_KEY`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, Google client IDs, Razorpay keys/webhook secret, admin email, frontend URL and backend URL. These variables belong to the legacy standalone backend unless a deliberate local test is being performed. They are not the active integrated app's production environment.

## 7. Authentication and Authorization

### 7.1 Browser session
- Uses the Website API's existing HttpOnly session cookie.
- Mutating browser requests send `X-CSRF-Token`.
- CSRF token is held in sessionStorage by the app client.
- If missing, the app attempts `POST /auth/csrf/recover`.
- Requests use `credentials: "include"`.
- Do not store browser session JWTs in localStorage.

### 7.2 Android session
- The API returns an access token for native app sign-in.
- `src/lib/api.ts` detects the Android native platform and reads/writes the token through `src/lib/secureToken.ts`.
- Native token storage is delegated to the Android secure-token plugin and Android Keystore-backed storage.
- The app checks JWT expiry and treats the mobile session as a revocable 7-day session.
- Expired/unreadable tokens are cleared and the customer is asked to sign in again.
- A compatibility helper exists for explicit bearer headers; do not use localStorage as the token vault.

### 7.3 Customer authentication endpoints consumed
- `POST /auth/signup/request-otp`
- `POST /auth/login`
- `POST /auth/google`
- `GET /auth/me`
- `PUT /auth/phone`
- `POST /auth/logout`
- Password recovery routes are implemented by the Website API and exposed through the app's Forgot Password flow.

### 7.4 Admin authentication
- Admin identity is the Website Admin identity.
- Password/Google sign-in is followed by authenticator TOTP setup/verification as required.
- The app opens the Website Admin login/2FA flow and then verifies the session against protected `/admin/stats`.
- A client-side `isAdmin` value alone is never sufficient.
- Keep the legacy app backend's admin denial safeguards intact.

## 8. Shared API Catalogue — App Usage

All paths below are relative to `https://api.ammahomepickles.in/api`. The Website repository is the implementation source for these routes.

### 8.1 Identity and session
- `POST /auth/signup/request-otp`
- `POST /auth/signup/resend-otp`
- `POST /auth/signup/verify-otp`
- `POST /auth/login`
- `POST /auth/google`
- `GET /auth/me`
- `PUT /auth/phone`
- `POST /auth/logout`
- `POST /auth/csrf/recover`
- `POST /auth/forgot-password`
- `POST /auth/verify-otp`
- `POST /auth/reset-password`
- `POST /auth/admin/2fa/setup`
- `POST /auth/admin/2fa/enable`
- `POST /auth/admin/2fa/verify`
- `PUT /auth/marketing-consent`

### 8.2 Catalogue and checkout
- `GET /products`, `GET /products/{pid}`, `GET /products/home-showcase`, `GET /products/gallery`
- `GET /addresses`, `POST /addresses`, `PUT /addresses/{aid}`, `DELETE /addresses/{aid}`
- `POST /pricing/quote`
- `GET /delivery-settings`
- `POST /orders`
- `POST /orders/{oid}/verify-payment`
- `POST /orders/{oid}/reconcile-payment`
- `GET /orders/mine`, `GET /orders/{oid}`, `GET /orders/track/{tracking_id}`
- `GET /orders/{oid}/invoice`

### 8.3 App admin surface
- `GET /admin/stats`
- `GET /admin/orders`, `GET /admin/orders/{oid}`
- `PUT /admin/orders/{oid}/status`
- `POST /admin/orders/{oid}/cod-collected`
- `GET /admin/customers`, `GET /admin/customers/{cid}`
- `GET /admin/products`, `POST /admin/products`, `PUT /admin/products/{pid}`, `PATCH /admin/products/{pid}/status`, `POST /admin/products/{pid}/image`
- `GET /admin/email-logs`
- `GET /admin/delivery-settings`, `PUT /admin/delivery-settings`
- `GET /admin/collection/{collection}` (restricted operational/admin surface)
- `POST /admin/orders/{oid}/shiprocket`
- `GET /admin/orders/{oid}/invoice`

### 8.4 Notifications and campaigns
- `GET /notifications/mine`
- `POST /notifications/{notification_id}/read`
- `POST /notifications/read-all`
- `POST /push/android/register`
- `POST /push/android/unregister`
- `GET /campaigns/active`
- `GET /campaigns/{campaign_id}/public`
- Campaign landing and push-message screens consume campaign/deep-link data from the shared API.

### 8.5 API authority rules
- The client sends product IDs, variant weights and quantities; the server resolves active products and current variant prices.
- Server computes subtotal, offer discount, coupon discount, delivery and final amount.
- Razorpay amount and order identifiers must come from the server.
- Verify Razorpay signature on the server; reconcile pending/uncertain payments before retrying.
- Address IDs must belong to the authenticated customer.
- Order reads/tracking must be scoped to the authenticated customer except public tracking fields explicitly exposed by the backend.
- Shiprocket creation is an explicit admin action; it is not an automatic side effect of customer checkout/payment verification.

## 9. Data Model and Source of Truth

The integrated app does not own a second production database. It consumes Website API data stored in the Website backend's MongoDB database. The Website API source references these collections (collection names are source-derived; exact field schema is application-defined and may evolve):

- `users`: customer/admin identity, password hash, role, phone, marketing consent, login and 2FA state.
- `products`: product names, category, descriptions, image references, variants/prices, offer metadata, stock and display flags.
- `addresses`: customer-owned delivery addresses.
- `orders`: order number, user reference, line items, server-calculated amounts, payment fields, order status, shipping/tracking, invoice and timestamps.
- `settings`: delivery charge/enablement and operational settings.
- `coupons`: code, active state, eligibility, discount rules and usage limits.
- `email_logs`, `notification_jobs`, `customer_notifications`: delivery and notification records.
- `sessions`, `signup_otps`, `password_otps`, `admin_auth_challenges`, `rate_limits`, `security_events`, `security_alert_dedup`: authentication/security records.
- `campaigns`, `campaign_events`, `campaign_broadcast_schedules`, `campaign_email_schedules`, `campaign_email_deliveries`, `marketing_broadcasts`, `marketing_delivery_logs`, `marketing_message_jobs`: campaign and marketing operations.
- `android_push_tokens`, `android_push_deliveries`, `push_subscriptions`: device/browser push.
- `contacts`, `event_orders`, `festival_events`, `whatsapp_inbound_messages`, `whatsapp_messages`, `whatsapp_sessions`: support, event and messaging workflows.

**Schema limitation:** MongoDB collections are used directly in the FastAPI service; this repository does not provide a single formal schema/migration catalogue for all collections. Treat the route handlers, validators and database update logic as the current contract. Do not infer a field as required unless enforced in code.

## 10. Payments, Shipping and Order Lifecycle

### 10.1 COD
- Customer chooses COD at checkout.
- Server creates the order and calculates all values.
- Payment status should remain pending until COD is collected and the admin records collection through the supported endpoint.
- Admin uses `POST /admin/orders/{oid}/cod-collected`.

### 10.2 Razorpay
- Server creates the Razorpay order and returns authoritative amount/order identifiers.
- App opens the payment experience (native Razorpay bridge where applicable / supported web flow).
- App posts payment identifiers and signature to `/orders/{oid}/verify-payment`.
- App can call `/orders/{oid}/reconcile-payment` to recover from app restarts or ambiguous callback outcomes.
- Server also handles signed Razorpay webhooks.
- Never treat client callback success alone as final proof of payment.

### 10.3 Shipping
- Website API owns Shiprocket integration and shipment state.
- Admin explicitly creates/assigns/refreshes/cancels shipments.
- Tracking webhook updates order tracking state.
- Customer app reads only its permitted order/tracking information.

## 11. Native Android Architecture

| Property | Current source value |
|---|---|
| Capacitor app name | Amma Home Foods |
| Application ID | `com.ammahomepickles.app` |
| Android namespace | `com.ammahomepickles.app` |
| Version name | `1.8` |
| Version code | `12` |
| Web assets directory | `dist` |
| Capacitor major | 8.x in project dependency declarations |

Native Java plugins in the repository:
- `MainActivity.java`: Capacitor activity / native plugin registration entry.
- `NotificationBridgePlugin.java`: Android notification settings and local notification bridge functions.
- `RazorpayNativePlugin.java`: native Razorpay integration bridge.
- `SecureTokenPlugin.java`: secure token storage bridge.

Push notification channels currently defined by the app:
- `order_updates`
- `marketing_updates_v2`

The app uses Firebase Cloud Messaging through Capacitor Push Notifications. The Firebase project configuration file is present in the repository. Firebase service-account JSON/private credentials must remain server-side and must never be added to the Android project.

## 12. Integrations

| Integration | Responsibility | Secret/config location |
|---|---|---|
| Website API | Core business API and identity | Server deployment; public API URL in app |
| MongoDB | Shared business records | Website backend only |
| Google OAuth | Customer sign-in | Public client ID in frontend; verification config on API |
| Razorpay | Online payment | API server secrets; public key/config only where required by SDK |
| Shiprocket | Shipment creation and tracking | Website API server |
| Firebase FCM | Android push | App Firebase project config; service account on API |
| Email / Resend | OTP and transactional email | Website API server |
| WhatsApp / SMS | OTP and operational messaging | Website API server |
| Campaign services | Campaign content, opt-in broadcasts and deep links | Website API server |

## 13. Build, CI and Deployment

### 13.1 Local commands
Run from the repository root:
```powershell
npm ci
npm test
npm run build
npx cap sync android
```

For local browser development:
```powershell
npm run dev
```

### 13.2 App CI and Cloudflare
Repository workflows include:
- `.github/workflows/app-ci.yml`: app CI checks (inspect the workflow before changing its required gates).
- `.github/workflows/cloudflare-deploy.yml`: builds with Node 22 and deploys the frontend using Wrangler when `main` is pushed or manually dispatched.
- `.github/workflows/android-apk.yml`, `android-aab.yml`, `android-direct-apk.yml`: Android artifact/release workflows.
- `production-api-smoke.yml`: production API smoke-check workflow.
- Other maintenance workflows may exist; the repository tree is the authoritative list.

### 13.3 Direct APK workflow
`android-direct-apk.yml` is manually triggered. It:
1. Uses Node 22 and Java 21.
2. Installs dependencies with `npm ci`.
3. Runs `npm test` and `npm run build`.
4. Syncs Capacitor Android.
5. Decodes the existing upload keystore from GitHub Actions secrets.
6. Builds `assembleRelease`.
7. Verifies package ID, version code/name and signing certificate fingerprint.
8. Uploads the APK as a GitHub Actions artifact.

Required GitHub Actions secrets/variables named in the workflow:
- Secrets: `ANDROID_UPLOAD_KEYSTORE_BASE64`, `ANDROID_UPLOAD_STORE_PASSWORD`, `ANDROID_UPLOAD_KEY_ALIAS`, `ANDROID_UPLOAD_KEY_PASSWORD`, `CLOUDFLARE_API_TOKEN` (for deployment).
- Repository variable: `VITE_GOOGLE_CLIENT_ID`.
Never print, commit, or paste secret values into chat or source code.

### 13.4 Release preservation policy
- Never delete or overwrite an existing GitHub Release or tag.
- Never reuse a release tag.
- Increment Android `versionCode` for every new installable production update; update `versionName` intentionally.
- Preserve `applicationId=com.ammahomepickles.app`.
- Preserve the production signing key/certificate. A different key can prevent an update from installing over the existing app.
- Build new APKs as separate versioned artifacts and test install/update behavior before publishing.
- Keep source commits and release artifacts separately traceable.
- Do not bump dependencies/Capacitor major versions as an incidental documentation change.

## 14. Testing and Verification

### 14.1 Repository test commands
- `npm test`: Vitest.
- `npm run build`: Vite production build.
- `npm run lint`: ESLint.
- Backend legacy syntax checks appear in CI but do not validate the production Website API.

### 14.2 Local validation recorded on 2026-12-22
| Check | Observed result |
|---|---|
| `npm install` | Completed; 605 packages audited; 6 reported vulnerabilities (1 moderate, 5 high). |
| Node | `v25.6.1`; Vitest 5.1.2 warns that supported engine range is `^22.12.0 || ^24.0.0 || >=26.0.0`. Node 25 is outside that declared range. |
| `npm run build` | Passed; Vite 6.4.6; 2,124 modules transformed; 7.21 seconds. |
| Bundle warning | Main JS chunk 772.73 kB minified, above 500 kB advisory threshold. |
| `npx cap doctor` | Android reported “looking great”; installed CLI 8.3.1, core 8.7.1, Android 8.7.1; iOS not installed. |
| Git | Local `main` clean and matched `origin/main` at the time checked. |

Use Node 22 for parity with GitHub Actions. Do not run `npm audit fix --force` or upgrade Capacitor major versions without a reviewed compatibility change.

### 14.3 Required end-to-end regression cases
- Customer email/password login and logout.
- Google login on browser and Android.
- Signup OTP and resend/verify; password reset.
- Session restoration and expiry handling.
- Product catalogue, images, variants and active offers.
- Address ownership and CRUD.
- Server quote and final order total.
- COD order creation and pending collection state.
- Razorpay success, cancellation, failure and reconciliation after app restart.
- Customer order history and tracking ownership.
- Android push permission, FCM registration, channel delivery and deep links.
- Admin password + TOTP 2FA and server-side admin session verification.
- Admin product/image edit, order status, COD collection, invoice and manual Shiprocket actions.

## 15. Debugging Runbook

| Symptom | First checks |
|---|---|
| API calls fail | Check `VITE_API_URL` includes `/api`; verify API health, CORS origin, credentials and network logs. |
| Browser writes return 403 | Recover CSRF token; verify `X-CSRF-Token`, cookie credentials and allowed origin. |
| Android login works but next request is 401 | Check native secure-token plugin registration, token expiry, Android app storage and API mobile-token validation. |
| Google login fails | Check public client ID, authorized origins/package config and API-side Google client allow-list. |
| Admin dashboard denied | Complete Website Admin 2FA; verify same Website API session; check protected `/admin/stats`; do not set local role flags. |
| Price differs from cart | Compare quote and order response; server price is authoritative; inspect product variant and active offer window. |
| Razorpay callback is ambiguous | Do not create duplicate order; call reconciliation for the existing order and inspect signed webhook processing. |
| Push token not registered | Check Android permission, Firebase project match, Google Services plugin and `/push/android/register` response. |
| APK cannot update existing install | Verify application ID, versionCode increase and signing certificate fingerprint. Do not uninstall production app as a first troubleshooting step. |
| Cloudflare deploy fails | Inspect Actions run, Wrangler config, account ID/token scope and build output. |

## 16. Known Issues, Risks and Required Follow-up

1. **Security sanitizer status:** current Website `main.py` imports and uses `clean_doc`; `backend/app/response_sanitization.py` recursively filters private credential keys. This is source-code evidence that the earlier app-documentation blocker has been addressed in the current Website main branch. It is not a substitute for a complete endpoint-by-endpoint security review and deployed-response verification.
2. **Stale report:** `IMPLEMENTATION-REPORT.md` describes an earlier `release/live-app-integration` branch and says production main was unchanged. That report does not describe the current main release baseline and must be revised or clearly archived.
3. **Node engine mismatch:** local Node 25.6.1 is outside Vitest 5.1.2's declared supported engines. Standardize local development on Node 22 to match CI.
4. **Bundle size:** split large routes/vendor chunks where useful; keep this as a performance task, not a release blocker by itself.
5. **Dependency audit:** local npm audit reported six vulnerabilities. Review exact advisories with `npm audit`; update dependencies in a separate tested change, not with an unreviewed force fix.
6. **Production verification:** source and build checks do not prove live payment, OTP, shipment, FCM, admin or Cloudflare behavior. Run the regression plan against production/staging with test accounts and low-risk test transactions.
7. **Legacy code:** clearly mark `backend/` and `legacy/supabase/` as non-production integration references to prevent accidental deployment.

## 17. Source of Truth and Change Control

Priority order:
1. Current GitHub `main` source and workflow files for implemented behavior.
2. Current Website API source for shared API behavior and database rules.
3. This document for the app's current architecture and operational rules.
4. Older reports, archives and chat summaries as historical context only.

When changing the app:
- Update this document in the same pull request/commit as route, API, auth, native plugin, release or deployment changes.
- Record API method/path and request/response contract changes.
- Record environment variable names, purpose and whether public or secret; never record values.
- Record database ownership and migration/backfill steps.
- Record test results and the commit SHA.
- Keep release tags immutable and preserve old APK artifacts.

**End of app master engineering documentation.**


---

## 18. Security Audit Close-out Register — 2026-12-22

**Status: IN PROGRESS — NOT A SECURITY CERTIFICATION**

This register records only evidence checked during the 2026-12-22 repository review. It distinguishes source/CI evidence from device and production verification.

### 18.1 Verified repository evidence
- Reviewed current `main` baseline: `b28aa71cf0980d3ddebf0622fab433ec7745b9b1`.
- App v1.8 uses the shared API default `https://api.ammahomepickles.in/api`; do not redirect it to the legacy Render backend without a separately approved migration.
- Browser sessions use the Website API cookie/CSRF contract. Native Android requests use a bearer token obtained from the SecureToken Capacitor plugin.
- The native SecureToken plugin encrypts the stored access token using AES-GCM with an AndroidKeyStore-managed key. This is source review only; physical-device behavior still needs validation.
- The manifest sets `usesCleartextTraffic=false` and `allowBackup=false`; FileProvider is not exported and requires URI grants.
- The current FileProvider paths XML includes a broad external-storage root (`<external-path path=".">`). Confirm every provider callsite and narrow this to the minimum required directories before treating file sharing as hardened.
- The manifest requests coarse and fine location permissions. Confirm that a current user-facing feature requires them and remove unused permissions only after checking all native and plugin callsites.
- Main-branch CI evidence for `b28aa71cf0980d3ddebf0622fab433ec7745b9b1`: App CI, production API smoke checks, Supabase Edge Function security checks and Cloudflare Worker workflow all completed successfully (run IDs `51087710415`, `51087710559`, `51087710572`, `51087710712`).
- Android security PR #18 is not safe to merge as-is: it is 31 commits ahead and 27 behind current main and has diverged.

### 18.2 Required before audit closure
1. Review every Android native plugin, exported component, deep link, intent filter, FileProvider callsite and URI grant.
2. Confirm permission necessity and runtime consent behavior, especially location and notifications.
3. Test token creation, encrypted persistence, retrieval, corruption/key invalidation, logout clearing and expiry on supported Android versions/devices.
4. Test app update over the existing v1.8 installation using the production signing certificate; do not uninstall customer installations as a test.
5. Exercise signup OTP, login, Google login, password reset, session restoration/expiry, logout and admin TOTP against test accounts.
6. Verify checkout quote, COD pending state, Razorpay test payments/reconciliation, order ownership, invoice access, tracking privacy and push registration.
7. Verify legal PDF rendering, external links, deep links and notification navigation on physical devices.
8. Reconcile only the still-relevant security changes from PR #18 into a fresh branch based on current main; do not merge the diverged branch directly.
9. Re-run unit tests, production API smoke checks and Android build/signing verification after code changes.

### 18.3 Deployment and evidence boundaries
- No production deployment, release publication, signing-key access, provider-console change, payment transaction or customer-device inspection was performed as part of this register.
- CI and source review do not prove the app is secure on every supported device or that production integrations work end to end.
- Keep the existing v1.8 release immutable; use a new versionCode and preserve the production signing certificate for any future update.
- Never put signing keys, API secrets, customer records or payment data in this document.


---

## 19. Security Review Update — 2026-12-23

**Status: CODE AND CI VERIFIED — MERGE / PRODUCTION VALIDATION PENDING**

- Current security review PR: [#45](https://github.com/ammahomefoods02/AMMA-HOME-FOODS-APP/pull/45), based on the latest `main` at creation. Head: `a102341f76f986380c3ef6e1f1087eb303dbbf1a`.
- The PR retires the legacy direct `POST /auth/signup` route with HTTP 410, raises legacy signup/reset password minimums to eight characters, increments account `token_version` on password reset, checks token version on authenticated requests, adds auth `Cache-Control: no-store`, Permissions-Policy and conditional HSTS, and disables the obsolete X-XSS-Protection auditor.
- The Android signup and password-reset screens now enforce the eight-character minimum.
- Android backend security-contract workflow `51166413114` passed, including frontend dependency install/build, backend compilation and the security-contract unit tests.
- Existing App CI workflow `51166413100` passed: dependency audit step, lint, frontend tests, production frontend build and backend Python syntax checks.
- Existing legacy backend OTP/security tests workflow `51166413049` passed.
- Production API health and credentialed CORS smoke checks `51166413181` passed. Its post-deployment frontend verification step was skipped because this was a pull request, not a deployment.
- Current v1.8 source defaults to `https://api.ammahomepickles.in/api` and uses the shared Website email-OTP signup endpoints. The legacy direct-signup route belongs to the separate Render backend. Compatibility with older installed app versions or external integrations has not been proven.
- PR #43 and intermediate PR #44 are closed as superseded. PR #45 remains open and unmerged.
- Merging to `main` can trigger the Cloudflare Worker workflow that builds and deploys the production frontend. Do not treat a successful PR build as a production deployment or as physical-device verification.
- The broad `<external-path path=".">` FileProvider scope remains an open native hardening item. The manifest's coarse/fine location permissions also require callsite and feature justification.
- Keep the existing Render service available until older app versions and integrations are confirmed migrated. Verify OTP delivery, password reset, token invalidation, order/payment/shipping flows and physical-device behavior before declaring end-to-end completion.

**Evidence boundary:** CI and source review are not a production security certification. No live customer data, payment transaction, provider secret or hosting setting was changed.