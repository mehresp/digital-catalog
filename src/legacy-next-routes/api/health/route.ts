import { NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { logger } from '@/infrastructure/logging/logger';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        data: {
          status: 'ok',
          database: 'ok',
        },
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  } catch (error) {
    logger.error('Healthcheck database ping failed', {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      {
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'سرویس موقتاً در دسترس نیست.',
          details: [],
        },
      },
      {
        status: 503,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  }
}
