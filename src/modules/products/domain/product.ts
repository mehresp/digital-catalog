import { ValidationError } from '@/shared/errors/domain-error';

export type PriceType = 'FIXED' | 'CUSTOM';
export type StockStatus = 'AVAILABLE' | 'OUT_OF_STOCK' | 'COMING_SOON';

/**
 * Matches canonical ASCII non-negative integers up to 18 digits (<= 999,999,999,999,999,999),
 * preventing signed 64-bit BigInt overflow and rejecting leading zeros like "000100".
 */
export const PRICE_AMOUNT_REGEX = /^(0|[1-9]\d{0,17})$/;

export interface ProductRecord {
  id: string;
  businessId: string;
  name: string;
  description: string | null;
  priceType: PriceType;
  priceAmount: bigint | null;
  priceText: string | null;
  imageId: string;
  stockStatus: StockStatus;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateProductInput {
  businessId: string;
  name: string;
  description?: string | null;
  priceType: PriceType;
  priceAmount: bigint | null;
  priceText: string | null;
  imageId: string;
  stockStatus?: StockStatus;
  isActive?: boolean;
  sortOrder?: number;
}

export interface UpdateProductInput {
  name?: string;
  description?: string | null;
  priceType?: PriceType;
  priceAmount?: bigint | null;
  priceText?: string | null;
  imageId?: string;
  stockStatus?: StockStatus;
  isActive?: boolean;
  sortOrder?: number;
}

export interface ReorderProductItem {
  id: string;
  sortOrder: number;
}

export type ProductSortOption = 'sortOrder' | 'newest' | 'name';

export interface ListProductsOptions {
  page?: number;
  pageSize?: number;
  sort?: ProductSortOption;
}

export interface ProductStats {
  total: number;
  active: number;
  outOfStock: number;
}

export interface PaginatedProducts {
  items: ProductRecord[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ValidatePriceInput {
  priceType: PriceType;
  priceAmount?: string | bigint | null;
  priceText?: string | null;
}

export function validateProductPrice(input: ValidatePriceInput): {
  priceAmount: bigint | null;
  priceText: string | null;
} {
  if (input.priceType === 'FIXED') {
    const rawAmount =
      typeof input.priceAmount === 'bigint'
        ? input.priceAmount.toString()
        : input.priceAmount?.trim();

    if (!rawAmount || !PRICE_AMOUNT_REGEX.test(rawAmount)) {
      throw new ValidationError(
        'برای قیمت ثابت، مبلغ صحیح و مجاز (حداکثر ۱۸ رقم به تومان) الزامی است.',
        [{ field: 'priceAmount', message: 'مبلغ نامعتبر است.' }],
      );
    }

    if (input.priceText != null && input.priceText.trim() !== '') {
      throw new ValidationError('در حالت قیمت ثابت، متن قیمت باید خالی باشد.', [
        { field: 'priceText', message: 'متن قیمت باید خالی باشد.' },
      ]);
    }

    return {
      priceAmount: BigInt(rawAmount),
      priceText: null,
    };
  }

  const trimmedText = input.priceText?.trim() ?? '';
  if (!trimmedText) {
    throw new ValidationError('برای قیمت متنی، واردکردن متن قیمت الزامی است.', [
      { field: 'priceText', message: 'متن قیمت الزامی است.' },
    ]);
  }

  if (input.priceAmount != null && String(input.priceAmount).trim() !== '') {
    throw new ValidationError('در حالت قیمت متنی، مبلغ عددی باید خالی باشد.', [
      { field: 'priceAmount', message: 'مبلغ عددی باید خالی باشد.' },
    ]);
  }

  return {
    priceAmount: null,
    priceText: trimmedText,
  };
}
