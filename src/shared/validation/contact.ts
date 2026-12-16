import { ValidationError } from '@/shared/errors/domain-error';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const SAFE_PHONE_REGEX = /^[0-9۰-۹٠-٩+\-()\s]{3,40}$/;

/**
 * Converts Persian and Arabic-Indic numerals to ASCII 0-9.
 */
export function normalizeDigits(raw: string): string {
  let result = '';
  for (const ch of raw) {
    const persianIdx = PERSIAN_DIGITS.indexOf(ch);
    if (persianIdx !== -1) {
      result += String(persianIdx);
      continue;
    }
    const arabicIdx = ARABIC_DIGITS.indexOf(ch);
    if (arabicIdx !== -1) {
      result += String(arabicIdx);
      continue;
    }
    result += ch;
  }
  return result;
}

/**
 * Normalizes Persian/Arabic digits and strips common thousand separators/spaces.
 */
export function normalizeNumericInput(raw: string): string {
  return normalizeDigits(raw)
    .trim()
    .replace(/[,٬،\s\u200c]/g, '');
}

/**
 * Validates optional website URL allowing strictly http:// or https:// protocols.
 */
export function validateWebsiteUrl(raw: string | null | undefined): string | null {
  if (raw == null) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > 500) {
    throw new ValidationError('نشانی وب‌سایت نباید بیشتر از ۵۰۰ کاراکتر باشد.', [
      { field: 'website', message: 'طول نشانی وب‌سایت بیش از حد مجاز است.' },
    ]);
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ValidationError('نشانی وب‌سایت معتبر نیست.', [
      { field: 'website', message: 'فرمت نشانی وب‌سایت نامعتبر است.' },
    ]);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ValidationError('نشانی وب‌سایت فقط باید با پروتکل http یا https باشد.', [
      { field: 'website', message: 'پروتکل وب‌سایت مجاز نیست.' },
    ]);
  }

  return parsed.toString();
}

export function validatePhone(raw: string | null | undefined): string | null {
  if (raw == null) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > 40 || !SAFE_PHONE_REGEX.test(trimmed)) {
    throw new ValidationError('فرمت شماره تماس معتبر نیست.', [
      { field: 'phone', message: 'شماره تماس معتبر نیست.' },
    ]);
  }
  return trimmed;
}

export function toTelHref(phone: string): string {
  const ascii = normalizeDigits(phone);
  const cleaned = ascii.replace(/[^0-9+]/g, '');
  return `tel:${cleaned}`;
}
