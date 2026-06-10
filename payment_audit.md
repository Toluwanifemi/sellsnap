# SellSnap — Payment Workflow Security Audit

> Audited on: 2026-05-22  
> Scope: Full payment flow — order creation → Flutterwave → webhook → confirmation  
> Auditor: Antigravity

---

## Overall Rating: **7.2 / 10** — Good with Notable Gaps

The core of the payment flow — webhook signature verification, server-side transaction verification, and database-level idempotency — is correctly implemented. However, several real vulnerabilities exist that a motivated attacker or infrastructure issue could exploit. None are catastrophic but three of them are **high severity** in a production financial system.

---

## Scoring Rubric

| Category | Score | Max |
|---|---|---|
| Webhook Security | 7 | 10 |
| Payment Verification Logic | 9 | 10 |
| Order Creation & Idempotency | 6 | 10 |
| Rate Limiting & Abuse Prevention | 4 | 10 |
| Secret & Credential Handling | 8 | 10 |
| Error Handling & Info Leakage | 8 | 10 |
| Client-Side Security | 7 | 10 |
| Logging & Audit Trail | 8 | 10 |
| **Total** | **57** | **80** |
| **Normalized** | **7.1/10** | |

---

## Vulnerabilities — By Severity

### 🔴 HIGH — Webhook Signature Verified With Plain String Equality

**File:** [`app/api/webhooks/flutterwave/route.ts` L25–L28](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/webhooks/flutterwave/route.ts#L25-L28)

```ts
function verifySignature(signature: string | null): boolean {
  if (!signature || !process.env.FLW_SECRET_HASH) return false;
  return signature === process.env.FLW_SECRET_HASH;  // ❌ timing attack surface
}
```

**Problem:** Using `===` (non-constant-time string comparison) for HMAC/secret comparison is vulnerable to timing attacks. An attacker could potentially brute-force or leak the hash byte-by-byte by measuring response timing differences.

**Fix:** Replace with a constant-time comparison:
```ts
import { timingSafeEqual } from 'crypto';

function verifySignature(signature: string | null): boolean {
  if (!signature || !process.env.FLW_SECRET_HASH) return false;
  try {
    const sigBuf = Buffer.from(signature);
    const hashBuf = Buffer.from(process.env.FLW_SECRET_HASH);
    if (sigBuf.length !== hashBuf.length) return false;
    return timingSafeEqual(sigBuf, hashBuf);
  } catch {
    return false;
  }
}
```

---

### 🔴 HIGH — In-Memory Rate Limiter Resets on Every Serverless Cold Start

**File:** [`lib/rate-limit.ts`](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/lib/rate-limit.ts)

```ts
const inMemoryStore = new Map<string, { count: number; resetTime: number }>();
```

**Problem:** This `Map` is process-local. On Vercel (serverless), every new function invocation may start a fresh process, resetting all rate limit counters. An attacker can bypass the 10 req/min limit entirely by spacing requests slightly, or just waiting for a cold start. This means the `/api/orders` endpoint has **effectively no rate limiting in production**.

**Fix:** Replace with a Redis-backed rate limiter (e.g., `@upstash/ratelimit` with Upstash Redis, which Vercel supports natively) or use Vercel Edge middleware for IP-based rate limiting.

---

### 🔴 HIGH — Order Status Fallback Verification Has No Idempotency Guard (Race Condition)

**File:** [`app/api/orders/status/route.ts` L60–L83](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/orders/status/route.ts#L60-L83)

**Problem:** The fallback verification path executes a Flutterwave API call and then a DB transaction (`order.update` + `payment.create`) with no distributed lock. If two browser tabs call `/api/orders/status` simultaneously after the 2-minute grace period, both can pass the `currentStatus === 'pending'` check, both call `flw.verifyTransactionByTxRef`, and attempt to write simultaneously. The `P2002` error handling in the `catch` block partially mitigates this, but:

1. The `order.update` to `paid` runs **before** `payment.create`. Between those two writes, a concurrent request reads status as `paid` but `payment` record doesn't exist yet.
2. The Prisma P2002 catch only handles the `payment.create` unique constraint — but `order.update` could also conflict and produce unexpected state.

**Fix:** Use an atomic `updateMany` with a `WHERE status = 'pending'` condition to act as an optimistic lock:
```ts
const result = await tx.order.updateMany({
  where: { id: order.id, status: 'pending' }, // Only updates if still pending
  data: { status: 'paid' },
});
if (result.count === 0) return; // Already handled by another request
```

---

### 🟡 MEDIUM — `x-forwarded-for` Used Directly for Rate Limiting (IP Spoofing)

**File:** [`app/api/orders/route.ts` L20](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/orders/route.ts#L20)

```ts
if (!rateLimit(req.headers.get('x-forwarded-for') ?? 'unknown', orderRateLimit)) {
```

**Problem:** `x-forwarded-for` is a client-controlled header. An attacker can set it to any value (e.g., `x-forwarded-for: 1.2.3.4`) and bypass IP-based rate limiting entirely. On Vercel, the trusted header should be `x-real-ip` or the platform's own IP forwarding header.

**Fix:** Use `request.ip` from Next.js (which Vercel populates from the verified real IP), or configure trusted proxy handling. At minimum, only use the **first** IP in the chain and strip client-provided headers:
```ts
// Vercel provides this from their own infrastructure
const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
```

---

### 🟡 MEDIUM — Buyer Email Logged in PaymentLog (PII Storage Risk)

**File:** [`app/api/orders/route.ts` L62–L73](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/orders/route.ts#L62-L73)

```ts
metadata: JSON.stringify({
  productId: product.id,
  amount: product.price,
  buyerEmail: buyerEmail ?? null,  // ❌ PII in logs
}),
```

**Problem:** Buyer email addresses are stored unencrypted in `PaymentLog.metadata` as free-form JSON. This means any database read or log export exposes buyer PII. Under NDPR (Nigeria Data Protection Regulation), this could be a compliance problem. The `buyerEmail` is already stored on `Order.buyerEmail` — duplicating it in unstructured logs is unnecessary.

**Fix:** Remove `buyerEmail` from the `metadata` field in `PaymentLog` entries. Reference the `orderId` to look it up when needed.

---

### 🟡 MEDIUM — No CSRF Protection on `/api/orders` POST

**File:** [`app/api/orders/route.ts`](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/orders/route.ts)

**Problem:** The checkout endpoint accepts cross-origin POST requests with a JSON body. While this is a public endpoint (buyers don't authenticate), an attacker on a malicious site could trick a victim's browser into initiating a fake checkout for a real product, creating orphaned `pending` orders in the database and potentially polluting order data. CSRF is less critical here since no money changes hands without Flutterwave, but abandoned pending orders could build up.

**Fix:** Add an `Origin` header check to reject requests not coming from the allowed origin, or implement a CSRF token system for the checkout flow. At minimum, validate the `Referer` header against `NEXTAUTH_URL`.

---

### 🟡 MEDIUM — Slug Entropy Is Only 4 Digits (9000 Possible Values Per Base)

**File:** [`lib/slug.ts` L13–L15](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/lib/slug.ts#L13-L15)

```ts
function randomSuffix(): string {
  return Math.floor(1000 + Math.random() * 9000).toString(); // only 9,000 possibilities
}
```

**Problem:** With only 4-digit numeric suffixes, slugs are highly enumerable. A product slug for "iPhone" could be `iphone-1000` through `iphone-9999`. An attacker can enumerate all product URLs for a given seller by guessing the slug pattern. This enables price scraping, competitive intelligence gathering, and targeted spam.

**Fix:** Use at least 6 random bytes for the suffix:
```ts
import { randomBytes } from 'crypto';
function randomSuffix(): string {
  return randomBytes(4).toString('hex'); // 4 billion possibilities
}
```

---

### 🟢 LOW — `FLW_SECRET_HASH` Read Directly from `process.env` (Not Validated)

**File:** [`app/api/webhooks/flutterwave/route.ts` L26](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/webhooks/flutterwave/route.ts#L26)

```ts
if (!signature || !process.env.FLW_SECRET_HASH) return false;
```

**Problem:** The webhook handler reads `FLW_SECRET_HASH` directly from `process.env` instead of using the validated `getEnv()` function from `lib/env.ts`. While `env.ts` validates it on startup, inconsistency here means the validation contract is not enforced in this critical path.

**Fix:** Import `getEnv` and use it consistently across all files that need env vars:
```ts
import { getEnv } from '@/lib/env';
// ...
const env = getEnv();
return timingSafeEqual(Buffer.from(signature), Buffer.from(env.FLW_SECRET_HASH));
```

---

### 🟢 LOW — Success Page Trusts `flwStatus` Query Param From Flutterwave Redirect

**File:** [`app/p/[slug]/success/page.tsx` L18–L23](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/p/%5Bslug%5D/success/page.tsx#L18-L23)

```ts
const flwStatus = searchParams.get('status');
if (flwStatus === 'cancelled' || flwStatus === 'failed') return 'failed';
```

**Problem:** The `status` query parameter from the Flutterwave redirect URL is being used to set the initial UI state to `failed`. An attacker can craft a URL like `/p/slug/success?tx_ref=VALID_REF&status=failed` to confuse a buyer into thinking their payment failed even if it succeeded. This could be used in social engineering attacks. The display resolves correctly after the API call, but there's a flash of incorrect state.

**Fix:** Ignore the `status` query param from the redirect entirely. Always rely on the `/api/orders/status` call as the source of truth. The current code already polls the API — just remove the `flwStatus` shortcut for the `failed` initial state.

---

### 🟢 LOW — No Retry Limit on Fallback Verification (DoS on Flutterwave API)

**File:** [`app/api/orders/status/route.ts` L38–L42](file:///c:/Users/HP%20ELITEBOOK%20G6/Desktop/sellsnap/app/api/orders/status/route.ts#L38-L42)

**Problem:** The success page polls `/api/orders/status` every 3 seconds for up to 30 seconds. Each poll after the 2-minute grace period triggers a `flw.verifyTransactionByTxRef()` API call to Flutterwave. If many buyers land on the success page simultaneously (or a bad actor hammers the endpoint), this could exhaust Flutterwave's API rate limits.

**Fix:** Cache the verification result per `tx_ref` using a short-lived store (e.g., Redis or Next.js `unstable_cache`). Once verified, skip the Flutterwave API call entirely.

---

## What's Done Well ✅

| Strength | Location |
|---|---|
| Flutterwave transaction verified server-side via API (not just the webhook payload) | [`route.ts` L91](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/webhooks/flutterwave/route.ts#L91) |
| Amount verified to prevent under-payment | [`route.ts` L97](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/webhooks/flutterwave/route.ts#L97) |
| Currency locked to NGN | [`route.ts` L96](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/webhooks/flutterwave/route.ts#L96) |
| `tx_ref` validated against stored order | [`route.ts` L98](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/webhooks/flutterwave/route.ts#L98) |
| Duplicate payment guard (`order.status === 'paid'`) | [`route.ts` L79](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/webhooks/flutterwave/route.ts#L79) |
| DB-level atomic transaction for order+payment update | [`route.ts` L123](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/webhooks/flutterwave/route.ts#L123) |
| `transactionReference` is `@unique` in schema (DB-level guard) | [`schema.prisma` L59](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/prisma/schema.prisma#L59) |
| No raw error messages returned to client | [`orders/route.ts` L103–L108](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/orders/route.ts#L103-L108) |
| `FLW_SECRET_KEY` never used in client-side code | `lib/flutterwave.ts` |
| PaymentLog audit trail on all key events | All payment routes |
| Input validation with zod on order creation | [`orders/route.ts` L11–L14](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/api/orders/route.ts#L11-L14) |
| Idempotency key on Flutterwave payment creation | [`flutterwave.ts` L123](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/lib/flutterwave.ts#L123) |
| Success page never trusts the redirect URL as payment confirmation | [`success/page.tsx`](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/app/p/%5Bslug%5D/success/page.tsx) |
| Environment variables validated at startup | [`lib/env.ts`](file:///c:/Users/HP%20ELITEBOOK%20840%20G6/Desktop/sellsnap/lib/env.ts) |

---

## Prioritized Fix List

| Priority | Issue | Effort |
|---|---|---|
| 🔴 1 | Replace `===` with `timingSafeEqual` in webhook verifier | ~5 min |
| 🔴 2 | Add optimistic lock to fallback verification (race condition) | ~30 min |
| 🔴 3 | Replace in-memory rate limiter with Redis/Upstash | ~2 hrs |
| 🟡 4 | Use `x-real-ip` instead of `x-forwarded-for` for rate limit key | ~10 min |
| 🟡 5 | Remove buyer email from PaymentLog metadata | ~10 min |
| 🟡 6 | Increase slug entropy to 8+ hex chars | ~10 min |
| 🟡 7 | Add Origin/Referer check on `/api/orders` | ~30 min |
| 🟢 8 | Use `getEnv()` consistently in webhook route | ~5 min |
| 🟢 9 | Remove `flwStatus` redirect param as UI shortcut | ~10 min |
| 🟢 10 | Cache verified tx status to reduce Flutterwave API calls | ~1 hr |
