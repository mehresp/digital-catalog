import type { BuiltInCatalogThemeId, CatalogThemeMeta } from './types';

export type { BuiltInCatalogThemeId, CatalogThemeMeta };

export const DEFAULT_THEME_ID: BuiltInCatalogThemeId = 'corporate';

export const themeMetadataList: readonly CatalogThemeMeta[] = [
  {
    id: 'corporate',
    name: 'فناوری تیره (Obsidian Tech)',
    description: 'رابط مدرن و آینده‌نگر با پس‌زمینه مشکی عمیق، خطوط شبکه فنی و هایلایت آبی الکتریک',
  },
  {
    id: 'friendly',
    name: 'فناوری روشن (Arctic Tech)',
    description: 'طراحی مینیمال، فوق‌شفاف و مدرن با سطوح سفید، کنتراست بالا و جزئیات آبی الکتریک',
  },
  {
    id: 'creative',
    name: 'کنتراست سایبری (Cyber Contrast)',
    description:
      'ترکیب هدر مونولیتیک تیره و ویترین روشن با نوار قیمت متمایز برای نمایش شاخص محصولات',
  },
];

export function isValidThemeId(id: string): boolean {
  return themeMetadataList.some((theme) => theme.id === id);
}
