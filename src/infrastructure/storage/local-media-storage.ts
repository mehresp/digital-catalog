import fs from 'fs/promises';
import path from 'path';
import {
  VALID_MEDIA_FILENAME_REGEX,
  type MediaStorage,
} from '@/modules/media/domain/media-storage';
import { ValidationError } from '@/shared/errors/domain-error';

export class LocalPersistentMediaStorage implements MediaStorage {
  private readonly baseDir: string;

  constructor(storagePath: string) {
    this.baseDir = path.resolve(storagePath);
  }

  private resolveSafePath(storageKey: string): string {
    if (!VALID_MEDIA_FILENAME_REGEX.test(storageKey)) {
      throw new ValidationError('نام فایل رسانه نامعتبر است.');
    }

    const resolved = path.resolve(this.baseDir, storageKey);
    const prefix = this.baseDir.endsWith(path.sep) ? this.baseDir : `${this.baseDir}${path.sep}`;
    if (!resolved.startsWith(prefix)) {
      throw new ValidationError('مسیر فایل رسانه مجاز نیست.');
    }
    return resolved;
  }

  async save(storageKey: string, data: Buffer): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    await fs.mkdir(this.baseDir, { recursive: true });
    await fs.writeFile(targetPath, data, { flag: 'wx' });
  }

  async read(storageKey: string): Promise<Buffer | null> {
    if (!VALID_MEDIA_FILENAME_REGEX.test(storageKey)) {
      return null;
    }

    const targetPath = this.resolveSafePath(storageKey);
    try {
      return await fs.readFile(targetPath);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }
      throw err;
    }
  }

  async delete(storageKey: string): Promise<void> {
    if (!VALID_MEDIA_FILENAME_REGEX.test(storageKey)) {
      return;
    }
    const targetPath = this.resolveSafePath(storageKey);
    try {
      await fs.unlink(targetPath);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err;
      }
    }
  }

  getPublicUrl(storageKey: string): string {
    return `/media/${storageKey}`;
  }
}
