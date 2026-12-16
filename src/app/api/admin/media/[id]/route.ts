import { getServices } from '@/infrastructure/config/container';
import { requireAdminApiAuth } from '@/modules/authentication/presentation/session-cookie';
import { handleApiError, noContent } from '@/shared/http/api-response';

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdminApiAuth(request, { requireCsrf: true });
    const { id } = await context.params;
    const { mediaService } = getServices();
    await mediaService.deleteOwnedMedia(id, auth.user.businessId);
    return noContent();
  } catch (error) {
    return handleApiError(error);
  }
}
