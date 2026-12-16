import { describe, expect, it } from 'vitest';
import { validateProductPrice } from './product';

describe('validateProductPrice', () => {
  it('accepts valid FIXED prices including zero and 18-digit amounts', () => {
    expect(
      validateProductPrice({ priceType: 'FIXED', priceAmount: '0', priceText: null }),
    ).toEqual({
      priceAmount: 0n,
      priceText: null,
    });

    expect(
      validateProductPrice({
        priceType: 'FIXED',
        priceAmount: '999999999999999999',
        priceText: '',
      }),
    ).toEqual({
      priceAmount: 999999999999999999n,
      priceText: null,
    });
  });

  it('rejects leading zeros, negative values, 19-digit BigInt overflow, and non-empty priceText in FIXED mode', () => {
    expect(() =>
      validateProductPrice({ priceType: 'FIXED', priceAmount: '000100' }),
    ).toThrow();
    expect(() =>
      validateProductPrice({ priceType: 'FIXED', priceAmount: '-5000' }),
    ).toThrow();
    expect(() =>
      validateProductPrice({ priceType: 'FIXED', priceAmount: '1000000000000000000' }),
    ).toThrow();
    expect(() =>
      validateProductPrice({ priceType: 'FIXED', priceAmount: '150000', priceText: 'توافقی' }),
    ).toThrow();
  });

  it('accepts valid CUSTOM prices and trims text', () => {
    expect(
      validateProductPrice({
        priceType: 'CUSTOM',
        priceAmount: null,
        priceText: '  برای استعلام قیمت تماس بگیرید  ',
      }),
    ).toEqual({
      priceAmount: null,
      priceText: 'برای استعلام قیمت تماس بگیرید',
    });
  });

  it('rejects empty priceText or non-null priceAmount in CUSTOM mode', () => {
    expect(() =>
      validateProductPrice({ priceType: 'CUSTOM', priceText: '   ' }),
    ).toThrow();
    expect(() =>
      validateProductPrice({
        priceType: 'CUSTOM',
        priceText: 'تماس بگیرید',
        priceAmount: '0',
      }),
    ).toThrow();
  });
});
