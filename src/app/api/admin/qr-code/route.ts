import { NextResponse } from 'next/server';
import { getServices } from '@/infrastructure/config/container';
import { requireAdminApiAuth } from '@/modules/authentication/presentation/session-cookie';
import {
  QR_DEFAULT_SIZE,
  buildCanonicalCatalogUrl,
  type QrOutputFormat,
} from '@/modules/qr-code';
import { NotFoundError, ValidationError } from '@/shared/errors/domain-error';
import { handleApiError } from '@/shared/http/api-response';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminApiAuth(request, { requireCsrf: false });
    const { env, repos, qrCodeService } = getServices();

    const business = await repos.businesses.findById(auth.user.businessId);
    if (!business) {
      throw new NotFoundError('کسب‌وکار موردنظر پیدا نشد.');
    }

    const url = new URL(request.url);
    const rawFormat = (url.searchParams.get('format') ?? 'svg').toLowerCase();
    if (rawFormat !== 'svg' && rawFormat !== 'png') {
      throw new ValidationError('فرمت خروجی QR باید svg یا png باشد.', [
        { field: 'format', message: 'فرمت QR نامعتبر است.' },
      ]);
    }

    const rawSize = url.searchParams.get('size');
    const size = rawSize !== null ? Number(rawSize) : QR_DEFAULT_SIZE;
    if (rawSize !== null && !Number.isInteger(size)) {
      throw new ValidationError('مقدار size باید عدد صحیح باشد.', [
        { field: 'size', message: 'اندازه نامعتبر است.' },
      ]);
    }

    const download = url.searchParams.get('download') === '1';
    const canonicalUrl = buildCanonicalCatalogUrl(env.APP_URL, business.slug);
    const generated = await qrCodeService.generate({
      url: canonicalUrl,
      format: rawFormat as QrOutputFormat,
      size,
    });

    const headers: Record<string, string> = {
      'Content-Type': generated.contentType,
      'Cache-Control': 'private, no-store',
    };
    if (download) {
      headers['Content-Disposition'] =
        `attachment; filename="catalog-qr-${business.slug}.${generated.extension}"`;
    }

    const body =
      typeof generated.body === 'string' ? generated.body : new Uint8Array(generated.body);

    return new NextResponse(body, { status: 200, headers });
  } catch (error) {
    return handleApiError(error);
  }
}
