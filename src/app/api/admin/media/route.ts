import { getServices } from '@/infrastructure/config/container';
import {
  UPLOAD_THROTTLE_BLOCK_MS,
  UPLOAD_THROTTLE_WINDOW_MS,
  UPLOAD_USER_MAX_ATTEMPTS,
} from '@/modules/authentication';
import { requireAdminApiAuth } from '@/modules/authentication/presentation/session-cookie';
import { BadRequestError } from '@/shared/errors/domain-error';
import { handleApiError, okJson } from '@/shared/http/api-response';

export async function POST(request: Request) {
  try {
    const auth = await requireAdminApiAuth(request, { requireCsrf: true });
    const { actionRateLimiter, mediaService } = getServices();

    await actionRateLimiter.consume(
      'upload',
      auth.user.id,
      UPLOAD_USER_MAX_ATTEMPTS,
      UPLOAD_THROTTLE_WINDOW_MS,
      UPLOAD_THROTTLE_BLOCK_MS,
    );

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      throw new BadRequestError('درخواست آپلود باید در قالب multipart/form-data ارسال شود.');
    }

    const fileEntry = formData.get('file');
    if (!(fileEntry instanceof File)) {
      throw new BadRequestError('فیلد فایل (`file`) در درخواست ارسال نشده است.');
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const uploaded = await mediaService.upload({
      businessId: auth.user.businessId,
      buffer,
      declaredMimeType: fileEntry.type,
      sizeBytes: fileEntry.size,
    });

    return okJson(uploaded, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
