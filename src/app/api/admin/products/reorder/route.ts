import { z } from 'zod';
import {
  getServices,
  revalidateCatalogForBusiness,
} from '@/infrastructure/config/container';
import { requireAdminApiAuth } from '@/modules/authentication/presentation/session-cookie';
import { handleApiError, okJson, parseJsonBody } from '@/shared/http/api-response';

const reorderSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        sortOrder: z.number().int().min(0),
      }),
    )
    .min(1, 'فهرست مرتب‌سازی نمی‌تواند خالی باشد.'),
});

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminApiAuth(request, { requireCsrf: true });
    const body = await parseJsonBody(request, reorderSchema);
    const { productService } = getServices();

    await productService.reorder(auth.user.businessId, body.items);
    await revalidateCatalogForBusiness(auth.user.businessId);
    return okJson({ updated: body.items.length });
  } catch (error) {
    return handleApiError(error);
  }
}
