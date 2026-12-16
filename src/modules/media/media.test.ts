import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { VALID_MEDIA_FILENAME_REGEX, detectImageFormatByMagicBytes } from './domain/media-storage';
import { SharpImageProcessor } from './infrastructure/sharp-image-processor';

describe('media magic bytes, filename guard, and Sharp processor', () => {
  it('detects JPEG, PNG, and WebP magic bytes and rejects SVG/HTML/arbitrary payloads', () => {
    expect(
      detectImageFormatByMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])),
    ).toBe('jpeg');
    expect(
      detectImageFormatByMagicBytes(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
      ),
    ).toBe('png');
    expect(detectImageFormatByMagicBytes(Buffer.from('RIFF1234WEBP', 'ascii'))).toBe('webp');

    expect(
      detectImageFormatByMagicBytes(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')),
    ).toBeNull();
    expect(
      detectImageFormatByMagicBytes(Buffer.from('<html><script>alert(1)</script></html>')),
    ).toBeNull();
  });

  it('rejects path traversal filenames and enforces strict .webp format', () => {
    expect(VALID_MEDIA_FILENAME_REGEX.test('550e8400-e29b-41d4-a716-446655440000.webp')).toBe(true);
    expect(VALID_MEDIA_FILENAME_REGEX.test('../secret.webp')).toBe(false);
    expect(VALID_MEDIA_FILENAME_REGEX.test('nested/file.webp')).toBe(false);
    expect(VALID_MEDIA_FILENAME_REGEX.test('file.svg')).toBe(false);
  });

  it('resizes wide image with Sharp preserving aspect ratio (no square crop) and outputs WebP', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 1600,
        height: 900,
        channels: 3,
        background: { r: 24, g: 120, b: 200 },
      },
    })
      .png()
      .toBuffer();

    const processor = new SharpImageProcessor();
    const processed = await processor.process(pngBuffer);

    expect(processed.mimeType).toBe('image/webp');
    expect(processed.width).toBe(1200);
    expect(processed.height).toBe(675); // Aspect ratio 16:9 preserved (not cropped to 1200x1200)
    expect(detectImageFormatByMagicBytes(processed.buffer)).toBe('webp');
  });

  it('rejects corrupt non-image buffer in SharpImageProcessor', async () => {
    const processor = new SharpImageProcessor();
    await expect(processor.process(Buffer.from('not-an-image-at-all'))).rejects.toThrow();
  });
});
