import { PrismaClient } from '@prisma/client';
import { PrismaUserRepository } from '@/infrastructure/database/repositories/prisma-auth.repository';
import { logger } from '@/infrastructure/logging/logger';
import { hashPassword } from '@/shared/security/password';
import { readSecretValue, resolveUsername } from './lib/cli-helpers';

async function main() {
  const prisma = new PrismaClient();
  try {
    const username = resolveUsername(process.argv.slice(2), 'ADMIN_USERNAME');
    const newPassword = await readSecretValue(
      'ADMIN_NEW_PASSWORD',
      'Enter new administrator password',
    );

    const userRepo = new PrismaUserRepository(prisma);
    const user = await userRepo.findByUsername(username);
    if (!user) {
      throw new Error(`Administrator user "${username}" was not found.`);
    }

    const passwordHash = await hashPassword(newPassword);
    const { revokedCount } = await userRepo.updatePasswordAndRevokeSessions(user.id, passwordHash);

    logger.info('Administrator password reset and active sessions revoked', {
      userId: user.id,
      username: user.username,
      revokedSessions: revokedCount,
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  logger.error('admin:reset-password failed', { error: message });
  process.exitCode = 1;
});
