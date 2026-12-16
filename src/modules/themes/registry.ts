import { logger } from '@/infrastructure/logging/logger';
import { DEFAULT_THEME_ID } from './metadata';
import { corporateTheme } from './templates/corporate';
import { creativeTheme } from './templates/creative';
import { friendlyTheme } from './templates/friendly';
import type { CatalogThemeDefinition } from './types';

export const themeRegistry: readonly CatalogThemeDefinition[] = [
  corporateTheme,
  friendlyTheme,
  creativeTheme,
];

export function getTheme(id: string): CatalogThemeDefinition {
  const match = themeRegistry.find((theme) => theme.id === id);
  if (match) {
    return match;
  }

  logger.warn('Unknown themeId requested; falling back to default theme', {
    requestedThemeId: id,
    fallbackThemeId: DEFAULT_THEME_ID,
  });

  return corporateTheme;
}
