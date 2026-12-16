import type { PrismaClient } from '@prisma/client';
import type { CreateMediaInput, MediaRecord, MediaRepository } from '@/modules/media';

export class PrismaMediaRepository implements MediaRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByIdForBusiness(id: string, businessId: string): Promise<MediaRecord | null> {
    return this.prisma.media.findFirst({
      where: { id, businessId },
    });
  }

  async findByStorageKey(storageKey: string): Promise<MediaRecord | null> {
    return this.prisma.media.findUnique({
      where: { storageKey },
    });
  }

  async create(input: CreateMediaInput): Promise<MediaRecord> {
    return this.prisma.media.create({
      data: {
        businessId: input.businessId,
        storageKey: input.storageKey,
        provider: input.provider,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        width: input.width,
        height: input.height,
      },
    });
  }

  async countReferences(id: string, businessId: string): Promise<number> {
    const [productCount, logoCount] = await Promise.all([
      this.prisma.product.count({ where: { imageId: id, businessId } }),
      this.prisma.business.count({ where: { id: businessId, logoMediaId: id } }),
    ]);
    return productCount + logoCount;
  }

  async deleteIfUnreferenced(
    id: string,
    businessId: string,
  ): Promise<{ deleted: boolean; storageKey: string | null }> {
    return this.prisma.$transaction(async (tx) => {
      const media = await tx.media.findFirst({
        where: { id, businessId },
        select: { id: true, storageKey: true },
      });

      if (!media) {
        return { deleted: false, storageKey: null };
      }

      const [productRefs, logoRefs] = await Promise.all([
        tx.product.count({ where: { imageId: id, businessId } }),
        tx.business.count({ where: { id: businessId, logoMediaId: id } }),
      ]);

      if (productRefs + logoRefs > 0) {
        return { deleted: false, storageKey: media.storageKey };
      }

      await tx.media.delete({ where: { id } });
      return { deleted: true, storageKey: media.storageKey };
    });
  }
}
