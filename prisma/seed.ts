import { PrismaClient } from '@prisma/client';
import { PrismaBusinessRepository } from '@/infrastructure/database/repositories/prisma-business.repository';
import { PrismaUserRepository } from '@/infrastructure/database/repositories/prisma-auth.repository';
import { logger } from '@/infrastructure/logging/logger';
import { validateSlug } from '@/modules/business-settings';
import { hashPassword } from '@/shared/security/password';

const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,64}$/;

function requireSeedEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required seed environment variable: ${name}`);
  }
  return value;
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const businessName = requireSeedEnv('INITIAL_BUSINESS_NAME');
    const businessSlug = validateSlug(requireSeedEnv('INITIAL_BUSINESS_SLUG'));
    const adminUsername = requireSeedEnv('INITIAL_ADMIN_USERNAME');
    const adminPassword = requireSeedEnv('INITIAL_ADMIN_PASSWORD');

    if (!USERNAME_REGEX.test(adminUsername)) {
      throw new Error(
        'INITIAL_ADMIN_USERNAME must be 3-64 characters using ASCII letters, digits, "_", ".", or "-".',
      );
    }

    const businessRepo = new PrismaBusinessRepository(prisma);
    const userRepo = new PrismaUserRepository(prisma);

    let business = await businessRepo.findBySlug(businessSlug);
    if (!business) {
      business = await businessRepo.createWithSettings({
        name: businessName,
        slug: businessSlug,
        themeId: 'corporate',
      });
      logger.info('Seeded initial business and default settings', {
        businessId: business.id,
        slug: business.slug,
      });
    } else {
      if (!business.settings) {
        await businessRepo.updateTheme(business.id, 'corporate');
        logger.info('Added missing default settings for existing business', {
          businessId: business.id,
          slug: business.slug,
        });
      } else {
        logger.info('Initial business already exists; skipping creation', {
          businessId: business.id,
          slug: business.slug,
        });
      }
    }

    const existingAdmin = await userRepo.findByUsername(adminUsername);
    if (!existingAdmin) {
      const passwordHash = await hashPassword(adminPassword);
      const createdUser = await userRepo.create({
        businessId: business.id,
        username: adminUsername,
        passwordHash,
      });
      logger.info('Seeded initial administrator user', {
        userId: createdUser.id,
        username: createdUser.username,
        businessId: createdUser.businessId,
      });
    } else {
      logger.info('Initial administrator user already exists; preserving existing credentials', {
        userId: existingAdmin.id,
        username: existingAdmin.username,
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  logger.error('Database seed failed', { error: message });
  process.exitCode = 1;
});
