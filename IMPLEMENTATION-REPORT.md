# Amma Home Foods App — Integration Branch Status

This report describes the current work on `release/live-app-integration`. It is not a production deployment certificate.

## Current architecture

The app frontend is being integrated with the existing Website API at:

`https://api.ammahomepickles.in/api`

The Website API remains the single source of truth for accounts, products, saved addresses, orders, payments, Website Admin authentication and operational integrations.

The earlier standalone FastAPI implementation under `backend/` remains in the repository for reference. It is not the active API target for this integration branch.

## Changes made on this branch

- Shared API client now normalizes the API base to `/api`.
- API requests use credentialed HttpOnly-cookie sessions and CSRF handling.
- App login and Google login use Website API authentication.
- Admin sign-in is delegated to the existing Website Admin login and 2FA process.
- App verifies admin access through the protected Website Admin statistics endpoint.
- Signup OTP and password recovery use Website API routes.
- Product catalogue and variants load from the Website API.
- Saved-address operations use the shared account session.
- Checkout creates orders through the Website API.
- Razorpay uses the server-returned amount and Website API payment-verification route.
- Customer tracking reads only the signed-in customer's own orders.
- Admin dashboard no longer requests raw session or OTP collections.
- Admin order details no longer call the legacy endpoint that returned a raw customer account document.
- Product removal uses the Website API's supported inactive-status operation rather than an unsupported hard-delete request.
- Profile supports updating the account mobile number through the Website API.
- CI workflow added for frontend lint, tests, production build and Python syntax checks.

## Confirmed integration dependencies

- Website API origin allow-list includes `https://app.ammahomepickles.in`.
- Website API has a CSRF recovery endpoint at `/api/auth/csrf/recover`.
- Website API has protected customer order and admin endpoints used by this app.
- Website API returns server-calculated order amounts for Razorpay checkout.

## Release blockers

1. **Website API response sanitization:** the Website API's `clean_doc()` currently serializes MongoDB documents without filtering sensitive fields. Password hashes, administrator 2FA secrets, recovery-code hashes and session/CSRF hashes must be excluded from all user-facing responses. The App UI avoids several risky endpoints, but the API itself still needs this fix.
2. **Website repository write permission:** the current GitHub integration can write to this App repository but receives HTTP 403 when attempting to create a branch in `AmmaHomePickles_Website`. The backend security patch therefore remains outstanding.
3. **Build/test verification:** the new CI workflow has been committed, but no workflow run is currently visible for this branch. A successful build and test run is still required.
4. **Live verification:** customer login, Google login, OTP, address ownership, COD, Razorpay test payment, shipment tracking and Website Admin 2FA must be tested against the deployed app/API before release.

## Deployment status

- Working branch: `release/live-app-integration`
- Production `main`: unchanged
- Live deployment: not performed
- Production release: blocked pending Website API security patch and successful tests
