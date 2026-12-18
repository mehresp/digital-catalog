import { randomUUID } from 'crypto';
import fs from 'fs';
import { PrismaClient } from '@prisma/client';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { createRepositories } from './index';

if (!process.env.DATABASE_URL && fs.existsSync('.env')) {
  process.loadEnvFile('.env');
}

const prisma = new PrismaClient();
const repos = createRepositories(prisma);
const createdBusinessIds: string[] = [];

async function cleanupTestBusinesses() {
  while (createdBusinessIds.length > 0) {
    const businessId = createdBusinessIds.pop();
    if (!businessId) continue;
    await prisma.business.updateMany({
      where: { id: businessId },
      data: { logoMediaId: null },
    });
    await prisma.product.deleteMany({ where: { businessId } });
    await prisma.business.deleteMany({ where: { id: businessId } });
  }
}

afterEach(async () => {
  await cleanupTestBusinesses();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Prisma repositories integration (MySQL)', () => {
  it('creates business with settings, updates details/theme, and respects active lookup', async () => {
    const slug = `test-biz-${randomUUID().slice(0, 8)}`;
    const biz = await repos.businesses.createWithSettings({
      name: 'تست کسب‌وکار',
      slug,
    });
    createdBusinessIds.push(biz.id);

    expect(biz.isActive).toBe(true);
    expect(biz.settings?.themeId).toBe('corporate');
    expect(biz.settings?.productLayout).toBe('grid');

    const active = await repos.businesses.findActiveBySlug(slug);
    expect(active?.id).toBe(biz.id);

    const updated = await repos.businesses.update(biz.id, {
      name: 'کسب‌وکار ویرایش‌شده',
      phone: '02112345678',
    });
    expect(updated.name).toBe('کسب‌وکار ویرایش‌شده');
    expect(updated.phone).toBe('02112345678');

    const updatedSettings = await repos.businesses.updateTheme(biz.id, 'friendly');
    expect(updatedSettings.themeId).toBe('friendly');
    expect(updatedSettings.productLayout).toBe('grid');

    const updatedLayout = await repos.businesses.updateSettings(biz.id, { productLayout: 'list' });
    expect(updatedLayout.themeId).toBe('friendly');
    expect(updatedLayout.productLayout).toBe('list');
  });

  it('enforces media ownership, reference cleanup (products + logo), catalog ordering, and atomic reorder', async () => {
    const biz = await repos.businesses.createWithSettings({
      name: 'فروشگاه تست',
      slug: `test-cat-${randomUUID().slice(0, 8)}`,
    });
    createdBusinessIds.push(biz.id);

    const otherBiz = await repos.businesses.createWithSettings({
      name: 'فروشگاه دیگر',
      slug: `test-other-${randomUUID().slice(0, 8)}`,
    });
    createdBusinessIds.push(otherBiz.id);

    const mediaProd = await repos.media.create({
      businessId: biz.id,
      storageKey: `prod-${randomUUID()}.webp`,
      provider: 'local',
      mimeType: 'image/webp',
      sizeBytes: 12345,
      width: 800,
      height: 600,
    });

    const mediaLogo = await repos.media.create({
      businessId: biz.id,
      storageKey: `logo-${randomUUID()}.webp`,
      provider: 'local',
      mimeType: 'image/webp',
      sizeBytes: 5432,
      width: 400,
      height: 400,
    });

    await repos.businesses.update(biz.id, { logoMediaId: mediaLogo.id });

    // Cross-business media attachment must be rejected (IDOR guard)
    await expect(
      repos.products.create({
        businessId: otherBiz.id,
        name: 'محصول غیرمجاز',
        priceType: 'FIXED',
        priceAmount: 1000n,
        priceText: null,
        imageId: mediaProd.id,
      }),
    ).rejects.toThrow();

    const p1 = await repos.products.create({
      businessId: biz.id,
      name: 'محصول اول',
      priceType: 'FIXED',
      priceAmount: 250000n,
      priceText: null,
      imageId: mediaProd.id,
      isActive: true,
      sortOrder: 2,
    });

    const p2 = await repos.products.create({
      businessId: biz.id,
      name: 'محصول دوم',
      priceType: 'CUSTOM',
      priceAmount: null,
      priceText: 'تماس بگیرید',
      imageId: mediaProd.id,
      isActive: true,
      sortOrder: 1,
    });

    const pHidden = await repos.products.create({
      businessId: biz.id,
      name: 'محصول غیرفعال',
      priceType: 'FIXED',
      priceAmount: 0n,
      priceText: null,
      imageId: mediaProd.id,
      isActive: false,
      sortOrder: 0,
    });

    // Referenced media cannot be deleted
    const delProdMediaWhileUsed = await repos.media.deleteIfUnreferenced(mediaProd.id, biz.id);
    expect(delProdMediaWhileUsed.deleted).toBe(false);

    const delLogoWhileUsed = await repos.media.deleteIfUnreferenced(mediaLogo.id, biz.id);
    expect(delLogoWhileUsed.deleted).toBe(false);

    // Public catalog lists only active items ordered by sortOrder ASC
    const catalogBefore = await repos.products.listActiveForCatalog(biz.id);
    expect(catalogBefore.map((p) => p.id)).toEqual([p2.id, p1.id]);

    // Verify exact DB stats and sort options
    const stats = await repos.products.getStats(biz.id);
    expect(stats).toEqual({ total: 3, active: 2, outOfStock: 0 });
    const sortedByName = await repos.products.listForBusiness(biz.id, { sort: 'name' });
    expect(sortedByName.items).toHaveLength(3);
    const sortedByNewest = await repos.products.listForBusiness(biz.id, { sort: 'newest' });
    expect(sortedByNewest.items[0]?.id).toBe(pHidden.id);

    // Reorder atomically
    await repos.products.reorderInTransaction(biz.id, [
      { id: p1.id, sortOrder: 0 },
      { id: p2.id, sortOrder: 5 },
    ]);
    const catalogAfter = await repos.products.listActiveForCatalog(biz.id);
    expect(catalogAfter.map((p) => p.id)).toEqual([p1.id, p2.id]);

    // Reorder containing foreign product ID must fail atomically
    const foreignProd = await repos.products.create({
      businessId: otherBiz.id,
      name: 'محصول خارجی',
      priceType: 'FIXED',
      priceAmount: 100n,
      priceText: null,
      imageId: (
        await repos.media.create({
          businessId: otherBiz.id,
          storageKey: `other-${randomUUID()}.webp`,
          provider: 'local',
          mimeType: 'image/webp',
          sizeBytes: 1000,
          width: 100,
          height: 100,
        })
      ).id,
    });
    await expect(
      repos.products.reorderInTransaction(biz.id, [
        { id: p1.id, sortOrder: 10 },
        { id: foreignProd.id, sortOrder: 11 },
      ]),
    ).rejects.toThrow();
    const p1Reloaded = await repos.products.findByIdForBusiness(p1.id, biz.id);
    expect(p1Reloaded?.sortOrder).toBe(0);

    // Delete all referencing products then unreferenced media deletes cleanly
    await repos.products.delete(p1.id, biz.id);
    await repos.products.delete(p2.id, biz.id);
    await repos.products.delete(pHidden.id, biz.id);
    const delProdMediaNow = await repos.media.deleteIfUnreferenced(mediaProd.id, biz.id);
    expect(delProdMediaNow.deleted).toBe(true);

    // Clear logo then delete logo media
    await repos.businesses.update(biz.id, { logoMediaId: null });
    const delLogoNow = await repos.media.deleteIfUnreferenced(mediaLogo.id, biz.id);
    expect(delLogoNow.deleted).toBe(true);
  });

  it('enforces session expiry, user.isActive, atomic password reset revocation, and auth throttle', async () => {
    const biz = await repos.businesses.createWithSettings({
      name: 'تست احراز هویت',
      slug: `test-auth-${randomUUID().slice(0, 8)}`,
    });
    createdBusinessIds.push(biz.id);

    const user = await repos.users.create({
      businessId: biz.id,
      username: `admin_${randomUUID().slice(0, 8)}`,
      passwordHash: 'scrypt$16384$8$1$00$00',
    });

    const activeHash = `${randomUUID().replace(/-/g, '')}${'a'.repeat(32)}`;
    const expiredHash = `${randomUUID().replace(/-/g, '')}${'b'.repeat(32)}`;

    await repos.sessions.create({
      userId: user.id,
      tokenHash: activeHash,
      expiresAt: new Date(Date.now() + 60_000),
    });
    await repos.sessions.create({
      userId: user.id,
      tokenHash: expiredHash,
      expiresAt: new Date(Date.now() - 60_000),
    });

    expect((await repos.sessions.findActiveByTokenHash(activeHash))?.user.id).toBe(user.id);
    expect(await repos.sessions.findActiveByTokenHash(expiredHash)).toBeNull();

    // Password reset revokes all sessions atomically
    const resetResult = await repos.users.updatePasswordAndRevokeSessions(
      user.id,
      'scrypt$16384$8$1$11$11',
    );
    expect(resetResult.revokedCount).toBe(2);
    expect(await repos.sessions.findActiveByTokenHash(activeHash)).toBeNull();

    // Deactivating user invalidates new/active sessions
    await repos.sessions.create({
      userId: user.id,
      tokenHash: activeHash,
      expiresAt: new Date(Date.now() + 60_000),
    });
    const deactivated = await repos.users.setActiveAndRevokeSessions(user.id, false);
    expect(deactivated.user.isActive).toBe(false);
    expect(deactivated.revokedCount).toBe(1);
    expect(await repos.sessions.findActiveByTokenHash(activeHash)).toBeNull();

    // AuthThrottle upsert & reset
    const throttleKey = 'c'.repeat(64);
    const upserted = await repos.authThrottles.upsertAttempt({
      keyHash: throttleKey,
      attempts: 3,
      windowStartedAt: new Date(),
      blockedUntil: null,
    });
    expect(upserted.attempts).toBe(3);
    await repos.authThrottles.resetByKeyHash(throttleKey);
    expect(await repos.authThrottles.findByKeyHash(throttleKey)).toBeNull();
  });
});
