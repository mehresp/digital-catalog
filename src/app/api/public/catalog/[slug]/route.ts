import { getServices } from '@/infrastructure/config/container';
import { NotFoundError } from '@/shared/errors/domain-error';
import { handleApiError, okJson } from '@/shared/http/api-response';

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const { getPublicCatalog } = getServices();
    const catalog = await getPublicCatalog.execute(slug);
    if (!catalog) {
      throw new NotFoundError('کاتالوگ موردنظر پیدا نشد.');
    }

    return okJson(catalog);
  } catch (error) {
    return handleApiError(error);
  }
}
