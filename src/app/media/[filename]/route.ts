import { NextResponse } from 'next/server';
import { getServices } from '@/infrastructure/config/container';
import { VALID_MEDIA_FILENAME_REGEX } from '@/modules/media';

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> },
) {
  const { filename } = await context.params;
  if (!VALID_MEDIA_FILENAME_REGEX.test(filename)) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: 'فایل موردنظر پیدا نشد.', details: [] } },
      { status: 404 },
    );
  }

  const { storage } = getServices();
  const data = await storage.read(filename);
  if (!data) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: 'فایل موردنظر پیدا نشد.', details: [] } },
      { status: 404 },
    );
  }

  return new NextResponse(new Uint8Array(data), {
    status: 200,
    headers: {
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
