import { logger } from '@/infrastructure/logging/logger';
import {
  PRODUCT_DISPLAY_LAYOUTS,
  isValidProductLayout,
  normalizeProductLayout,
  type ProductDisplayLayout,
  type ProductDisplayLayoutMeta,
} from '@/modules/catalog';
import type { MediaRepository, MediaService, MediaStorage } from '@/modules/media';
import {
  DEFAULT_THEME_ID,
  isValidThemeId,
  themeMetadataList,
  type CatalogThemeMeta,
} from '@/modules/themes/metadata';
import { NotFoundError, ValidationError } from '@/shared/errors/domain-error';
import { validatePhone, validateWebsiteUrl } from '@/shared/validation/contact';
import type { BusinessRepository } from '../domain/business.repository';

export interface BusinessSettingsDto {
  business: {
    name: string;
    slug: string;
    catalogUrl: string;
    phone: string | null;
    address: string | null;
    website: string | null;
    logo: {
      id: string;
      url: string;
    } | null;
  };
  themeId: string;
  productLayout: ProductDisplayLayout;
  availableThemes: CatalogThemeMeta[];
  availableProductLayouts: ProductDisplayLayoutMeta[];
}

export interface UpdateSettingsCommand {
  name?: string;
  phone?: string | null;
  address?: string | null;
  website?: string | null;
  logoMediaId?: string | null;
  themeId?: string;
  productLayout?: ProductDisplayLayout;
}

export class BusinessSettingsService {
  constructor(
    private readonly businessRepo: BusinessRepository,
    private readonly mediaRepo: MediaRepository,
    private readonly mediaService: MediaService,
    private readonly storage: MediaStorage,
    private readonly appUrl: string,
  ) {}

  private buildCatalogUrl(slug: string): string {
    return `${this.appUrl.replace(/\/+$/, '')}/c/${slug}`;
  }

  async getSettings(businessId: string): Promise<BusinessSettingsDto> {
    const business = await this.businessRepo.findById(businessId);
    if (!business) {
      throw new NotFoundError('کسب‌وکار موردنظر پیدا نشد.');
    }

    const logoMedia = business.logoMediaId
      ? await this.mediaRepo.findByIdForBusiness(business.logoMediaId, business.id)
      : null;

    return {
      business: {
        name: business.name,
        slug: business.slug,
        catalogUrl: this.buildCatalogUrl(business.slug),
        phone: business.phone,
        address: business.address,
        website: business.website,
        logo: logoMedia
          ? {
              id: logoMedia.id,
              url: this.storage.getPublicUrl(logoMedia.storageKey),
            }
          : null,
      },
      themeId: business.settings?.themeId ?? DEFAULT_THEME_ID,
      productLayout: normalizeProductLayout(business.settings?.productLayout),
      availableThemes: [...themeMetadataList],
      availableProductLayouts: [...PRODUCT_DISPLAY_LAYOUTS],
    };
  }

  async updateSettings(
    businessId: string,
    input: UpdateSettingsCommand,
  ): Promise<BusinessSettingsDto> {
    const existing = await this.businessRepo.findById(businessId);
    if (!existing) {
      throw new NotFoundError('کسب‌وکار موردنظر پیدا نشد.');
    }

    let nextName: string | undefined;
    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (!trimmed || trimmed.length > 160) {
        throw new ValidationError('نام کسب‌وکار باید بین ۱ تا ۱۶۰ کاراکتر باشد.', [
          { field: 'name', message: 'نام کسب‌وکار نامعتبر است.' },
        ]);
      }
      nextName = trimmed;
    }

    const nextPhone = input.phone !== undefined ? validatePhone(input.phone) : undefined;
    const nextWebsite = input.website !== undefined ? validateWebsiteUrl(input.website) : undefined;

    let nextAddress: string | null | undefined;
    if (input.address !== undefined) {
      const trimmedAddress = input.address?.trim() ?? '';
      if (trimmedAddress.length > 1000) {
        throw new ValidationError('نشانی نباید بیشتر از ۱۰۰۰ کاراکتر باشد.', [
          { field: 'address', message: 'طول نشانی بیش از حد مجاز است.' },
        ]);
      }
      nextAddress = trimmedAddress || null;
    }

    if (input.themeId !== undefined && !isValidThemeId(input.themeId)) {
      throw new ValidationError('قالب انتخاب‌شده در رجیستری قالب‌ها وجود ندارد.', [
        { field: 'themeId', message: 'شناسه قالب معتبر نیست.' },
      ]);
    }

    if (input.productLayout !== undefined && !isValidProductLayout(input.productLayout)) {
      throw new ValidationError('چیدمان انتخاب‌شده برای کارت محصولات معتبر نیست.', [
        { field: 'productLayout', message: 'شناسه چیدمان معتبر نیست.' },
      ]);
    }

    const hasBusinessUpdates =
      nextName !== undefined ||
      nextPhone !== undefined ||
      nextAddress !== undefined ||
      nextWebsite !== undefined ||
      input.logoMediaId !== undefined;

    if (hasBusinessUpdates) {
      await this.businessRepo.update(businessId, {
        ...(nextName !== undefined ? { name: nextName } : {}),
        ...(nextPhone !== undefined ? { phone: nextPhone } : {}),
        ...(nextAddress !== undefined ? { address: nextAddress } : {}),
        ...(nextWebsite !== undefined ? { website: nextWebsite } : {}),
        ...(input.logoMediaId !== undefined ? { logoMediaId: input.logoMediaId } : {}),
      });
    }

    if (input.themeId !== undefined || input.productLayout !== undefined) {
      await this.businessRepo.updateSettings(businessId, {
        ...(input.themeId !== undefined ? { themeId: input.themeId } : {}),
        ...(input.productLayout !== undefined ? { productLayout: input.productLayout } : {}),
      });
    }

    if (
      input.logoMediaId !== undefined &&
      existing.logoMediaId &&
      input.logoMediaId !== existing.logoMediaId
    ) {
      await this.mediaService.cleanupIfUnreferenced(existing.logoMediaId, businessId);
    }

    logger.info('Business settings updated', {
      businessId,
      themeId: input.themeId,
      productLayout: input.productLayout,
    });

    return this.getSettings(businessId);
  }
}
