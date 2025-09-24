# Financial Tracking

Simple Node/Express app to track expenses and income with optional automations:

- Stripe/Squarespace webhooks auto-log income
- Plaid integration (e.g., PNC) auto-logs expenses under $75

## Quick start

1) Install deps

```sh
npm install
```

2) Configure env vars in a `.env` file (values below are examples):

```
AI_ENABLED=false

# Stripe (for Squarespace if it uses Stripe)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Plaid (sandbox or production)
PLAID_CLIENT_ID=your_client_id
PLAID_SECRET=your_secret
PLAID_ENV=sandbox
```

3) Run

```sh
npm start
```

App: http://localhost:3000

## Webhooks

Expose your local server to the internet using a tunnel (Cloudflare Tunnel, ngrok, etc.). Point providers to:

- Stripe: POST https://<your-tunnel>/webhooks/stripe
- Squarespace: POST https://<your-tunnel>/webhooks/squarespace

Stripe requires the webhook signing secret in `STRIPE_WEBHOOK_SECRET`. In development, use the Stripe CLI to forward events if preferred.

## Plaid (PNC) integration

Endpoints:
- POST /api/plaid/create_link_token
- POST /api/plaid/exchange_public_token
- POST /api/plaid/sync

The UI has an Automations tab with Connect Bank and Sync buttons. For a full Plaid Link experience, add Plaid's Link SDK to the frontend and call `/api/plaid/exchange_public_token` with the returned `public_token`.

By default, the sync will auto-create expenses for debit transactions under $75 with basic category mapping.

### Mock mode (no credentials needed)

Set `PLAID_MOCK=true` in `.env` to try the flow without real Plaid keys. Connect Bank will “link” instantly and Sync will add a few mock small expenses.

## Squarespace webhook verification

Optionally set `SQUARESPACE_WEBHOOK_SECRET` in `.env`. The server will verify the `X-Signature` HMAC-SHA256 of the raw request body.

## Data files

- data/financial_data.json — expenses/income
- data/integration_metadata.json — processed IDs and Plaid tokens

## Notes

- Stripe route uses a raw body parser for signature verification. Keep it before any global JSON body parser.
- Squarespace webhook verification can be added using a shared secret header if configured.

## Square Payments integration

Webhooks and a mock sync are available to auto-log income from Square payments.

Env vars (in `.env`):

- `SQUARE_MOCK=true` to enable manual mock sync for local testing.
- `SQUARE_WEBHOOK_SIGNATURE_KEY` your Square webhook signature key.
- `SQUARE_WEBHOOK_NOTIFICATION_URL` the exact public webhook URL configured in Square (required for signature verification).

Endpoints:

- Webhook: `POST /webhooks/square` (imports completed payments; idempotent via `processedSquarePaymentIds`).
- Manual sync (mock): `POST /api/square/sync` (adds a mock payment when `SQUARE_MOCK=true`).

Frontend:

- Automations tab includes a "Sync Square Payments" button to trigger `/api/square/sync` and refresh totals/income.

Next: provide Square credentials to wire a real SDK client and import recent payments by date range.