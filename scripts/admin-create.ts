import { PrismaClient } from '@prisma/client';
import { PrismaUserRepository } from '@/infrastructure/database/repositories/prisma-auth.repository';
import { PrismaBusinessRepository } from '@/infrastructure/database/repositories/prisma-business.repository';
import { logger } from '@/infrastructure/logging/logger';
import { hashPassword } from '@/shared/security/password';
import { readSecretValue, resolveUsername } from './lib/cli-helpers';

async function main() {
  const prisma = new PrismaClient();
  try {
    const username = resolveUsername(process.argv.slice(2), 'ADMIN_USERNAME');
    const plainPassword = await readSecretValue('ADMIN_PASSWORD', 'Enter administrator password');

    const businessRepo = new PrismaBusinessRepository(prisma);
    const userRepo = new PrismaUserRepository(prisma);

    const business = await businessRepo.findActivePrimary();
    if (!business) {
      throw new Error('No active business found. Run `npm run db:seed` first.');
    }

    const existing = await userRepo.findByUsername(username);
    if (existing) {
      throw new Error(`Administrator user "${username}" already exists.`);
    }

    const passwordHash = await hashPassword(plainPassword);
    const created = await userRepo.create({
      businessId: business.id,
      username,
      passwordHash,
    });

    logger.info('Administrator user created successfully', {
      userId: created.id,
      username: created.username,
      businessId: created.businessId,
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  logger.error('admin:create failed', { error: message });
  process.exitCode = 1;
});
