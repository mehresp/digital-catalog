import { getServices } from '@/infrastructure/config/container';
import {
  clearSessionCookie,
  requireAdminApiAuth,
} from '@/modules/authentication/presentation/session-cookie';
import { handleApiError, noContent } from '@/shared/http/api-response';

export async function POST(request: Request) {
  try {
    const { env, authService } = getServices();
    const auth = await requireAdminApiAuth(request, { requireCsrf: true });
    await authService.logout(auth.rawToken);

    const response = noContent();
    clearSessionCookie(response, env.APP_URL);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
