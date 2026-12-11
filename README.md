# Orgatec 2026 – product selector

Tinder-style swipe selector for Haworth, BuzziSpace and Cappellini products.

- `/` the app (full screen, mobile first)
- `/preview` device preview (iPhone 16, 16 Pro Max, Galaxy S25 Ultra)
- `products.js` product names, brands, designers and images
- `api/notify.js` per completed selection: team email, visitor email with PDF, and a row in a CSV in a private GitHub repo

## Vercel environment variables

| Name | Required | Notes |
|---|---|---|
| `RESEND_API_KEY` | yes | Resend API key (never commit it) |
| `NOTIFY_TO` | yes | Team inbox that gets one email per visitor |
| `RESEND_FROM` | for visitor email | Sender on a domain verified in Resend, e.g. `Haworth India <finder@yourdomain>` |
| `REPLY_TO` | no | Where visitor replies go |
| `GITHUB_TOKEN` | for the sheet | Fine-grained token, Contents: read and write, on the data repo only |
| `DATA_REPO` | for the sheet | `owner/repo` of a PRIVATE repo (not this one) |
| `DATA_PATH` | no | Default `data/visitors.csv` |
