import { z } from 'zod';
import {
  getServices,
  revalidateCatalogForBusiness,
} from '@/infrastructure/config/container';
import { requireAdminApiAuth } from '@/modules/authentication/presentation/session-cookie';
import { handleApiError, noContent, okJson, parseJsonBody } from '@/shared/http/api-response';

const updateProductSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(5000).nullable().optional(),
  priceType: z.enum(['FIXED', 'CUSTOM']).optional(),
  priceAmount: z.string().nullable().optional(),
  priceText: z.string().max(200).nullable().optional(),
  imageId: z.string().trim().min(1).optional(),
  stockStatus: z.enum(['AVAILABLE', 'OUT_OF_STOCK', 'COMING_SOON']).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdminApiAuth(request, { requireCsrf: false });
    const { id } = await context.params;
    const { productService } = getServices();
    const product = await productService.getById(id, auth.user.businessId);
    return okJson(product);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdminApiAuth(request, { requireCsrf: true });
    const { id } = await context.params;
    const body = await parseJsonBody(request, updateProductSchema);
    const { productService } = getServices();

    const updated = await productService.update(id, auth.user.businessId, body);
    await revalidateCatalogForBusiness(auth.user.businessId);
    return okJson(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdminApiAuth(request, { requireCsrf: true });
    const { id } = await context.params;
    const { productService } = getServices();

    await productService.delete(id, auth.user.businessId);
    await revalidateCatalogForBusiness(auth.user.businessId);
    return noContent();
  } catch (error) {
    return handleApiError(error);
  }
}
