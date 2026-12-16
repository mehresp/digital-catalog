import crypto from 'crypto';
import { logger } from '@/infrastructure/logging/logger';
import {
  ConflictError,
  NotFoundError,
  PayloadTooLargeError,
  UnsupportedMediaTypeError,
  ValidationError,
} from '@/shared/errors/domain-error';
import type { MediaRepository } from '../domain/media.repository';
import {
  detectImageFormatByMagicBytes,
  type MediaStorage,
} from '../domain/media-storage';
import type { ImageProcessor } from '../infrastructure/sharp-image-processor';

export interface UploadedMediaDto {
  id: string;
  url: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
}

const ALLOWED_DECLARED_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  '',
  'application/octet-stream',
]);

export class MediaService {
  constructor(
    private readonly mediaRepo: MediaRepository,
    private readonly storage: MediaStorage,
    private readonly processor: ImageProcessor,
    private readonly maxUploadBytes: number,
  ) {}

  async upload(input: {
    businessId: string;
    buffer: Buffer;
    declaredMimeType?: string;
    sizeBytes: number;
  }): Promise<UploadedMediaDto> {
    if (input.sizeBytes <= 0 || input.buffer.length === 0) {
      throw new ValidationError('فایل تصویر خالی است.');
    }

    if (input.sizeBytes > this.maxUploadBytes || input.buffer.length > this.maxUploadBytes) {
      throw new PayloadTooLargeError('حجم فایل ارسالی بیش از سقف مجاز است.');
    }

    const declaredMime = (input.declaredMimeType ?? '').toLowerCase().trim();
    if (declaredMime && !ALLOWED_DECLARED_MIMES.has(declaredMime)) {
      throw new UnsupportedMediaTypeError('فقط تصاویر JPG، PNG و WebP پشتیبانی می‌شوند.');
    }

    const detectedFormat = detectImageFormatByMagicBytes(input.buffer);
    if (!detectedFormat) {
      throw new UnsupportedMediaTypeError(
        'محتوای واقعی فایل با فرمت‌های مجاز تصویری (JPG، PNG، WebP) مطابقت ندارد.',
      );
    }

    const processed = await this.processor.process(input.buffer);
    const storageKey = `${crypto.randomUUID()}.webp`;

    await this.storage.save(storageKey, processed.buffer);

    try {
      const record = await this.mediaRepo.create({
        businessId: input.businessId,
        storageKey,
        provider: 'local',
        mimeType: processed.mimeType,
        sizeBytes: processed.sizeBytes,
        width: processed.width,
        height: processed.height,
      });

      return {
        id: record.id,
        url: this.storage.getPublicUrl(record.storageKey),
        mimeType: record.mimeType,
        width: record.width,
        height: record.height,
        sizeBytes: record.sizeBytes,
      };
    } catch (err) {
      // Prevent orphan file when DB metadata registration fails
      await this.storage.delete(storageKey).catch((cleanupErr: unknown) => {
        logger.warn('Failed to clean up media file after DB error', {
          storageKey,
          error: cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr),
        });
      });
      throw err;
    }
  }

  async deleteOwnedMedia(id: string, businessId: string): Promise<void> {
    const owned = await this.mediaRepo.findByIdForBusiness(id, businessId);
    if (!owned) {
      throw new NotFoundError('رسانه موردنظر پیدا نشد.');
    }

    const result = await this.mediaRepo.deleteIfUnreferenced(id, businessId);
    if (!result.deleted) {
      throw new ConflictError('این تصویر به یک محصول یا لوگوی کسب‌وکار متصل است و قابل حذف نیست.');
    }

    if (result.storageKey) {
      await this.storage.delete(result.storageKey).catch((cleanupErr: unknown) => {
        logger.warn('Failed to delete physical media file after DB delete', {
          mediaId: id,
          storageKey: result.storageKey,
          error: cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr),
        });
      });
    }
  }

  async cleanupIfUnreferenced(id: string, businessId: string): Promise<void> {
    try {
      const result = await this.mediaRepo.deleteIfUnreferenced(id, businessId);
      if (result.deleted && result.storageKey) {
        await this.storage.delete(result.storageKey);
      }
    } catch (err: unknown) {
      logger.warn('Best-effort media cleanup skipped due to error', {
        mediaId: id,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
