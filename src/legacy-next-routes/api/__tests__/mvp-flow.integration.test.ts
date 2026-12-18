import { randomUUID } from 'crypto';
import fs from 'fs';
import fsPromises from 'fs/promises';
import os from 'os';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GET as getSessionRoute } from '@/legacy-next-routes/api/admin/auth/session/route';
import { POST as loginRoute } from '@/legacy-next-routes/api/admin/auth/login/route';
import { POST as logoutRoute } from '@/legacy-next-routes/api/admin/auth/logout/route';
import { DELETE as deleteMediaRoute } from '@/legacy-next-routes/api/admin/media/[id]/route';
import { POST as uploadMediaRoute } from '@/legacy-next-routes/api/admin/media/route';
import {
  DELETE as deleteProductRoute,
  GET as getProductRoute,
  PATCH as patchProductRoute,
} from '@/legacy-next-routes/api/admin/products/[id]/route';
import { PATCH as reorderProductsRoute } from '@/legacy-next-routes/api/admin/products/reorder/route';
import {
  GET as listProductsRoute,
  POST as createProductRoute,
} from '@/legacy-next-routes/api/admin/products/route';
import { GET as getQrCodeRoute } from '@/legacy-next-routes/api/admin/qr-code/route';
import {
  GET as getSettingsRoute,
  PATCH as patchSettingsRoute,
} from '@/legacy-next-routes/api/admin/settings/route';
import { GET as getHealthRoute } from '@/legacy-next-routes/api/health/route';
import { GET as getPublicCatalogRoute } from '@/legacy-next-routes/api/public/catalog/[slug]/route';
import { GET as serveMediaRoute } from '@/legacy-next-routes/media/[filename]/route';
import { createRepositories } from '@/infrastructure/database/repositories';
import { resetEnvCacheForTest } from '@/shared/config/env';
import { hmacSha256Hex } from '@/shared/security/hmac';
import { hashPassword } from '@/shared/security/password';

if (!process.env.DATABASE_URL && fs.existsSync('.env')) {
  process.loadEnvFile('.env');
}

const APP_URL = 'http://localhost:3000';
const prisma = new PrismaClient();
const repos = createRepositories(prisma);

let tempMediaDir = '';
let testBusinessId = '';
let testBusinessSlug = '';
let testUsername = '';
const testPassword = 'IntegrationPass#2026!';
let originalMediaPath: string | undefined;
let originalAppUrl: string | undefined;

function extractSetCookieValue(response: Response): string {
  const setCookie = response.headers.get('set-cookie') ?? '';
  const match = setCookie.match(/dc_session=([^;]+)/);
  if (!match?.[1]) {
    throw new Error(`Expected dc_session cookie in header: ${setCookie}`);
  }
  return `dc_session=${match[1]}`;
}

describe('MVP full HTTP route handler flow (live MySQL + Sharp + local media)', () => {
  beforeAll(async () => {
    tempMediaDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'dc-mvp-test-'));
    originalMediaPath = process.env.MEDIA_STORAGE_PATH;
    originalAppUrl = process.env.APP_URL;
    process.env.MEDIA_STORAGE_PATH = tempMediaDir;
    process.env.APP_URL = APP_URL;
    resetEnvCacheForTest();

    testBusinessSlug = `e2e-biz-${randomUUID().slice(0, 8)}`;
    testUsername = `e2e_admin_${randomUUID().slice(0, 8)}`;

    const biz = await repos.businesses.createWithSettings({
      name: 'فروشگاه آزمایشی یکپارچه',
      slug: testBusinessSlug,
    });
    testBusinessId = biz.id;

    await repos.users.create({
      businessId: biz.id,
      username: testUsername,
      passwordHash: await hashPassword(testPassword),
    });
  });

  afterAll(async () => {
    if (testBusinessId) {
      await prisma.business.updateMany({
        where: { id: testBusinessId },
        data: { logoMediaId: null },
      });
      await prisma.product.deleteMany({ where: { businessId: testBusinessId } });
      await prisma.business.deleteMany({ where: { id: testBusinessId } });
    }

    const secret = process.env.SESSION_SECRET ?? '';
    if (secret && testUsername) {
      await repos.authThrottles.resetByKeyHash(
        hmacSha256Hex(secret, `login:ip-user:direct:${testUsername.toLowerCase()}`),
      );
      await repos.authThrottles.resetByKeyHash(
        hmacSha256Hex(secret, `login:user:${testUsername.toLowerCase()}`),
      );
      await repos.authThrottles.resetByKeyHash(
        hmacSha256Hex(secret, `login:ip-user:direct:${`other_${testUsername}`.toLowerCase()}`),
      );
    }

    if (originalMediaPath !== undefined) {
      process.env.MEDIA_STORAGE_PATH = originalMediaPath;
    }
    if (originalAppUrl !== undefined) {
      process.env.APP_URL = originalAppUrl;
    }
    resetEnvCacheForTest();

    if (tempMediaDir) {
      await fsPromises.rm(tempMediaDir, { recursive: true, force: true });
    }
    await prisma.$disconnect();
  });

  it('executes complete auth, rate limit, CSRF, media, product CRUD, settings, catalog, QR, and logout flow', async () => {
    // 0. Healthcheck verifies live database readiness
    const healthRes = await getHealthRoute();
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as { data: { status: string; database: string } };
    expect(healthJson.data).toEqual({ status: 'ok', database: 'ok' });

    // 1. Unauthenticated admin call -> 401
    const unauthRes = await listProductsRoute(new Request(`${APP_URL}/api/admin/products`));
    expect(unauthRes.status).toBe(401);

    // 2. Rate limiting after 5 consecutive failed logins
    const throttledUsername = `other_${testUsername}`;
    for (let i = 0; i < 5; i += 1) {
      const failRes = await loginRoute(
        new Request(`${APP_URL}/api/admin/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', origin: APP_URL },
          body: JSON.stringify({ username: throttledUsername, password: 'WrongPassword123!' }),
        }),
      );
      expect(failRes.status).toBe(401);
    }
    const blockedRes = await loginRoute(
      new Request(`${APP_URL}/api/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', origin: APP_URL },
        body: JSON.stringify({ username: throttledUsername, password: 'WrongPassword123!' }),
      }),
    );
    expect(blockedRes.status).toBe(429);
    expect(Number(blockedRes.headers.get('Retry-After'))).toBeGreaterThan(0);

    // 3. Valid login -> sets HttpOnly cookie + returns csrfToken
    const loginRes = await loginRoute(
      new Request(`${APP_URL}/api/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', origin: APP_URL },
        body: JSON.stringify({ username: testUsername, password: testPassword }),
      }),
    );
    expect(loginRes.status).toBe(200);
    const cookieHeader = extractSetCookieValue(loginRes);
    const loginJson = (await loginRes.json()) as {
      data: { user: { username: string }; csrfToken: string };
    };
    const csrfToken = loginJson.data.csrfToken;
    expect(loginJson.data.user.username).toBe(testUsername);
    expect(csrfToken).toMatch(/^[0-9a-f]{64}$/);

    // 4. Session check
    const sessionRes = await getSessionRoute(
      new Request(`${APP_URL}/api/admin/auth/session`, {
        headers: { cookie: cookieHeader },
      }),
    );
    expect(sessionRes.status).toBe(200);

    // 5. CSRF & Origin enforcement
    const missingCsrfRes = await createProductRoute(
      new Request(`${APP_URL}/api/admin/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: cookieHeader,
          origin: APP_URL,
        },
        body: JSON.stringify({ name: 'test' }),
      }),
    );
    expect(missingCsrfRes.status).toBe(403);

    const foreignOriginRes = await createProductRoute(
      new Request(`${APP_URL}/api/admin/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: cookieHeader,
          origin: 'https://evil.example.com',
          'x-csrf-token': csrfToken,
        },
        body: JSON.stringify({ name: 'test' }),
      }),
    );
    expect(foreignOriginRes.status).toBe(403);

    // 6. Media upload (reject SVG -> 415, accept PNG -> 201, serve /media/[filename] -> 200)
    const svgForm = new FormData();
    svgForm.append('file', new File(['<svg></svg>'], 'bad.svg', { type: 'image/svg+xml' }));
    const svgRes = await uploadMediaRoute(
      new Request(`${APP_URL}/api/admin/media`, {
        method: 'POST',
        headers: { cookie: cookieHeader, origin: APP_URL, 'x-csrf-token': csrfToken },
        body: svgForm,
      }),
    );
    expect(svgRes.status).toBe(415);

    const samplePng = await sharp({
      create: { width: 800, height: 600, channels: 3, background: { r: 40, g: 90, b: 140 } },
    })
      .png()
      .toBuffer();
    const pngForm = new FormData();
    pngForm.append(
      'file',
      new File([new Uint8Array(samplePng)], 'photo.png', { type: 'image/png' }),
    );
    const uploadRes = await uploadMediaRoute(
      new Request(`${APP_URL}/api/admin/media`, {
        method: 'POST',
        headers: { cookie: cookieHeader, origin: APP_URL, 'x-csrf-token': csrfToken },
        body: pngForm,
      }),
    );
    expect(uploadRes.status).toBe(201);
    const uploadJson = (await uploadRes.json()) as {
      data: { id: string; url: string; width: number; height: number };
    };
    expect(uploadJson.data.width).toBe(800);
    expect(uploadJson.data.height).toBe(600);
    const filename = uploadJson.data.url.replace('/media/', '');

    const serveRes = await serveMediaRoute(new Request(`${APP_URL}${uploadJson.data.url}`), {
      params: Promise.resolve({ filename }),
    });
    expect(serveRes.status).toBe(200);
    expect(serveRes.headers.get('Content-Type')).toBe('image/webp');
    expect(serveRes.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const traversalRes = await serveMediaRoute(new Request(`${APP_URL}/media/..%2Fsecret.webp`), {
      params: Promise.resolve({ filename: '../secret.webp' }),
    });
    expect(traversalRes.status).toBe(404);

    // 7. Create FIXED & CUSTOM products
    const pFixedRes = await createProductRoute(
      new Request(`${APP_URL}/api/admin/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: cookieHeader,
          origin: APP_URL,
          'x-csrf-token': csrfToken,
        },
        body: JSON.stringify({
          name: 'محصول اول',
          priceType: 'FIXED',
          priceAmount: '1250000',
          priceText: null,
          imageId: uploadJson.data.id,
          stockStatus: 'AVAILABLE',
          isActive: true,
          sortOrder: 2,
        }),
      }),
    );
    expect(pFixedRes.status).toBe(201);
    const pFixed = (await pFixedRes.json()) as { data: { id: string } };

    const pCustomRes = await createProductRoute(
      new Request(`${APP_URL}/api/admin/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: cookieHeader,
          origin: APP_URL,
          'x-csrf-token': csrfToken,
        },
        body: JSON.stringify({
          name: 'محصول دوم',
          priceType: 'CUSTOM',
          priceAmount: null,
          priceText: 'تماس بگیرید',
          imageId: uploadJson.data.id,
          stockStatus: 'COMING_SOON',
          isActive: true,
          sortOrder: 1,
        }),
      }),
    );
    expect(pCustomRes.status).toBe(201);
    const pCustom = (await pCustomRes.json()) as { data: { id: string } };

    // Media in use cannot be deleted -> 409
    const conflictDelMedia = await deleteMediaRoute(
      new Request(`${APP_URL}/api/admin/media/${uploadJson.data.id}`, {
        method: 'DELETE',
        headers: { cookie: cookieHeader, origin: APP_URL, 'x-csrf-token': csrfToken },
      }),
      { params: Promise.resolve({ id: uploadJson.data.id }) },
    );
    expect(conflictDelMedia.status).toBe(409);

    // 8. Reorder & verify public catalog hides admin fields
    const reorderRes = await reorderProductsRoute(
      new Request(`${APP_URL}/api/admin/products/reorder`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          cookie: cookieHeader,
          origin: APP_URL,
          'x-csrf-token': csrfToken,
        },
        body: JSON.stringify({
          items: [
            { id: pFixed.data.id, sortOrder: 0 },
            { id: pCustom.data.id, sortOrder: 1 },
          ],
        }),
      }),
    );
    expect(reorderRes.status).toBe(200);

    // Update settings theme + productLayout + phone (and reject invalid productLayout -> 422)
    const invalidLayoutRes = await patchSettingsRoute(
      new Request(`${APP_URL}/api/admin/settings`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          cookie: cookieHeader,
          origin: APP_URL,
          'x-csrf-token': csrfToken,
        },
        body: JSON.stringify({ productLayout: 'masonry' }),
      }),
    );
    expect(invalidLayoutRes.status).toBe(422);

    const patchSettingsRes = await patchSettingsRoute(
      new Request(`${APP_URL}/api/admin/settings`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          cookie: cookieHeader,
          origin: APP_URL,
          'x-csrf-token': csrfToken,
        },
        body: JSON.stringify({
          themeId: 'friendly',
          productLayout: 'list',
          phone: '02188776655',
          website: 'https://example.com',
        }),
      }),
    );
    expect(patchSettingsRes.status).toBe(200);

    const getSettingsRes = await getSettingsRoute(
      new Request(`${APP_URL}/api/admin/settings`, { headers: { cookie: cookieHeader } }),
    );
    expect(getSettingsRes.status).toBe(200);
    const getSettingsJson = (await getSettingsRes.json()) as {
      data: { productLayout: string; availableProductLayouts: Array<{ id: string }> };
    };
    expect(getSettingsJson.data.productLayout).toBe('list');
    expect(getSettingsJson.data.availableProductLayouts.map((l) => l.id)).toEqual(['grid', 'list']);

    const publicCatalogRes = await getPublicCatalogRoute(
      new Request(`${APP_URL}/api/public/catalog/${testBusinessSlug}`),
      { params: Promise.resolve({ slug: testBusinessSlug }) },
    );
    expect(publicCatalogRes.status).toBe(200);
    const catalogJson = (await publicCatalogRes.json()) as {
      data: {
        themeId: string;
        productLayout: string;
        products: Array<Record<string, unknown>>;
      };
    };
    expect(catalogJson.data.themeId).toBe('friendly');
    expect(catalogJson.data.productLayout).toBe('list');
    expect(catalogJson.data.products).toHaveLength(2);
    expect(catalogJson.data.products[0]?.id).toBe(pFixed.data.id);
    expect(catalogJson.data.products[0]).not.toHaveProperty('isActive');
    expect(catalogJson.data.products[0]).not.toHaveProperty('businessId');

    // Update product & verify
    const patchProdRes = await patchProductRoute(
      new Request(`${APP_URL}/api/admin/products/${pFixed.data.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          cookie: cookieHeader,
          origin: APP_URL,
          'x-csrf-token': csrfToken,
        },
        body: JSON.stringify({ priceAmount: '1500000' }),
      }),
      { params: Promise.resolve({ id: pFixed.data.id }) },
    );
    expect(patchProdRes.status).toBe(200);

    const getProdRes = await getProductRoute(
      new Request(`${APP_URL}/api/admin/products/${pFixed.data.id}`, {
        headers: { cookie: cookieHeader },
      }),
      { params: Promise.resolve({ id: pFixed.data.id }) },
    );
    expect(getProdRes.status).toBe(200);

    // 9. QR Code endpoint
    const qrRes = await getQrCodeRoute(
      new Request(`${APP_URL}/api/admin/qr-code?format=svg`, {
        headers: { cookie: cookieHeader },
      }),
    );
    expect(qrRes.status).toBe(200);
    expect(await qrRes.text()).toContain('<svg');

    // 10. Delete both products -> unreferenced media cleaned up automatically
    expect(
      (
        await deleteProductRoute(
          new Request(`${APP_URL}/api/admin/products/${pFixed.data.id}`, {
            method: 'DELETE',
            headers: { cookie: cookieHeader, origin: APP_URL, 'x-csrf-token': csrfToken },
          }),
          { params: Promise.resolve({ id: pFixed.data.id }) },
        )
      ).status,
    ).toBe(204);
    expect(
      (
        await deleteProductRoute(
          new Request(`${APP_URL}/api/admin/products/${pCustom.data.id}`, {
            method: 'DELETE',
            headers: { cookie: cookieHeader, origin: APP_URL, 'x-csrf-token': csrfToken },
          }),
          { params: Promise.resolve({ id: pCustom.data.id }) },
        )
      ).status,
    ).toBe(204);

    // File should be gone after last product deleted
    const afterCleanupServe = await serveMediaRoute(
      new Request(`${APP_URL}${uploadJson.data.url}`),
      { params: Promise.resolve({ filename }) },
    );
    expect(afterCleanupServe.status).toBe(404);

    // 11. Logout revokes session -> subsequent session check fails with 401
    const logoutRes = await logoutRoute(
      new Request(`${APP_URL}/api/admin/auth/logout`, {
        method: 'POST',
        headers: { cookie: cookieHeader, origin: APP_URL, 'x-csrf-token': csrfToken },
      }),
    );
    expect(logoutRes.status).toBe(204);

    const postLogoutRes = await getSessionRoute(
      new Request(`${APP_URL}/api/admin/auth/session`, {
        headers: { cookie: cookieHeader },
      }),
    );
    expect(postLogoutRes.status).toBe(401);
  });
});
