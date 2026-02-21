# AI Landing Generator

Next.js app for generating landing page copy with:
- multilingual output (EN/UK/RU),
- live preview and export,
- Stripe-based credit billing.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Required env vars

Add to `.env.local`:

```bash
OPENAI_API_KEY=...
STRIPE_SECRET_KEY=...
STRIPE_WEBHOOK_SECRET=...
STRIPE_PRICE_STARTER_MONTHLY=price_...
STRIPE_PRICE_GROWTH_MONTHLY=price_...
STRIPE_PRICE_SCALE_MONTHLY=price_...
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Stripe setup

1. Create products is optional because checkout uses dynamic `price_data`.
2. Configure webhook endpoint:
   - URL: `http://localhost:3000/api/billing/webhook`
   - Events:
     - `checkout.session.completed`
     - `checkout.session.async_payment_succeeded`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
3. Forward Stripe events in local dev:

```bash
stripe listen --forward-to localhost:3000/api/billing/webhook
```

4. Use test cards from Stripe docs, for example: `4242 4242 4242 4242`.

## Billing flow

1. Client calls `GET /api/billing/wallet` and receives wallet cookie + balance.
2. User buys a pack via `POST /api/billing/checkout`.
3. Stripe redirects to Checkout.
4. Stripe webhook credits wallet after successful payment.
5. `POST /api/generate` deducts credits per selected model.
