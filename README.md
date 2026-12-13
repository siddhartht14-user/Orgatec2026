# Orgatec 2026 – product selector

Tinder-style swipe selector for Haworth, BuzziSpace and Cappellini products.

- `/` the app (full screen, mobile first)
- `/preview` device preview (iPhone 16, 16 Pro Max, Galaxy S25 Ultra)
- `products.js` product names, brands, designers and images
- `api/notify.js` stores each submission that has an email id (Redis) and optionally emails a lead note
- `api/submissions.js` returns all stored submissions to the admin dot (needs the PIN)
- `js/admin.js` the dot at the bottom-right: PIN, list, Download Excel (uses `js/xlsx.mini.min.js`, SheetJS, Apache-2.0)

## Vercel setup

1. Storage tab: create an Upstash Redis database and connect it to this project (adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`).
2. Environment variables: `ADMIN_PIN` (PIN for the dot). Optional lead email: `RESEND_API_KEY`, `NOTIFY_TO`, `RESEND_FROM`.
3. Redeploy.
