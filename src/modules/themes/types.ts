import type React from 'react';
import type { PublicCatalogViewModel } from '@/modules/catalog';

export type BuiltInCatalogThemeId = 'corporate' | 'friendly' | 'creative';
export type CatalogThemeId = BuiltInCatalogThemeId | (string & {});

export interface CatalogThemeMeta {
  id: CatalogThemeId;
  name: string;
  description: string;
}

export interface CatalogThemeProps {
  catalog: PublicCatalogViewModel;
}

export interface CatalogThemeDefinition extends CatalogThemeMeta {
  Preview: React.ComponentType;
  Component: React.ComponentType<CatalogThemeProps>;
}
