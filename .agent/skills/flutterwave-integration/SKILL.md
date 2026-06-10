# Flutterwave Integration Skill

Load this skill for any task that touches Flutterwave: creating payment links, verifying transactions, handling webhooks, or debugging payment flows. Do not write Flutterwave code from memory. Flutterwave's API changes, and this skill is the source of truth for how SellSnap uses it.

## What Flutterwave Does for SellSnap

Flutterwave is our payment gateway. It does three things for us:

1. **Hosts the checkout page.** When a buyer clicks "Pay Now," we hand them off to Flutterwave's hosted checkout. We never collect card details in our own UI. This keeps us out of PCI compliance scope.
2. **Processes the payment.** Flutterwave charges the card, handles 3D Secure, handles bank transfers, and settles the money.
3. **Notifies us via webhook.** When a payment succeeds or fails, Flutterwave sends a webhook to our server. The webhook is how we know the truth.

## The Payment Flow End to End

```
Buyer clicks "Pay Now"
        |
        v
POST /api/orders (creates pending Order, amount in kobo)
        |
        v
Server calls Flutterwave "create payment link" endpoint
        |
        v
Server returns hosted checkout URL to the browser
        |
        v
Browser redirects to Flutterwave
        |
        v
Buyer pays on Flutterwave's page
        |
        v
Flutterwave redirects buyer to /p/[slug]/success (untrusted, display only)
        |
        v
Flutterwave sends webhook to /api/webhooks/flutterwave (TRUSTED)
        |
        v
Webhook handler verifies signature, verifies transaction via API, marks Order paid
        |
        v
Seller notified via dashboard + email
```

The key insight: the browser redirect and the webhook are two different things. The browser redirect is just a UX signal to tell the buyer "we are checking your payment." The webhook is what actually updates the database.

## Environment Variables

Three keys are required. Never expose secret keys client-side.

| Variable | Scope | Purpose |
|----------|-------|---------|
| `FLW_SECRET_KEY` | Server-only | Calling the Flutterwave API (payment creation, verification) |
| `FLW_PUBLIC_KEY` | Safe client | Displaying in Flutterwave widget configs if needed |
| `FLW_SECRET_HASH` | Server-only | Verifying incoming webhook signatures |

Get the keys from the Flutterwave dashboard. In development, use test keys. In production, use live keys. Set `FLW_SECRET_HASH` yourself in the Flutterwave dashboard under Webhooks. Choose a long random string and paste it into both the dashboard and your `.env.local`.

## The Flutterwave API Wrapper

All Flutterwave API calls go through `lib/flutterwave.ts`. Never call the Flutterwave API directly from route handlers or components. The wrapper handles:
- Base URL and headers
- Auth token injection
- Error parsing
- Types for requests and responses

See `resources/flutterwave.ts` in this skill folder for the wrapper implementation. Copy it into `lib/flutterwave.ts` and adapt to the current schema.

## Creating a Payment Link

When a buyer hits "Pay Now," we create a pending order and request a payment link from Flutterwave. The Flutterwave endpoint is `https://api.flutterwave.com/v3/payments`. We POST a JSON body:

```json
{
  "tx_ref": "sellsnap_order_<ORDER_ID>_<RANDOM>",
  "amount": 5000,
  "currency": "NGN",
  "redirect_url": "https://sellsnap.app/p/<slug>/success?tx_ref=<tx_ref>",
  "customer": {
    "email": "buyer@example.com",
    "name": "Buyer Name"
  },
  "customizations": {
    "title": "<Seller business name>",
    "description": "<Product name>",
    "logo": "https://sellsnap.app/logo.png"
  },
  "meta": {
    "order_id": "<ORDER_ID>",
    "product_id": "<PRODUCT_ID>",
    "seller_id": "<SELLER_ID>"
  }
}
```

Add the `XA idempotency-Key` header on the request to prevent duplicate payments on retries:

```
XA idempotency-Key: <ORDER_ID>
```

Notes:
- `tx_ref` must be unique per payment attempt. Include the order ID and a random suffix. Save it to the `Order` record before making the request.
- `amount` is in the major unit (naira), not kobo, for this specific Flutterwave endpoint. Convert from your internal kobo representation: `amount: order.amount / 100`. This is the one place we go major-unit; everywhere else we stay in kobo. Double-check the conversion.
- `currency` is always `NGN` at launch.
- `meta` fields come back in the webhook, which makes reconciliation easier. Keep values as strings; avoid nested objects.
- `redirect_url` includes the `tx_ref` so the success page can show "verifying..." while waiting for the webhook.

The response looks like:

```json
{
  "status": "success",
  "message": "Hosted Link",
  "data": { "link": "https://checkout.flutterwave.com/v3/hosted/pay/..." }
}
```

Return `data.link` to the browser. Redirect the buyer there.

## Verifying a Transaction

After receiving a webhook, call the Flutterwave verify endpoint to confirm the payload is real. Do not trust the webhook body alone, even after signature verification.

```
GET https://api.flutterwave.com/v3/transactions/{transaction_id}/verify
Authorization: Bearer ${FLW_SECRET_KEY}
```

The response includes the transaction's real status, amount, currency, and `tx_ref`. Compare them to what you have stored. Only mark the order paid if:

1. `data.status === 'successful'`
2. `data.currency === 'NGN'`
3. `data.amount === order.amount / 100` (Flutterwave reports amount in major unit here)
4. `data.tx_ref === order.transactionReference`

If any check fails, log a warning and do not mark the order paid. Respond 200 to the webhook anyway so Flutterwave does not keep retrying a known bad payload.

## Webhook Handling

The webhook handler lives at `app/api/webhooks/flutterwave/route.ts`. See `resources/webhook-handler.ts` in this skill folder for a reference implementation. Copy it into the project and adapt to the current Prisma schema; do not reinvent it.

The handler must:
1. Verify the `verif-hash` header equals `FLW_SECRET_HASH`. Reject with 401 if not.
2. Parse the payload.
3. Call the verify endpoint with the transaction ID from the payload.
4. Confirm status, currency, amount, and `tx_ref` against the stored order.
5. Update the order status inside a single transaction that also creates a `Payment` record with the `gatewayReference` (Flutterwave's transaction ID).
6. Let the unique constraint on `Payment.gatewayReference` catch duplicates. Catch the Prisma `P2002` error and respond 200 without reprocessing.
7. Respond 200 quickly. Heavy work like sending emails goes in a background job, not in the webhook response path.

### Webhook Signature Verification

Flutterwave sends the `verif-hash` header. Always verify it:

```typescript
import crypto from 'crypto';

function verifyWebhookSignature(
  payload: string,
  signature: string | null
): boolean {
  if (!signature) return false;
  const expected = crypto
    .createHmac('sha256', process.env.FLW_SECRET_HASH!)
    .update(payload)
    .digest('hex');
  return `Bearer ${expected}` === signature;
}
```

## Testing

Flutterwave's test mode supports test cards documented at their developer docs. The two you need most often:
- Successful charge: `4187427415564246` (test PIN `3310`, OTP `12345`)
- Failed charge: `5258584131808179`

Always verify end-to-end with the test keys before shipping any payment-related change. Do not rely on unit tests alone; the bug is almost always in the integration.

### Testing the Webhook Locally

Use [ngrok](https://ngrok.com) or [Hookdeck](https://hookdeck.com) to expose your local server for webhook testing. Flutterwave cannot send to `localhost`.

## Common Mistakes

- Storing amounts as floats. Stay in integer kobo in the database, convert to naira only when calling Flutterwave.
- Trusting the browser redirect. The redirect is not proof of payment.
- Skipping the verify API call. The webhook signature proves the request came from someone who knows the secret hash; calling verify proves the transaction actually exists and succeeded.
- Forgetting idempotency. Flutterwave can retry webhooks. Duplicates must be no-ops.
- Logging the secret key, webhook body with card details, or `tx_ref` in error logs. Strip before logging.
- Skipping the `verif-hash` check. Always verify the signature first.
- Not wrapping order update + payment insert in a single transaction. If one fails, both should fail.
- Using Paystack patterns. SellSnap is on Flutterwave; ignore anything in old PRDs or references that say Paystack.
- Using `FLUTTERWAVE_*` instead of `FLW_*` for environment variables.

## Resources in This Skill

- `resources/webhook-handler.ts` — reference implementation of the webhook route handler. Copy and adapt.
- `resources/flutterwave.ts` — API wrapper for the Flutterwave client. Copy to `lib/flutterwave.ts` and adapt.