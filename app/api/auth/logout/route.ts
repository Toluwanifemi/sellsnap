import { NextResponse } from 'next/server';

import { destroySession } from '@/lib/auth';
import { logger } from '@/lib/logger';
import type { ApiSuccess, ApiFailure } from '@/types';

export async function POST() {
  try {
    await destroySession();
    return NextResponse.json<ApiSuccess<null>>({ ok: true, data: null });
  } catch (error) {
    logger.error('api.auth.logout.failed', { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json<ApiFailure>(
      { ok: false, error: { code: 'server_error', message: 'Something went wrong.' } },
      { status: 500 }
    );
  }
}
