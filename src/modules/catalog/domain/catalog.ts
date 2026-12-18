import type { StockStatus } from '@/modules/products';

export type ProductDisplayLayout = 'grid' | 'list';

export const DEFAULT_PRODUCT_LAYOUT: ProductDisplayLayout = 'grid';

export interface ProductDisplayLayoutMeta {
  id: ProductDisplayLayout;
  name: string;
  englishLabel: string;
  description: string;
}

export const PRODUCT_DISPLAY_LAYOUTS: readonly ProductDisplayLayoutMeta[] = [
  {
    id: 'grid',
    name: 'نمایش شبکه‌ای (کارت‌های عمودی)',
    englishLabel: 'Grid View (Vertical Cards)',
    description: 'تصویر در بالای کارت، توضیحات در وسط و قیمت در پایین کارت',
  },
  {
    id: 'list',
    name: 'نمایش لیستی (کارت‌های افقی)',
    englishLabel: 'List View (Horizontal Cards)',
    description: 'تصویر در سمت راست و اطلاعات و قیمت محصول در سمت چپ با ارتفاع جمع‌وجور',
  },
];

export function isValidProductLayout(value: string): value is ProductDisplayLayout {
  return value === 'grid' || value === 'list';
}

export function normalizeProductLayout(value?: string | null): ProductDisplayLayout {
  return value && isValidProductLayout(value) ? value : DEFAULT_PRODUCT_LAYOUT;
}

export interface PublicProductImage {
  url: string;
  width: number;
  height: number;
}

export type PublicProductPrice =
  | {
      type: 'FIXED';
      amount: string;
      currencyLabel: 'تومان';
      text: null;
    }
  | {
      type: 'CUSTOM';
      amount: null;
      currencyLabel: null;
      text: string;
    };

export interface PublicProductViewModel {
  id: string;
  name: string;
  description: string | null;
  image: PublicProductImage;
  price: PublicProductPrice;
  stockStatus: StockStatus;
}

export interface PublicBusinessViewModel {
  name: string;
  slug: string;
  logoUrl: string | null;
  phone: string | null;
  address: string | null;
  website: string | null;
}

export interface PublicCatalogViewModel {
  business: PublicBusinessViewModel;
  themeId: string;
  productLayout: ProductDisplayLayout;
  products: PublicProductViewModel[];
}
