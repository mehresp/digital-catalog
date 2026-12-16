import type { BuiltInCatalogThemeId, CatalogThemeMeta } from './types';

export type { BuiltInCatalogThemeId, CatalogThemeMeta };

export const DEFAULT_THEME_ID: BuiltInCatalogThemeId = 'corporate';

export const themeMetadataList: readonly CatalogThemeMeta[] = [
  {
    id: 'corporate',
    name: 'رسمی (Corporate)',
    description: 'طراحی ساختاریافته، رسمی و دقیق مناسب برندها و شرکت‌های تجاری',
  },
  {
    id: 'friendly',
    name: 'صمیمی (Friendly)',
    description: 'ظاهری گرم، نرم و خوانا مناسب فروشگاه‌ها، کافه‌ها و کسب‌وکارهای محلی',
  },
  {
    id: 'creative',
    name: 'خلاقانه (Creative)',
    description: 'چیدمان مدرن و متمایز با کنتراست بالا مناسب برندهای هنری و خاص',
  },
];

export function isValidThemeId(id: string): boolean {
  return themeMetadataList.some((theme) => theme.id === id);
}
