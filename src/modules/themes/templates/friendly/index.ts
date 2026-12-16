import type { CatalogThemeDefinition } from '../../types';
import { FriendlyCatalogView } from './CatalogView';
import { FriendlyPreview } from './Preview';

export const friendlyTheme: CatalogThemeDefinition = {
  id: 'friendly',
  name: 'صمیمی (Friendly)',
  description: 'ظاهری گرم، نرم و خوانا مناسب فروشگاه‌ها، کافه‌ها و کسب‌وکارهای محلی',
  Preview: FriendlyPreview,
  Component: FriendlyCatalogView,
};
