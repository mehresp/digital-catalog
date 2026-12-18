import { ValidationError } from '@/shared/errors/domain-error';

export const BUSINESS_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface BusinessRecord {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  phone: string | null;
  address: string | null;
  website: string | null;
  logoMediaId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BusinessSettingsRecord {
  id: string;
  businessId: string;
  themeId: string;
  productLayout: string;
  updatedAt: Date;
}

export interface BusinessWithSettings extends BusinessRecord {
  settings: BusinessSettingsRecord | null;
}

export interface CreateBusinessWithSettingsInput {
  name: string;
  slug: string;
  themeId?: string;
  productLayout?: string;
  isActive?: boolean;
  phone?: string | null;
  address?: string | null;
  website?: string | null;
}

export interface UpdateBusinessSettingsInput {
  themeId?: string;
  productLayout?: string;
}

export interface UpdateBusinessInput {
  name?: string;
  phone?: string | null;
  address?: string | null;
  website?: string | null;
  logoMediaId?: string | null;
}

export function validateSlug(slug: string): string {
  const normalized = slug.trim();
  if (normalized.length < 2 || normalized.length > 100 || !BUSINESS_SLUG_REGEX.test(normalized)) {
    throw new ValidationError(
      'شناسه آدرس (slug) باید شامل حروف کوچک انگلیسی، ارقام و خط تیره و بین ۲ تا ۱۰۰ کاراکتر باشد.',
    );
  }
  return normalized;
}
