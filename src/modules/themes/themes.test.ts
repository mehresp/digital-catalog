import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME_ID, getTheme, isValidThemeId, themeRegistry } from './index';

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (
      entry.isFile() &&
      /\.(ts|tsx)$/.test(entry.name) &&
      !entry.name.endsWith('.test.ts')
    ) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Theme Registry and architectural boundaries', () => {
  it('registers all three initial themes and falls back safely on unknown themeId', () => {
    expect(themeRegistry.map((t) => t.id)).toEqual(['corporate', 'friendly', 'creative']);
    expect(isValidThemeId('corporate')).toBe(true);
    expect(isValidThemeId('friendly')).toBe(true);
    expect(isValidThemeId('creative')).toBe(true);
    expect(isValidThemeId('nonexistent')).toBe(false);

    expect(getTheme('friendly').id).toBe('friendly');
    expect(getTheme('unknown-theme').id).toBe(DEFAULT_THEME_ID);
  });

  it('ensures themes module never imports database, products, or authentication modules', () => {
    const themeFiles = collectTsFiles(path.resolve(__dirname));
    const forbiddenImports = [
      '@prisma/client',
      '@/infrastructure/database',
      '@/modules/products',
      '@/modules/authentication',
      '@/modules/business-settings',
    ];

    for (const file of themeFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const forbidden of forbiddenImports) {
        expect(content, `${file} must not import ${forbidden}`).not.toContain(forbidden);
      }
    }
  });

  it('ensures products module never imports themes or qr-code modules', () => {
    const productsDir = path.resolve(__dirname, '../products');
    const productFiles = collectTsFiles(productsDir);
    const forbiddenImports = ['@/modules/themes', '@/modules/qr-code', '@prisma/client'];

    for (const file of productFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const forbidden of forbiddenImports) {
        expect(content, `${file} must not import ${forbidden}`).not.toContain(forbidden);
      }
    }
  });
});
