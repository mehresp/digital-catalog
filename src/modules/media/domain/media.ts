export interface MediaRecord {
  id: string;
  businessId: string;
  storageKey: string;
  provider: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  createdAt: Date;
}

export interface CreateMediaInput {
  businessId: string;
  storageKey: string;
  provider: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
}
