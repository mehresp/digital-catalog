import { describe, expect, it } from 'vitest';
import {
  normalizeNumericInput,
  toTelHref,
  validatePhone,
  validateWebsiteUrl,
} from './contact';

describe('contact and numeral validation helpers', () => {
  it('normalizes Persian and Arabic numerals and strips separators', () => {
    expect(normalizeNumericInput(' ۱٬۲۵۰٬۰۰۰ ')).toBe('1250000');
    expect(normalizeNumericInput('٠٩١٢')).toBe('0912');
    expect(normalizeNumericInput('500,000')).toBe('500000');
  });

  it('allows only http and https website URLs and rejects unsafe protocols', () => {
    expect(validateWebsiteUrl('https://example.com')).toBe('https://example.com/');
    expect(validateWebsiteUrl('http://sub.example.com/shop')).toBe('http://sub.example.com/shop');
    expect(validateWebsiteUrl('   ')).toBeNull();
    expect(validateWebsiteUrl(null)).toBeNull();

    expect(() => validateWebsiteUrl('javascript:alert(1)')).toThrow();
    expect(() => validateWebsiteUrl('data:text/html,<script>alert(1)</script>')).toThrow();
    expect(() => validateWebsiteUrl('vbscript:msgbox(1)')).toThrow();
  });

  it('validates phone numbers and converts to clean tel href', () => {
    expect(validatePhone('۰۲۱-۸۸۷۷۶۶۵۵')).toBe('۰۲۱-۸۸۷۷۶۶۵۵');
    expect(toTelHref('۰۲۱-۸۸۷۷۶۶۵۵')).toBe('tel:02188776655');
    expect(toTelHref('+98 912 345 6789')).toBe('tel:+989123456789');
    expect(() => validatePhone('<script>')).toThrow();
  });
});
