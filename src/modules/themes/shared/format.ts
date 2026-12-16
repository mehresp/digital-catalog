import type { PublicProductPrice } from '@/modules/catalog';
import { toTelHref } from '@/shared/validation/contact';

export function formatTomanPrice(amount: string): string {
  const formatted = new Intl.NumberFormat('fa-IR').format(BigInt(amount));
  return `${formatted} تومان`;
}

export function formatPublicPriceText(price: PublicProductPrice): string {
  if (price.type === 'FIXED') {
    return formatTomanPrice(price.amount);
  }
  return price.text;
}

export const STOCK_STATUS_LABELS: Record<
  'AVAILABLE' | 'OUT_OF_STOCK' | 'COMING_SOON',
  string
> = {
  AVAILABLE: 'موجود',
  OUT_OF_STOCK: 'ناموجود',
  COMING_SOON: 'به‌زودی',
};

export { toTelHref };
