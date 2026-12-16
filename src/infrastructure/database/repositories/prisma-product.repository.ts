import type { PrismaClient } from '@prisma/client';
import type {
  CreateProductInput,
  ListProductsOptions,
  PaginatedProducts,
  ProductRecord,
  ProductRepository,
  ProductStats,
  ReorderProductItem,
  UpdateProductInput,
} from '@/modules/products';
import { NotFoundError, ValidationError } from '@/shared/errors/domain-error';

export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByIdForBusiness(id: string, businessId: string): Promise<ProductRecord | null> {
    return this.prisma.product.findFirst({
      where: { id, businessId },
    });
  }

  async listForBusiness(
    businessId: string,
    options: ListProductsOptions = {},
  ): Promise<PaginatedProducts> {
    const page = Math.max(1, options.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 50));

    const orderBy =
      options.sort === 'newest'
        ? [{ createdAt: 'desc' as const }, { id: 'desc' as const }]
        : options.sort === 'name'
          ? [{ name: 'asc' as const }, { id: 'asc' as const }]
          : [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }, { id: 'asc' as const }];

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where: { businessId },
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.product.count({ where: { businessId } }),
    ]);

    return { items, total, page, pageSize };
  }

  async getStats(businessId: string): Promise<ProductStats> {
    const [total, active, outOfStock] = await Promise.all([
      this.prisma.product.count({ where: { businessId } }),
      this.prisma.product.count({ where: { businessId, isActive: true } }),
      this.prisma.product.count({ where: { businessId, stockStatus: 'OUT_OF_STOCK' } }),
    ]);

    return { total, active, outOfStock };
  }

  async listActiveForCatalog(businessId: string): Promise<ProductRecord[]> {
    return this.prisma.product.findMany({
      where: { businessId, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  async create(input: CreateProductInput): Promise<ProductRecord> {
    return this.prisma.$transaction(async (tx) => {
      const ownedMedia = await tx.media.findFirst({
        where: { id: input.imageId, businessId: input.businessId },
        select: { id: true },
      });
      if (!ownedMedia) {
        throw new NotFoundError('تصویر انتخاب‌شده متعلق به این کسب‌وکار نیست.');
      }

      return tx.product.create({
        data: {
          businessId: input.businessId,
          name: input.name,
          description: input.description ?? null,
          priceType: input.priceType,
          priceAmount: input.priceAmount,
          priceText: input.priceText,
          imageId: input.imageId,
          stockStatus: input.stockStatus ?? 'AVAILABLE',
          isActive: input.isActive ?? true,
          sortOrder: input.sortOrder ?? 0,
        },
      });
    });
  }

  async update(id: string, businessId: string, input: UpdateProductInput): Promise<ProductRecord> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findFirst({
        where: { id, businessId },
        select: { id: true },
      });
      if (!existing) {
        throw new NotFoundError('محصول موردنظر پیدا نشد.');
      }

      if (input.imageId !== undefined) {
        const ownedMedia = await tx.media.findFirst({
          where: { id: input.imageId, businessId },
          select: { id: true },
        });
        if (!ownedMedia) {
          throw new NotFoundError('تصویر انتخاب‌شده متعلق به این کسب‌وکار نیست.');
        }
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.priceType !== undefined ? { priceType: input.priceType } : {}),
          ...(input.priceAmount !== undefined ? { priceAmount: input.priceAmount } : {}),
          ...(input.priceText !== undefined ? { priceText: input.priceText } : {}),
          ...(input.imageId !== undefined ? { imageId: input.imageId } : {}),
          ...(input.stockStatus !== undefined ? { stockStatus: input.stockStatus } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
      });
    });
  }

  async delete(
    id: string,
    businessId: string,
  ): Promise<{ deleted: boolean; imageId: string | null }> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findFirst({
        where: { id, businessId },
        select: { id: true, imageId: true },
      });
      if (!existing) {
        return { deleted: false, imageId: null };
      }

      await tx.product.delete({ where: { id } });
      return { deleted: true, imageId: existing.imageId };
    });
  }

  async reorderInTransaction(businessId: string, items: ReorderProductItem[]): Promise<void> {
    if (items.length === 0) {
      throw new ValidationError('فهرست مرتب‌سازی نمی‌تواند خالی باشد.');
    }

    const seenIds = new Set<string>();
    for (const item of items) {
      if (seenIds.has(item.id)) {
        throw new ValidationError('شناسه محصول در فهرست مرتب‌سازی تکراری است.');
      }
      seenIds.add(item.id);
      if (!Number.isInteger(item.sortOrder) || item.sortOrder < 0) {
        throw new ValidationError('مقدار sortOrder باید عدد صحیح غیرمنفی باشد.');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      const ids = Array.from(seenIds);
      const owned = await tx.product.findMany({
        where: { businessId, id: { in: ids } },
        select: { id: true },
      });

      if (owned.length !== ids.length) {
        throw new NotFoundError('یک یا چند محصول در کسب‌وکار جاری یافت نشد.');
      }

      for (const item of items) {
        await tx.product.update({
          where: { id: item.id },
          data: { sortOrder: item.sortOrder },
        });
      }
    });
  }
}
