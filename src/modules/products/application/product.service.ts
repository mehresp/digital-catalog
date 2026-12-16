import { logger } from '@/infrastructure/logging/logger';
import type { MediaRepository, MediaService, MediaStorage } from '@/modules/media';
import { NotFoundError, ValidationError } from '@/shared/errors/domain-error';
import {
  validateProductPrice,
  type ListProductsOptions,
  type PriceType,
  type ProductRecord,
  type ProductStats,
  type ReorderProductItem,
  type StockStatus,
} from '../domain/product';
import type { ProductRepository } from '../domain/product.repository';

export interface AdminProductImageDto {
  id: string;
  url: string;
  width: number;
  height: number;
}

export interface AdminProductDto {
  id: string;
  name: string;
  description: string | null;
  priceType: PriceType;
  priceAmount: string | null;
  priceText: string | null;
  imageId: string;
  image: AdminProductImageDto | null;
  stockStatus: StockStatus;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductCommand {
  name: string;
  description?: string | null;
  priceType: PriceType;
  priceAmount?: string | null;
  priceText?: string | null;
  imageId: string;
  stockStatus?: StockStatus;
  isActive?: boolean;
  sortOrder?: number;
}

export interface UpdateProductCommand {
  name?: string;
  description?: string | null;
  priceType?: PriceType;
  priceAmount?: string | null;
  priceText?: string | null;
  imageId?: string;
  stockStatus?: StockStatus;
  isActive?: boolean;
  sortOrder?: number;
}

export class ProductService {
  constructor(
    private readonly productRepo: ProductRepository,
    private readonly mediaRepo: MediaRepository,
    private readonly mediaService: MediaService,
    private readonly storage: MediaStorage,
  ) {}

  private async toDto(product: ProductRecord): Promise<AdminProductDto> {
    const media = await this.mediaRepo.findByIdForBusiness(product.imageId, product.businessId);
    return {
      id: product.id,
      name: product.name,
      description: product.description,
      priceType: product.priceType,
      priceAmount: product.priceAmount !== null ? product.priceAmount.toString() : null,
      priceText: product.priceText,
      imageId: product.imageId,
      image: media
        ? {
            id: media.id,
            url: this.storage.getPublicUrl(media.storageKey),
            width: media.width,
            height: media.height,
          }
        : null,
      stockStatus: product.stockStatus,
      isActive: product.isActive,
      sortOrder: product.sortOrder,
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    };
  }

  async getStats(businessId: string): Promise<ProductStats> {
    return this.productRepo.getStats(businessId);
  }

  async list(businessId: string, options?: ListProductsOptions) {
    const result = await this.productRepo.listForBusiness(businessId, options);
    const uniqueImageIds = Array.from(new Set(result.items.map((p) => p.imageId)));
    const mediaRecords = await Promise.all(
      uniqueImageIds.map((imageId) => this.mediaRepo.findByIdForBusiness(imageId, businessId)),
    );
    const mediaMap = new Map(
      mediaRecords.filter((m): m is NonNullable<typeof m> => m != null).map((m) => [m.id, m]),
    );

    const items: AdminProductDto[] = result.items.map((product) => {
      const media = mediaMap.get(product.imageId);
      return {
        id: product.id,
        name: product.name,
        description: product.description,
        priceType: product.priceType,
        priceAmount: product.priceAmount !== null ? product.priceAmount.toString() : null,
        priceText: product.priceText,
        imageId: product.imageId,
        image: media
          ? {
              id: media.id,
              url: this.storage.getPublicUrl(media.storageKey),
              width: media.width,
              height: media.height,
            }
          : null,
        stockStatus: product.stockStatus,
        isActive: product.isActive,
        sortOrder: product.sortOrder,
        createdAt: product.createdAt.toISOString(),
        updatedAt: product.updatedAt.toISOString(),
      };
    });

    return {
      items,
      meta: {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
      },
    };
  }

  async getById(id: string, businessId: string): Promise<AdminProductDto> {
    const product = await this.productRepo.findByIdForBusiness(id, businessId);
    if (!product) {
      throw new NotFoundError('محصول موردنظر پیدا نشد.');
    }
    return this.toDto(product);
  }

  async create(businessId: string, input: CreateProductCommand): Promise<AdminProductDto> {
    const name = input.name.trim();
    if (!name || name.length > 200) {
      throw new ValidationError('نام محصول باید بین ۱ تا ۲۰۰ کاراکتر باشد.', [
        { field: 'name', message: 'نام محصول نامعتبر است.' },
      ]);
    }

    const description =
      input.description != null && input.description.trim() !== ''
        ? input.description.trim()
        : null;

    const validatedPrice = validateProductPrice({
      priceType: input.priceType,
      priceAmount: input.priceAmount,
      priceText: input.priceText,
    });

    const sortOrder = input.sortOrder ?? 0;
    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      throw new ValidationError('ترتیب نمایش باید عدد صحیح غیرمنفی باشد.', [
        { field: 'sortOrder', message: 'sortOrder نامعتبر است.' },
      ]);
    }

    const created = await this.productRepo.create({
      businessId,
      name,
      description,
      priceType: input.priceType,
      priceAmount: validatedPrice.priceAmount,
      priceText: validatedPrice.priceText,
      imageId: input.imageId,
      stockStatus: input.stockStatus ?? 'AVAILABLE',
      isActive: input.isActive ?? true,
      sortOrder,
    });

    logger.info('Product created', { businessId, productId: created.id });
    return this.toDto(created);
  }

  async update(
    id: string,
    businessId: string,
    patch: UpdateProductCommand,
  ): Promise<AdminProductDto> {
    const existing = await this.productRepo.findByIdForBusiness(id, businessId);
    if (!existing) {
      throw new NotFoundError('محصول موردنظر پیدا نشد.');
    }

    let nextName: string | undefined;
    if (patch.name !== undefined) {
      const trimmed = patch.name.trim();
      if (!trimmed || trimmed.length > 200) {
        throw new ValidationError('نام محصول باید بین ۱ تا ۲۰۰ کاراکتر باشد.', [
          { field: 'name', message: 'نام محصول نامعتبر است.' },
        ]);
      }
      nextName = trimmed;
    }

    const nextDescription =
      patch.description !== undefined
        ? patch.description != null && patch.description.trim() !== ''
          ? patch.description.trim()
          : null
        : undefined;

    if (
      patch.sortOrder !== undefined &&
      (!Number.isInteger(patch.sortOrder) || patch.sortOrder < 0)
    ) {
      throw new ValidationError('ترتیب نمایش باید عدد صحیح غیرمنفی باشد.', [
        { field: 'sortOrder', message: 'sortOrder نامعتبر است.' },
      ]);
    }

    const priceFieldsTouched =
      patch.priceType !== undefined ||
      patch.priceAmount !== undefined ||
      patch.priceText !== undefined;

    let validatedPrice: { priceAmount: bigint | null; priceText: string | null } | null = null;
    if (priceFieldsTouched) {
      const mergedPriceType = patch.priceType ?? existing.priceType;
      const mergedPriceAmount =
        patch.priceAmount !== undefined ? patch.priceAmount : existing.priceAmount;
      const mergedPriceText = patch.priceText !== undefined ? patch.priceText : existing.priceText;

      validatedPrice = validateProductPrice({
        priceType: mergedPriceType,
        priceAmount: mergedPriceAmount,
        priceText: mergedPriceText,
      });
    }

    const updated = await this.productRepo.update(id, businessId, {
      ...(nextName !== undefined ? { name: nextName } : {}),
      ...(nextDescription !== undefined ? { description: nextDescription } : {}),
      ...(patch.priceType !== undefined ? { priceType: patch.priceType } : {}),
      ...(validatedPrice
        ? {
            priceAmount: validatedPrice.priceAmount,
            priceText: validatedPrice.priceText,
          }
        : {}),
      ...(patch.imageId !== undefined ? { imageId: patch.imageId } : {}),
      ...(patch.stockStatus !== undefined ? { stockStatus: patch.stockStatus } : {}),
      ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
      ...(patch.sortOrder !== undefined ? { sortOrder: patch.sortOrder } : {}),
    });

    if (patch.imageId !== undefined && patch.imageId !== existing.imageId) {
      await this.mediaService.cleanupIfUnreferenced(existing.imageId, businessId);
    }

    logger.info('Product updated', { businessId, productId: updated.id });
    return this.toDto(updated);
  }

  async delete(id: string, businessId: string): Promise<void> {
    const result = await this.productRepo.delete(id, businessId);
    if (!result.deleted) {
      throw new NotFoundError('محصول موردنظر پیدا نشد.');
    }

    if (result.imageId) {
      await this.mediaService.cleanupIfUnreferenced(result.imageId, businessId);
    }

    logger.info('Product deleted', { businessId, productId: id });
  }

  async reorder(businessId: string, items: ReorderProductItem[]): Promise<void> {
    await this.productRepo.reorderInTransaction(businessId, items);
    logger.info('Products reordered', { businessId, count: items.length });
  }
}
