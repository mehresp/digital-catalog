import type { BusinessRepository } from '@/modules/business-settings';
import type { MediaRepository, MediaStorage } from '@/modules/media';
import type { ProductRepository } from '@/modules/products';
import { DEFAULT_THEME_ID } from '@/modules/themes/metadata';
import {
  normalizeProductLayout,
  type PublicCatalogViewModel,
  type PublicProductViewModel,
} from '../domain/catalog';

export class GetPublicCatalogUseCase {
  constructor(
    private readonly businessRepo: BusinessRepository,
    private readonly productRepo: ProductRepository,
    private readonly mediaRepo: MediaRepository,
    private readonly storage: MediaStorage,
  ) {}

  async execute(slug: string): Promise<PublicCatalogViewModel | null> {
    const normalizedSlug = slug.trim();
    if (!normalizedSlug) {
      return null;
    }

    const business = await this.businessRepo.findActiveBySlug(normalizedSlug);
    if (!business) {
      return null;
    }

    const [activeProducts, logoMedia] = await Promise.all([
      this.productRepo.listActiveForCatalog(business.id),
      business.logoMediaId
        ? this.mediaRepo.findByIdForBusiness(business.logoMediaId, business.id)
        : Promise.resolve(null),
    ]);

    const uniqueImageIds = Array.from(new Set(activeProducts.map((p) => p.imageId)));
    const imageRecords = await Promise.all(
      uniqueImageIds.map((imageId) => this.mediaRepo.findByIdForBusiness(imageId, business.id)),
    );
    const imageMap = new Map(
      imageRecords.filter((m): m is NonNullable<typeof m> => m != null).map((m) => [m.id, m]),
    );

    const products: PublicProductViewModel[] = [];
    for (const product of activeProducts) {
      const media = imageMap.get(product.imageId);
      if (!media) {
        continue;
      }

      const price: PublicProductViewModel['price'] =
        product.priceType === 'FIXED'
          ? {
              type: 'FIXED',
              amount: (product.priceAmount ?? 0n).toString(),
              currencyLabel: 'تومان',
              text: null,
            }
          : {
              type: 'CUSTOM',
              amount: null,
              currencyLabel: null,
              text: product.priceText ?? '',
            };

      products.push({
        id: product.id,
        name: product.name,
        description: product.description,
        image: {
          url: this.storage.getPublicUrl(media.storageKey),
          width: media.width,
          height: media.height,
        },
        price,
        stockStatus: product.stockStatus,
      });
    }

    return {
      business: {
        name: business.name,
        slug: business.slug,
        logoUrl: logoMedia ? this.storage.getPublicUrl(logoMedia.storageKey) : null,
        phone: business.phone,
        address: business.address,
        website: business.website,
      },
      themeId: business.settings?.themeId ?? DEFAULT_THEME_ID,
      productLayout: normalizeProductLayout(business.settings?.productLayout),
      products,
    };
  }
}
