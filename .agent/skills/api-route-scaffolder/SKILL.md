# API Route Scaffolder Skill

Load this skill when creating or modifying a Next.js route handler (`app/api/**/route.ts`) or a server action. It tells you the exact shape every route should have in SellSnap, so routes behave consistently whether they handle a login, an order creation, or a webhook.

## Before You Start

Read `.agent/rules/architecture.md` and `.agent/rules/security.md`. This skill assumes you know the difference between a server action and a route handler, and it assumes you will validate input and handle errors the way those rules describe.

Ask: should this be a server action or a route handler?
- **Server action** if the caller is our own dashboard UI and the action is a form submit or a UI-triggered mutation.
- **Route handler** if the caller is a public client (the product page), a third party (Flutterwave webhook), or another service.

Server actions are the default for internal writes. Route handlers are for external boundaries.

## Required Utilities

Before creating routes, ensure these utilities exist. If they don't, create them first:

### Logger (`lib/logger.ts`)

```typescript
type LogLevel = 'info' | 'warn' | 'error';

interface LogContext {
  [key: string]: unknown;
}

const LOG_LEVELS: Record<LogLevel, number> = {
  info: 0,
  warn: 1,
  error: 2,
};

function formatMessage(level: LogLevel, message: string, context?: LogContext): string {
  const timestamp = new Date().toISOString();
  const requestId = Math.random().toString(36).substring(2, 15);
  const base = { timestamp, level, message, requestId };
  return JSON.stringify(context ? { ...base, ...context } : base);
}

export const logger = {
  info(message: string, context?: LogContext) {
    console.log(formatMessage('info', message, context));
  },
  warn(message: string, context?: LogContext) {
    console.warn(formatMessage('warn', message, context));
  },
  error(message: string, context?: LogContext) {
    console.error(formatMessage('error', message, context));
  },
};
```

### Rate Limiter (`lib/rate-limit.ts`)

```typescript
interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

const inMemoryStore = new Map<string, { count: number; resetTime: number }>();

export function rateLimit(key: string, config: RateLimitConfig): boolean {
  const now = Date.now();
  const record = inMemoryStore.get(key);

  if (!record || now > record.resetTime) {
    inMemoryStore.set(key, { count: 1, resetTime: now + config.windowMs });
    return true;
  }

  if (record.count >= config.maxRequests) {
    return false;
  }

  record.count++;
  return true;
}
```

Use it for public endpoints:

```typescript
import { rateLimit } from '@/lib/rate-limit';

const loginRateLimit = { windowMs: 60 * 1000, maxRequests: 5 };

export async function POST(req: NextRequest) {
  if (!rateLimit(req.ip ?? 'unknown', loginRateLimit)) {
    return NextResponse.json(
      { ok: false, error: { code: 'rate_limited', message: 'Too many attempts. Try again later.' } },
      { status: 429 }
    );
  }
  // ...
}
```

## Route Handler Templates

### POST Handler (Create)

```ts
// app/api/<resource>/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { logger } from '@/lib/logger';
import { getSession } from '@/lib/auth';

const inputSchema = z.object({
  // Describe every field you expect from the client.
});

type Success<T> = { ok: true; data: T };
type Failure = { ok: false; error: { code: string; message: string } };

export async function POST(req: NextRequest) {
  try {
    // 1. Parse and validate.
    const body = await req.json().catch(() => null);
    const parsed = inputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json<Failure>(
        { ok: false, error: { code: 'invalid_input', message: 'Check your input and try again.' } },
        { status: 400 }
      );
    }

    // 2. Authenticate if the route requires it.
    const session = await getSession();
    if (!session) {
      return NextResponse.json<Failure>(
        { ok: false, error: { code: 'unauthorized', message: 'Please sign in.' } },
        { status: 401 }
      );
    }

    // 3. Authorize: does this user own the resource they are trying to touch?
    //    Do the check explicitly, right here. Do not rely on the URL shape.

    // 4. Do the work.
    const result = await /* ... */;

    // 5. Return a structured success response.
    return NextResponse.json<Success<typeof result>>({ ok: true, data: result });
  } catch (error) {
    logger.error('api.<resource>.create.failed', { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json<Failure>(
      { ok: false, error: { code: 'server_error', message: 'Something went wrong. Please try again.' } },
      { status: 500 }
    );
  }
}
```

### GET Handler (Read)

```ts
// app/api/<resource>/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { logger } from '@/lib/logger';
import { getSession } from '@/lib/auth';

const querySchema = z.object({
  // Query parameters
  limit: z.coerce.number().min(1).max(100).default(20),
  cursor: z.string().optional(),
});

type Success<T> = { ok: true; data: T };
type Failure = { ok: false; error: { code: string; message: string } };

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = querySchema.safeParse(Object.fromEntries(searchParams));

    if (!query.success) {
      return NextResponse.json<Failure>(
        { ok: false, error: { code: 'invalid_query', message: 'Invalid query parameters.' } },
        { status: 400 }
      );
    }

    // Authenticate if required
    const session = await getSession();
    // ... authorization check if needed

    const { limit, cursor } = query.data;
    const items = await db.something.findMany({
      take: limit + 1,
      cursor: cursor ? { id: cursor } : undefined,
      // ... where clauses
    });

    let nextCursor: string | undefined;
    if (items.length > limit) {
      const nextItem = items.pop();
      nextCursor = nextItem!.id;
    }

    return NextResponse.json<Success<{ items: typeof items; nextCursor }>>({
      ok: true,
      data: { items, nextCursor },
    });
  } catch (error) {
    logger.error('api.<resource>.list.failed', { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json<Failure>(
      { ok: false, error: { code: 'server_error', message: 'Something went wrong.' } },
      { status: 500 }
    );
  }
}
```

### Dynamic Route Handler (with params)

```ts
// app/api/<resource>/[id]/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { logger } from '@/lib/logger';
import { getSession } from '@/lib/auth';

const paramsSchema = z.object({
  id: z.string().cuid(),
});

type Success<T> = { ok: true; data: T };
type Failure = { ok: false; error: { code: string; message: string } };

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const parsedParams = paramsSchema.safeParse(await params);
    if (!parsedParams.success) {
      return NextResponse.json<Failure>(
        { ok: false, error: { code: 'invalid_params', message: 'Invalid resource ID.' } },
        { status: 400 }
      );
    }

    const { id } = parsedParams.data;
    const session = await getSession();

    const resource = await db.something.findUnique({ where: { id } });

    if (!resource) {
      return NextResponse.json<Failure>(
        { ok: false, error: { code: 'not_found', message: 'Resource not found.' } },
        { status: 404 }
      );
    }

    // Authorization: does session.userId own this resource?
    if (session && resource.userId !== session.userId) {
      return NextResponse.json<Failure>(
        { ok: false, error: { code: 'forbidden', message: 'You do not have permission.' } },
        { status: 403 }
      );
    }

    return NextResponse.json<Success<typeof resource>>({ ok: true, data: resource });
  } catch (error) {
    logger.error('api.<resource>.get.failed', { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json<Failure>(
      { ok: false, error: { code: 'server_error', message: 'Something went wrong.' } },
      { status: 500 }
    );
  }
}
```

## Server Action Template

```ts
// app/(dashboard)/<area>/actions.ts

'use server';

import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { logger } from '@/lib/logger';
import { getSession } from '@/lib/auth';

const inputSchema = z.object({
  // ...
});

type ActionResult =
  | { ok: true; data?: unknown }
  | { ok: false; error: { code: string; message: string } };

export async function createSomething(formData: FormData): Promise<ActionResult> {
  try {
    const session = await getSession();
    if (!session) {
      return { ok: false, error: { code: 'unauthorized', message: 'Please sign in.' } };
    }

    const parsed = inputSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      return { ok: false, error: { code: 'invalid_input', message: 'Please check your entries.' } };
    }

    const created = await db.something.create({
      data: { ...parsed.data, userId: session.userId },
    });

    revalidateTag('somethings');
    return { ok: true, data: created };
  } catch (error) {
    logger.error('action.create_something.failed', { error: error instanceof Error ? error.message : String(error) });
    return { ok: false, error: { code: 'server_error', message: 'Something went wrong.' } };
  }
}
```

Server actions that redirect on success do so at the end with `redirect(...)`. Actions that return data let the caller handle the response.

## The Rules

**Always validate with zod.** The request body, query params, and path params all come from outside and cannot be trusted. Even if TypeScript thinks it knows the shape, zod is what actually enforces it at runtime.

**Always authenticate before authorizing.** Check the session exists, then check the session has permission to do the thing. Authorization is always per-resource. "Can this user edit this product?" means checking `product.userId === session.userId`, not just "is this user signed in?"

**Always return a consistent envelope.** Success is `{ ok: true, data }`. Failure is `{ ok: false, error: { code, message } }`. The client parses the same shape everywhere, which keeps error handling simple.

**Never return raw error messages.** Log the real error on the server, return a sanitized message to the client. A Prisma error message might reveal the database schema or the structure of your query. A stack trace is even worse.

**Use proper HTTP status codes.**
- `200` for success.
- `201` for resource creation if you want to be precise.
- `400` for validation errors (client sent garbage).
- `401` for unauthenticated (no session).
- `403` for unauthorized (session exists but lacks permission).
- `404` for resource not found.
- `409` for conflicts (duplicate slug, duplicate order).
- `429` for rate limit hits.
- `500` for server errors.

**Rate limit public endpoints.** Anything reachable without a session must have a rate limit. Use the `rateLimit` function from `lib/rate-limit.ts`. Lean on it for login, signup, password reset, and order creation on the public product page.

**Log structured data, not strings.** `logger.info('order.created', { orderId, productId })` beats `logger.info('Created order 123 for product 456')`. Structured logs can be queried; strings can only be grep'd.

**Handle CORS appropriately.**
- Routes under `app/api/` that are called by browser clients need CORS headers.
- Dashboard-only API routes (called by our own server actions) do not need CORS.
- The webhook route does not need CORS — it's not called from a browser.
- Add CORS headers in the response:

```ts
return NextResponse.json(data, {
  headers: {
    'Access-Control-Allow-Origin': process.env.NEXT_PUBLIC_APP_URL ?? '',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  },
});
```

**Always handle OPTIONS** for routes that need CORS:

```ts
export async function OPTIONS() {
  return new NextResponse(null, {
    headers: {
      'Access-Control-Allow-Origin': process.env.NEXT_PUBLIC_APP_URL ?? '',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
```

## Dynamic Segments

When a route uses dynamic segments like `[id]` or `[slug]`, always validate `params` with zod before using them:

```ts
const paramsSchema = z.object({
  slug: z.string().min(1).max(100),
});

// In the handler:
const parsed = paramsSchema.safeParse(await params);
if (!parsed.success) {
  return NextResponse.json({ ok: false, error: { code: 'invalid_params', message: 'Invalid parameters.' } }, { status: 400 });
}
```

Never use params directly without validation. They come from the URL and are untrusted.

## Idempotency

Any route that creates something paid for must be idempotent. See `.agent/skills/flutterwave-integration/SKILL.md` for the pattern using unique constraints. Do not try to implement idempotency with application-level locking; the database is the source of truth.

## Common Mistakes

- Skipping zod validation and trusting TypeScript. TypeScript does not run at runtime.
- Authenticating but forgetting to authorize. Any signed-in user could edit anyone else's product if you skip the ownership check.
- Using a `GET` for a mutation. Stick to REST conventions: `POST` creates, `PATCH` updates, `DELETE` deletes, `GET` reads.
- Returning raw Prisma errors or exception messages.
- Forgetting to `revalidateTag` or `revalidatePath` after a server action mutates data. The cache will serve stale data until you do.
- Putting business logic inline in the route handler. If it is more than a few lines, move it to `lib/`.
- Not validating dynamic params (`params`) before using them.
- Forgetting the `OPTIONS` handler for CORS routes.
- Using Tailwind classes in any template code. This project uses CSS Modules, not Tailwind. Follow the component-builder skill for styling.