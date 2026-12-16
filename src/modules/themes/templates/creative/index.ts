import type { CatalogThemeDefinition } from '../../types';
import { CreativeCatalogView } from './CatalogView';
import { CreativePreview } from './Preview';

export const creativeTheme: CatalogThemeDefinition = {
  id: 'creative',
  name: 'خلاقانه (Creative)',
  description: 'چیدمان مدرن و متمایز با کنتراست بالا مناسب برندهای هنری و خاص',
  Preview: CreativePreview,
  Component: CreativeCatalogView,
};
