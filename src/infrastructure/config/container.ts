import { revalidatePath } from 'next/cache';
import { prisma } from '@/infrastructure/database/prisma/client';
import { createRepositories } from '@/infrastructure/database/repositories';
import { LocalPersistentMediaStorage } from '@/infrastructure/storage/local-media-storage';
import { ActionRateLimiter, AuthService } from '@/modules/authentication';
import { BusinessSettingsService } from '@/modules/business-settings';
import { GetPublicCatalogUseCase } from '@/modules/catalog';
import { MediaService } from '@/modules/media';
import { SharpImageProcessor } from '@/modules/media/infrastructure/sharp-image-processor';
import { ProductService } from '@/modules/products';
import { QrCodeService } from '@/modules/qr-code';
import { getEnv } from '@/shared/config/env';

export function getServices() {
  const env = getEnv();
  const repos = createRepositories(prisma);
  const storage = new LocalPersistentMediaStorage(env.MEDIA_STORAGE_PATH);
  const imageProcessor = new SharpImageProcessor();

  const authService = new AuthService(
    repos.users,
    repos.sessions,
    repos.authThrottles,
    env.SESSION_SECRET,
  );
  const actionRateLimiter = new ActionRateLimiter(repos.authThrottles, env.SESSION_SECRET);
  const mediaService = new MediaService(
    repos.media,
    storage,
    imageProcessor,
    env.MAX_UPLOAD_BYTES,
  );
  const productService = new ProductService(
    repos.products,
    repos.media,
    mediaService,
    storage,
  );
  const businessSettingsService = new BusinessSettingsService(
    repos.businesses,
    repos.media,
    mediaService,
    storage,
    env.APP_URL,
  );
  const getPublicCatalog = new GetPublicCatalogUseCase(
    repos.businesses,
    repos.products,
    repos.media,
    storage,
  );
  const qrCodeService = new QrCodeService();

  return {
    env,
    repos,
    storage,
    authService,
    actionRateLimiter,
    mediaService,
    productService,
    businessSettingsService,
    getPublicCatalog,
    qrCodeService,
  };
}

export async function revalidateCatalogForBusiness(businessId: string): Promise<void> {
  try {
    const { repos } = getServices();
    const business = await repos.businesses.findById(businessId);
    if (business) {
      revalidatePath(`/c/${business.slug}`);
      revalidatePath('/');
    }
  } catch {
    // Ignore when called outside Next.js request/static-generation store (e.g., direct unit/integration tests)
  }
}
