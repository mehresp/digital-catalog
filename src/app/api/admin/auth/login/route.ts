import { z } from 'zod';
import { getServices } from '@/infrastructure/config/container';
import { setSessionCookie } from '@/modules/authentication/presentation/session-cookie';
import { handleApiError, okJson, parseJsonBody } from '@/shared/http/api-response';
import { extractClientIp } from '@/shared/http/client-ip';
import { assertOriginAllowed } from '@/shared/http/csrf';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'نام کاربری الزامی است.').max(64),
  password: z.string().min(1, 'گذرواژه الزامی است.').max(256),
});

export async function POST(request: Request) {
  try {
    const { env, authService } = getServices();
    assertOriginAllowed(request, env.APP_URL);

    const body = await parseJsonBody(request, loginSchema);
    const ip = extractClientIp(request.headers, env.TRUST_PROXY);
    const result = await authService.login({
      username: body.username,
      password: body.password,
      ip,
    });

    const response = okJson({
      user: {
        id: result.user.id,
        username: result.user.username,
      },
      csrfToken: result.csrfToken,
    });

    setSessionCookie(response, result.rawToken, result.expiresAt, env.APP_URL);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
