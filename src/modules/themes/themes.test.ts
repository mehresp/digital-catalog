import fs from 'fs';
import path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  isValidProductLayout,
  normalizeProductLayout,
  type PublicCatalogViewModel,
} from '@/modules/catalog';
import { DEFAULT_THEME_ID, getTheme, isValidThemeId, themeRegistry } from './index';
import {
  CATALOG_INSTAGRAM_CONFIG,
  getActiveInstagramConfig,
  isValidInstagramUrl,
} from './shared/instagram-config';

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

    expect(isValidProductLayout('grid')).toBe(true);
    expect(isValidProductLayout('list')).toBe(true);
    expect(isValidProductLayout('masonry')).toBe(false);
    expect(normalizeProductLayout('list')).toBe('list');
    expect(normalizeProductLayout('invalid')).toBe('grid');
    expect(normalizeProductLayout(null)).toBe('grid');
  });

  it('renders all three themes cleanly in both vertical grid and horizontal list layouts', () => {
    const baseCatalog: Omit<PublicCatalogViewModel, 'productLayout'> = {
      business: {
        name: 'کسب‌وکار آزمایشی',
        slug: 'test-biz',
        logoUrl: null,
        phone: '02100000000',
        address: 'تهران',
        website: 'https://example.com',
      },
      themeId: 'corporate',
      products: [
        {
          id: 'prod_1',
          name: 'محصول نمونه',
          description: 'توضیح محصول نمونه',
          image: { url: '/media/sample.webp', width: 800, height: 600 },
          price: { type: 'FIXED', amount: '250000', currencyLabel: 'تومان', text: null },
          stockStatus: 'AVAILABLE',
        },
        {
          id: 'prod_2',
          name: 'محصول سفارشی',
          description: null,
          image: { url: '/media/sample2.webp', width: 800, height: 800 },
          price: { type: 'CUSTOM', amount: null, currencyLabel: null, text: 'تماس بگیرید' },
          stockStatus: 'COMING_SOON',
        },
      ],
    };

    for (const theme of themeRegistry) {
      const gridHtml = renderToStaticMarkup(
        React.createElement(theme.Component, {
          catalog: { ...baseCatalog, productLayout: 'grid' },
        }),
      );
      expect(gridHtml).toContain('محصول نمونه');
      expect(gridHtml).toContain('تماس بگیرید');
      expect(gridHtml).toContain('aria-haspopup="dialog"');
      expect(gridHtml).toContain('اینستاگرام');
      expect(gridHtml).toContain('02100000000');
      expect(gridHtml).toContain('https://example.com');

      const listHtml = renderToStaticMarkup(
        React.createElement(theme.Component, {
          catalog: { ...baseCatalog, productLayout: 'list' },
        }),
      );
      expect(listHtml).toContain('flex-row');
      expect(listHtml).toContain('محصول نمونه');
      expect(listHtml).toContain('تماس بگیرید');

      const previewHtml = renderToStaticMarkup(React.createElement(theme.Preview));
      expect(previewHtml.length).toBeGreaterThan(0);
    }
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

  it('validates frontend-only Instagram configuration and static avatar asset', () => {
    expect(isValidInstagramUrl('https://www.instagram.com/asemandsl/')).toBe(true);
    expect(isValidInstagramUrl('https://instagram.com/asemandsl')).toBe(true);
    expect(isValidInstagramUrl('')).toBe(false);
    expect(isValidInstagramUrl('javascript:alert(1)')).toBe(false);
    expect(isValidInstagramUrl('https://example.com/asemandsl')).toBe(false);
    expect(isValidInstagramUrl('https://www.instagram.com/')).toBe(false);

    expect(CATALOG_INSTAGRAM_CONFIG.displayHandle).toBe('@asemandsl');
    expect(CATALOG_INSTAGRAM_CONFIG.url).toBe('https://www.instagram.com/asemandsl/');
    expect(CATALOG_INSTAGRAM_CONFIG.ctaLabel).toBe('مشاهده صفحه در اینستاگرام');
    expect(getActiveInstagramConfig()).toEqual(CATALOG_INSTAGRAM_CONFIG);
    expect(getActiveInstagramConfig({ ...CATALOG_INSTAGRAM_CONFIG, enabled: false })).toBeNull();
    expect(
      getActiveInstagramConfig({ ...CATALOG_INSTAGRAM_CONFIG, url: 'https://example.com/fake' }),
    ).toBeNull();

    const avatarPath = path.resolve(__dirname, '../../../public/images/instagram-asemandsl.webp');
    expect(fs.existsSync(avatarPath)).toBe(true);
    expect(fs.statSync(avatarPath).size).toBeGreaterThan(0);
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
