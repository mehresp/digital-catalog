import { z } from 'zod';
import { getServices, revalidateCatalogForBusiness } from '@/infrastructure/config/container';
import { requireAdminApiAuth } from '@/modules/authentication/presentation/session-cookie';
import { handleApiError, okJson, parseJsonBody } from '@/shared/http/api-response';

const createProductSchema = z.object({
  name: z.string().trim().min(1, 'نام محصول الزامی است.').max(200),
  description: z.string().max(5000).nullable().optional(),
  priceType: z.enum(['FIXED', 'CUSTOM']),
  priceAmount: z.string().nullable().optional(),
  priceText: z.string().max(200).nullable().optional(),
  imageId: z.string().trim().min(1, 'تصویر محصول الزامی است.'),
  stockStatus: z.enum(['AVAILABLE', 'OUT_OF_STOCK', 'COMING_SOON']).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export async function GET(request: Request) {
  try {
    const auth = await requireAdminApiAuth(request, { requireCsrf: false });
    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page') ?? '1') || 1;
    const pageSize = Number(url.searchParams.get('pageSize') ?? '50') || 50;
    const rawSort = url.searchParams.get('sort');
    const sort =
      rawSort === 'newest' || rawSort === 'name' || rawSort === 'sortOrder' ? rawSort : 'sortOrder';

    const { productService } = getServices();
    const result = await productService.list(auth.user.businessId, { page, pageSize, sort });
    return okJson(result.items, result.meta);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminApiAuth(request, { requireCsrf: true });
    const body = await parseJsonBody(request, createProductSchema);
    const { productService } = getServices();

    const created = await productService.create(auth.user.businessId, body);
    await revalidateCatalogForBusiness(auth.user.businessId);
    return okJson(created, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
