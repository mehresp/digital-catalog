import type { CreateMediaInput, MediaRecord } from './media';

export interface MediaRepository {
  findByIdForBusiness(id: string, businessId: string): Promise<MediaRecord | null>;
  findByStorageKey(storageKey: string): Promise<MediaRecord | null>;
  create(input: CreateMediaInput): Promise<MediaRecord>;
  countReferences(id: string, businessId: string): Promise<number>;
  deleteIfUnreferenced(
    id: string,
    businessId: string,
  ): Promise<{ deleted: boolean; storageKey: string | null }>;
}
