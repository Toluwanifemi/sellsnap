import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { getSession } from '@/lib/auth';
import { logger } from '@/lib/logger';
import type { ApiSuccess, ApiFailure } from '@/types';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'unauthorized', message: 'Please sign in.' } },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_input', message: 'No file provided.' } },
        { status: 400 }
      );
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_input', message: 'Only image files are allowed.' } },
        { status: 400 }
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_input', message: 'File size must be under 5MB.' } },
        { status: 400 }
      );
    }

    const ext = file.name.split('.').pop() ?? 'jpg';
    const filename = `${session.userId}-${Date.now()}.${ext}`;
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    const buffer = Buffer.from(await file.arrayBuffer());

    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, filename), buffer);

    const appUrl = process.env.NEXTAUTH_URL ?? `http://${req.headers.get('host') ?? 'localhost:3000'}`;
    const url = `${appUrl}/uploads/${filename}`;

    return NextResponse.json<ApiSuccess<{ url: string }>>(
      { ok: true, data: { url } },
      { status: 200 }
    );
  } catch (error) {
    logger.error('api.upload.failed', { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json<ApiFailure>(
      { ok: false, error: { code: 'server_error', message: 'Upload failed.' } },
      { status: 500 }
    );
  }
}
