import { requireAdminApiAuth } from '@/modules/authentication/presentation/session-cookie';
import { handleApiError, okJson } from '@/shared/http/api-response';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminApiAuth(request, { requireCsrf: false });
    return okJson({
      user: {
        id: auth.user.id,
        username: auth.user.username,
      },
      csrfToken: auth.csrfToken,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
