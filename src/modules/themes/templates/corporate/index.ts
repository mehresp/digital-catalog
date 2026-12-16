import type { CatalogThemeDefinition } from '../../types';
import { CorporateCatalogView } from './CatalogView';
import { CorporatePreview } from './Preview';

export const corporateTheme: CatalogThemeDefinition = {
  id: 'corporate',
  name: 'رسمی (Corporate)',
  description: 'طراحی ساختاریافته، رسمی و دقیق مناسب برندها و شرکت‌های تجاری',
  Preview: CorporatePreview,
  Component: CorporateCatalogView,
};
