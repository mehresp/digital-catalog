import sharp from 'sharp';
import { UnsupportedMediaTypeError } from '@/shared/errors/domain-error';

export interface ProcessedImageResult {
  buffer: Buffer;
  mimeType: 'image/webp';
  width: number;
  height: number;
  sizeBytes: number;
}

export interface ImageProcessor {
  process(input: Buffer): Promise<ProcessedImageResult>;
}

const MAX_INPUT_PIXELS = 40_000_000; // 40MP decompression bomb guard
const MAX_DIMENSION = 1200;
const WEBP_QUALITY = 82;

export class SharpImageProcessor implements ImageProcessor {
  async process(input: Buffer): Promise<ProcessedImageResult> {
    try {
      const { data, info } = await sharp(input, {
        limitInputPixels: MAX_INPUT_PIXELS,
        failOn: 'error',
      })
        .rotate() // Auto-orient based on EXIF before EXIF metadata is stripped
        .resize(MAX_DIMENSION, MAX_DIMENSION, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: WEBP_QUALITY })
        .toBuffer({ resolveWithObject: true });

      if (!info.width || !info.height || info.size <= 0) {
        throw new UnsupportedMediaTypeError('ابعاد تصویر ارسالی معتبر نیست.');
      }

      return {
        buffer: data,
        mimeType: 'image/webp',
        width: info.width,
        height: info.height,
        sizeBytes: info.size,
      };
    } catch (err) {
      if (err instanceof UnsupportedMediaTypeError) {
        throw err;
      }
      throw new UnsupportedMediaTypeError('فایل ارسالی یک تصویر معتبر و قابل پردازش نیست.');
    }
  }
}
