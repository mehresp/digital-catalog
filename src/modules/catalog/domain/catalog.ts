import type { StockStatus } from '@/modules/products';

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
  products: PublicProductViewModel[];
}
