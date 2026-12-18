import { z } from 'zod';
import { getServices, revalidateCatalogForBusiness } from '@/infrastructure/config/container';
import { requireAdminApiAuth } from '@/modules/authentication/presentation/session-cookie';
import { handleApiError, okJson, parseJsonBody } from '@/shared/http/api-response';

const updateSettingsSchema = z.object({
  name: z.string().trim().min(1, 'نام کسب‌وکار الزامی است.').max(160).optional(),
  phone: z.string().max(40).nullable().optional(),
  address: z.string().max(1000).nullable().optional(),
  website: z.string().max(500).nullable().optional(),
  logoMediaId: z.string().trim().min(1).nullable().optional(),
  themeId: z.string().trim().min(1).max(64).optional(),
  productLayout: z.enum(['grid', 'list']).optional(),
});

export async function GET(request: Request) {
  try {
    const auth = await requireAdminApiAuth(request, { requireCsrf: false });
    const { businessSettingsService } = getServices();
    const settings = await businessSettingsService.getSettings(auth.user.businessId);
    return okJson(settings);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminApiAuth(request, { requireCsrf: true });
    const body = await parseJsonBody(request, updateSettingsSchema);
    const { businessSettingsService } = getServices();

    const updated = await businessSettingsService.updateSettings(auth.user.businessId, body);
    await revalidateCatalogForBusiness(auth.user.businessId);
    return okJson(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
