import type { PrismaClient } from '@prisma/client';
import type {
  BusinessRecord,
  BusinessRepository,
  BusinessSettingsRecord,
  BusinessWithSettings,
  CreateBusinessWithSettingsInput,
  UpdateBusinessInput,
  UpdateBusinessSettingsInput,
} from '@/modules/business-settings';
import { NotFoundError } from '@/shared/errors/domain-error';

export class PrismaBusinessRepository implements BusinessRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<BusinessWithSettings | null> {
    return this.prisma.business.findUnique({
      where: { id },
      include: { settings: true },
    });
  }

  async findBySlug(slug: string): Promise<BusinessWithSettings | null> {
    return this.prisma.business.findUnique({
      where: { slug },
      include: { settings: true },
    });
  }

  async findActiveBySlug(slug: string): Promise<BusinessWithSettings | null> {
    return this.prisma.business.findFirst({
      where: { slug, isActive: true },
      include: { settings: true },
    });
  }

  async findActivePrimary(): Promise<BusinessWithSettings | null> {
    return this.prisma.business.findFirst({
      where: { isActive: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: { settings: true },
    });
  }

  async createWithSettings(input: CreateBusinessWithSettingsInput): Promise<BusinessWithSettings> {
    return this.prisma.business.create({
      data: {
        name: input.name,
        slug: input.slug,
        isActive: input.isActive ?? true,
        phone: input.phone ?? null,
        address: input.address ?? null,
        website: input.website ?? null,
        settings: {
          create: {
            themeId: input.themeId ?? 'corporate',
            productLayout: input.productLayout ?? 'grid',
          },
        },
      },
      include: { settings: true },
    });
  }

  async update(businessId: string, input: UpdateBusinessInput): Promise<BusinessRecord> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.business.findUnique({
        where: { id: businessId },
        select: { id: true },
      });
      if (!existing) {
        throw new NotFoundError('کسب‌وکار موردنظر پیدا نشد.');
      }

      if (input.logoMediaId) {
        const logoMedia = await tx.media.findFirst({
          where: { id: input.logoMediaId, businessId },
          select: { id: true },
        });
        if (!logoMedia) {
          throw new NotFoundError('رسانه انتخاب‌شده برای لوگو متعلق به این کسب‌وکار نیست.');
        }
      }

      return tx.business.update({
        where: { id: businessId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.address !== undefined ? { address: input.address } : {}),
          ...(input.website !== undefined ? { website: input.website } : {}),
          ...(input.logoMediaId !== undefined ? { logoMediaId: input.logoMediaId } : {}),
        },
      });
    });
  }

  async updateTheme(businessId: string, themeId: string): Promise<BusinessSettingsRecord> {
    return this.updateSettings(businessId, { themeId });
  }

  async updateSettings(
    businessId: string,
    input: UpdateBusinessSettingsInput,
  ): Promise<BusinessSettingsRecord> {
    return this.prisma.businessSettings.upsert({
      where: { businessId },
      update: {
        ...(input.themeId !== undefined ? { themeId: input.themeId } : {}),
        ...(input.productLayout !== undefined ? { productLayout: input.productLayout } : {}),
      },
      create: {
        businessId,
        themeId: input.themeId ?? 'corporate',
        productLayout: input.productLayout ?? 'grid',
      },
    });
  }
}
