import type { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '@/infrastructure/database/prisma/client';
import {
  PrismaAuthThrottleRepository,
  PrismaSessionRepository,
  PrismaUserRepository,
} from './prisma-auth.repository';
import { PrismaBusinessRepository } from './prisma-business.repository';
import { PrismaMediaRepository } from './prisma-media.repository';
import { PrismaProductRepository } from './prisma-product.repository';

export {
  PrismaAuthThrottleRepository,
  PrismaBusinessRepository,
  PrismaMediaRepository,
  PrismaProductRepository,
  PrismaSessionRepository,
  PrismaUserRepository,
};

export function createRepositories(client: PrismaClient = defaultPrisma) {
  return {
    businesses: new PrismaBusinessRepository(client),
    users: new PrismaUserRepository(client),
    sessions: new PrismaSessionRepository(client),
    authThrottles: new PrismaAuthThrottleRepository(client),
    media: new PrismaMediaRepository(client),
    products: new PrismaProductRepository(client),
  };
}
