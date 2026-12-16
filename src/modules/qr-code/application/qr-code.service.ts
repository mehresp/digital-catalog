import QRCode from 'qrcode';
import { ValidationError } from '@/shared/errors/domain-error';

export type QrOutputFormat = 'svg' | 'png';

export const QR_MIN_SIZE = 256;
export const QR_MAX_SIZE = 2048;
export const QR_DEFAULT_SIZE = 512;

export function buildCanonicalCatalogUrl(appUrl: string, slug: string): string {
  const base = appUrl.replace(/\/+$/, '');
  const cleanSlug = slug.trim().replace(/^\/+/, '');
  return `${base}/c/${cleanSlug}`;
}

export class QrCodeService {
  async generate(input: {
    url: string;
    format: QrOutputFormat;
    size?: number;
  }): Promise<{ contentType: string; body: string | Buffer; extension: QrOutputFormat }> {
    const size = input.size ?? QR_DEFAULT_SIZE;
    if (!Number.isInteger(size) || size < QR_MIN_SIZE || size > QR_MAX_SIZE) {
      throw new ValidationError(
        `اندازه تصویر QR باید عدد صحیح بین ${QR_MIN_SIZE} تا ${QR_MAX_SIZE} پیکسل باشد.`,
        [{ field: 'size', message: 'اندازه QR نامعتبر است.' }],
      );
    }

    if (input.format === 'svg') {
      const svg = await QRCode.toString(input.url, {
        type: 'svg',
        margin: 2,
        errorCorrectionLevel: 'M',
      });
      return {
        contentType: 'image/svg+xml; charset=utf-8',
        body: svg,
        extension: 'svg',
      };
    }

    const png = await QRCode.toBuffer(input.url, {
      type: 'png',
      width: size,
      margin: 2,
      errorCorrectionLevel: 'M',
    });

    return {
      contentType: 'image/png',
      body: png,
      extension: 'png',
    };
  }
}
