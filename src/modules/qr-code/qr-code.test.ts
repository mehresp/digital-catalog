import { describe, expect, it } from 'vitest';
import { QrCodeService, buildCanonicalCatalogUrl } from './application/qr-code.service';

describe('QrCodeService', () => {
  const service = new QrCodeService();

  it('builds canonical catalog URL cleanly', () => {
    expect(buildCanonicalCatalogUrl('https://example.com/', 'fajr-gostar-aseman')).toBe(
      'https://example.com/c/fajr-gostar-aseman',
    );
  });

  it('generates SVG and PNG QR outputs for canonical URL', async () => {
    const url = buildCanonicalCatalogUrl('https://example.com', 'company-a');

    const svgRes = await service.generate({ url, format: 'svg' });
    expect(svgRes.contentType).toContain('image/svg+xml');
    expect(typeof svgRes.body).toBe('string');
    expect(String(svgRes.body)).toContain('<svg');

    const pngRes = await service.generate({ url, format: 'png', size: 512 });
    expect(pngRes.contentType).toBe('image/png');
    expect(Buffer.isBuffer(pngRes.body)).toBe(true);
    expect((pngRes.body as Buffer).subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  });

  it('rejects out-of-bounds PNG sizes to prevent memory exhaustion', async () => {
    await expect(
      service.generate({ url: 'https://example.com/c/a', format: 'png', size: 128 }),
    ).rejects.toThrow();
    await expect(
      service.generate({ url: 'https://example.com/c/a', format: 'png', size: 4096 }),
    ).rejects.toThrow();
  });
});
