import type {
  BusinessRecord,
  BusinessSettingsRecord,
  BusinessWithSettings,
  CreateBusinessWithSettingsInput,
  UpdateBusinessInput,
  UpdateBusinessSettingsInput,
} from './business';

export interface BusinessRepository {
  findById(id: string): Promise<BusinessWithSettings | null>;
  findBySlug(slug: string): Promise<BusinessWithSettings | null>;
  findActiveBySlug(slug: string): Promise<BusinessWithSettings | null>;
  findActivePrimary(): Promise<BusinessWithSettings | null>;
  createWithSettings(input: CreateBusinessWithSettingsInput): Promise<BusinessWithSettings>;
  update(businessId: string, input: UpdateBusinessInput): Promise<BusinessRecord>;
  updateTheme(businessId: string, themeId: string): Promise<BusinessSettingsRecord>;
  updateSettings(
    businessId: string,
    input: UpdateBusinessSettingsInput,
  ): Promise<BusinessSettingsRecord>;
}
