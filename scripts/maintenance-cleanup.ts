import fs from 'fs/promises';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { logger } from '@/infrastructure/logging/logger';
import { VALID_MEDIA_FILENAME_REGEX } from '@/modules/media';
import { getEnv } from '@/shared/config/env';

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const env = getEnv();
  const prisma = new PrismaClient();
  const baseMediaDir = path.resolve(env.MEDIA_STORAGE_PATH);

  try {
    const now = new Date();
    const throttleCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const orphanMediaCutoff = new Date(now.getTime() - 60 * 60 * 1000);

    const expiredSessionsCount = await prisma.session.count({
      where: { expiresAt: { lte: now } },
    });

    const staleThrottlesCount = await prisma.authThrottle.count({
      where: {
        updatedAt: { lt: throttleCutoff },
        OR: [{ blockedUntil: null }, { blockedUntil: { lte: now } }],
      },
    });

    const orphanMedia = await prisma.media.findMany({
      where: {
        createdAt: { lt: orphanMediaCutoff },
        products: { none: {} },
        logoFor: { none: {} },
      },
      select: { id: true, storageKey: true },
    });

    if (dryRun) {
      logger.info('Maintenance cleanup dry-run summary', {
        dryRun: true,
        expiredSessionsCount,
        staleThrottlesCount,
        orphanMediaCount: orphanMedia.length,
      });
      return;
    }

    const [deletedSessions, deletedThrottles] = await Promise.all([
      prisma.session.deleteMany({
        where: { expiresAt: { lte: now } },
      }),
      prisma.authThrottle.deleteMany({
        where: {
          updatedAt: { lt: throttleCutoff },
          OR: [{ blockedUntil: null }, { blockedUntil: { lte: now } }],
        },
      }),
    ]);

    let deletedOrphanMediaCount = 0;
    for (const media of orphanMedia) {
      const deleted = await prisma.$transaction(async (tx) => {
        const [productRefs, logoRefs] = await Promise.all([
          tx.product.count({ where: { imageId: media.id } }),
          tx.business.count({ where: { logoMediaId: media.id } }),
        ]);
        if (productRefs + logoRefs > 0) {
          return false;
        }
        await tx.media.delete({ where: { id: media.id } });
        return true;
      });

      if (deleted) {
        deletedOrphanMediaCount += 1;
        if (VALID_MEDIA_FILENAME_REGEX.test(media.storageKey)) {
          const fullPath = path.resolve(baseMediaDir, media.storageKey);
          const prefix = baseMediaDir.endsWith(path.sep)
            ? baseMediaDir
            : `${baseMediaDir}${path.sep}`;
          if (fullPath.startsWith(prefix)) {
            await fs.unlink(fullPath).catch((err: unknown) => {
              if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
                logger.warn('Failed to unlink orphan media file', {
                  storageKey: media.storageKey,
                  error: err instanceof Error ? err.message : String(err),
                });
              }
            });
          }
        }
      }
    }

    logger.info('Maintenance cleanup completed', {
      dryRun: false,
      deletedSessionsCount: deletedSessions.count,
      deletedThrottlesCount: deletedThrottles.count,
      deletedOrphanMediaCount,
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  logger.error('Maintenance cleanup failed', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exitCode = 1;
});
