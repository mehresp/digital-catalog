import { execFileSync } from 'child_process';
import { randomBytes } from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT_DIR = path.resolve(__dirname, '..');
const DEPLOYMENT_DIR = path.join(ROOT_DIR, 'deployment');
const MYSQL_CONTAINER = 'digital-catalog-mysql';
const MYSQL_NETWORK = 'digital-catalog_default';
const APACHE_IMAGE = 'phpmyadmin:latest';
const MYSQL_ROOT_PASS = 'local_root_password';
const MYSQL_USER = 'catalog_user';
const MYSQL_PASS = 'local_dev_password';

function execMysqlRoot(sql: string, stdinSql?: string): string {
  const args = ['exec'];
  if (stdinSql !== undefined) {
    args.push('-i');
  }
  args.push(MYSQL_CONTAINER, 'mysql', `-uroot`, `-p${MYSQL_ROOT_PASS}`);
  if (stdinSql === undefined) {
    args.push('-e', sql);
  } else {
    args.push(sql);
  }
  return execFileSync('docker', args, {
    input: stdinSql,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  });
}

function chmodRecursive(targetPath: string, dirMode: number, fileMode: number): void {
  const stat = fs.statSync(targetPath);
  if (stat.isDirectory()) {
    fs.chmodSync(targetPath, dirMode);
    for (const entry of fs.readdirSync(targetPath)) {
      chmodRecursive(path.join(targetPath, entry), dirMode, fileMode);
    }
  } else {
    fs.chmodSync(targetPath, fileMode);
  }
}

function extractCookieValue(setCookieHeader: string | null): string {
  if (!setCookieHeader) {
    throw new Error('Missing Set-Cookie header');
  }
  const match = setCookieHeader.match(/dc_session=([^;]+)/);
  if (!match?.[1]) {
    throw new Error(`dc_session missing in Set-Cookie: ${setCookieHeader}`);
  }
  return `dc_session=${match[1]}`;
}

async function waitForApacheReady(baseUrl: string): Promise<void> {
  const deadline = Date.now() + 20_000;
  let lastErr: unknown;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.status === 200 || res.status === 503) {
        return;
      }
    } catch (err) {
      lastErr = err;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Apache container did not become ready at ${baseUrl}: ${String(lastErr)}`);
}

describe('cPanel Apache + PHP + MySQL end-to-end deployment parity', () => {
  const suffix = randomBytes(4).toString('hex');
  const dbName = `dc_cpanel_e2e_${suffix}`;
  const containerName = `dc-cpanel-apache-e2e-${suffix}`;
  const stageRoot = path.join(os.tmpdir(), `dc-cpanel-e2e-${suffix}`);
  const publicHtmlDir = path.join(stageRoot, 'public_html');
  const apacheConfFile = path.join(stageRoot, 'zz-dc-e2e.conf');
  const phpUploadIniFile = path.join(stageRoot, 'zz-dc-uploads.ini');
  const installToken = `setup-tok-${randomBytes(12).toString('hex')}`;
  const sessionSecret = randomBytes(32).toString('hex');
  let baseUrl = '';

  beforeAll(async () => {
    // 1. Create isolated temporary MySQL schema and import deployment/database/install.sql
    execMysqlRoot(
      `CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; GRANT ALL PRIVILEGES ON \`${dbName}\`.* TO '${MYSQL_USER}'@'%'; FLUSH PRIVILEGES;`,
    );
    const installSql = fs.readFileSync(
      path.join(DEPLOYMENT_DIR, 'database', 'install.sql'),
      'utf8',
    );
    // Simulate cPanel phpMyAdmin Import with "Enable foreign key checks" checked:
    // disallow SET FOREIGN_KEY_CHECKS = 0 and execute every SQL statement sequentially
    // with FOREIGN_KEY_CHECKS = 1 enforced per statement.
    expect(installSql).not.toMatch(/FOREIGN_KEY_CHECKS\s*=\s*0/i);
    const statements = installSql
      .replace(/^\s*--.*$/gm, '')
      .split(';')
      .map((stmt) => stmt.trim())
      .filter((stmt) => stmt.length > 0);
    for (const stmt of statements) {
      execMysqlRoot(dbName, `SET FOREIGN_KEY_CHECKS = 1;\n${stmt};`);
    }

    // 2. Stage realistic cPanel public_html layout from deployment/
    fs.mkdirSync(publicHtmlDir, { recursive: true });
    fs.cpSync(path.join(DEPLOYMENT_DIR, 'dist'), publicHtmlDir, { recursive: true });
    fs.copyFileSync(path.join(DEPLOYMENT_DIR, '.htaccess'), path.join(publicHtmlDir, '.htaccess'));
    fs.cpSync(path.join(DEPLOYMENT_DIR, 'backend'), path.join(publicHtmlDir, 'backend'), {
      recursive: true,
      filter: (src) => {
        const base = path.basename(src);
        return base !== '.env' && base !== '.installed.lock' && !base.endsWith('.webp');
      },
    });
    // Also place a sample hidden file to verify dotfile block rule
    fs.writeFileSync(path.join(publicHtmlDir, '.secret-test'), 'TOP_SECRET', 'utf8');
    fs.mkdirSync(path.join(publicHtmlDir, '.well-known'), { recursive: true });
    fs.writeFileSync(path.join(publicHtmlDir, '.well-known', 'acme-check'), 'ok', 'utf8');

    chmodRecursive(stageRoot, 0o755, 0o644);
    chmodRecursive(path.join(publicHtmlDir, 'backend', 'storage'), 0o777, 0o666);

    fs.writeFileSync(
      apacheConfFile,
      `ServerName localhost\n<Directory /var/www/html>\n  Options -Indexes +FollowSymLinks\n  AllowOverride All\n  Require all granted\n</Directory>\n`,
      'utf8',
    );
    fs.writeFileSync(
      phpUploadIniFile,
      `upload_max_filesize = 10M\npost_max_size = 12M\nmemory_limit = 256M\n`,
      'utf8',
    );

    // 3. Start Apache 2.4 + PHP 8.3 container attached to digital-catalog MySQL Docker network
    execFileSync(
      'docker',
      [
        'run',
        '-d',
        '--name',
        containerName,
        '--network',
        MYSQL_NETWORK,
        '-p',
        '127.0.0.1:0:80',
        '-v',
        `${publicHtmlDir}:/var/www/html`,
        '-v',
        `${apacheConfFile}:/etc/apache2/conf-enabled/zz-dc-e2e.conf:ro`,
        '-v',
        `${phpUploadIniFile}:/usr/local/etc/php/conf.d/zz-dc-uploads.ini:ro`,
        '--entrypoint',
        'sh',
        APACHE_IMAGE,
        '-c',
        'a2enmod rewrite headers >/dev/null 2>&1 && exec apache2-foreground',
      ],
      { encoding: 'utf8' },
    );

    const portOutput = execFileSync('docker', ['port', containerName, '80/tcp'], {
      encoding: 'utf8',
    }).trim();
    const portMatch = portOutput.match(/:(\d+)$/m);
    if (!portMatch?.[1]) {
      throw new Error(`Could not resolve bound localhost port from docker port: ${portOutput}`);
    }
    baseUrl = `http://127.0.0.1:${portMatch[1]}`;

    // Write backend/.env pointing to live baseUrl and temp DB
    const envContent = [
      'APP_ENV=production',
      `APP_URL="${baseUrl}"`,
      `DB_HOST="${MYSQL_CONTAINER}"`,
      'DB_PORT="3306"',
      `DB_NAME="${dbName}"`,
      `DB_USER="${MYSQL_USER}"`,
      `DB_PASS="${MYSQL_PASS}"`,
      `SESSION_SECRET="${sessionSecret}"`,
      'TRUST_PROXY="false"',
      'MEDIA_STORAGE_PATH="./storage/media"',
      'MAX_UPLOAD_BYTES="5242880"',
      `INSTALL_TOKEN="${installToken}"`,
      'LOG_LEVEL="info"',
    ].join('\n');
    const backendEnvPath = path.join(publicHtmlDir, 'backend', '.env');
    fs.writeFileSync(backendEnvPath, envContent, 'utf8');
    fs.chmodSync(backendEnvPath, 0o644);

    await waitForApacheReady(baseUrl);
  }, 60_000);

  afterAll(() => {
    try {
      execFileSync('docker', ['rm', '-f', containerName], { stdio: 'ignore' });
    } catch {
      // ignore cleanup errors
    }
    try {
      execMysqlRoot(`DROP DATABASE IF EXISTS \`${dbName}\`;`);
    } catch {
      // ignore cleanup errors
    }
    fs.rmSync(stageRoot, { recursive: true, force: true });
  });

  it('creates all 7 tables and 7 foreign keys cleanly on an empty database with FOREIGN_KEY_CHECKS = 1', () => {
    const tablesRaw = execMysqlRoot(
      `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = '${dbName}' ORDER BY TABLE_NAME;`,
    );
    const tables = tablesRaw
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .map((line) => line.trim());
    expect(tables).toEqual([
      'auth_throttles',
      'business_settings',
      'businesses',
      'media',
      'products',
      'sessions',
      'users',
    ]);

    const fksRaw = execMysqlRoot(
      `SELECT rc.CONSTRAINT_NAME, rc.TABLE_NAME, kcu.COLUMN_NAME, rc.REFERENCED_TABLE_NAME, kcu.REFERENCED_COLUMN_NAME, rc.DELETE_RULE, rc.UPDATE_RULE
       FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc
       JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
         ON rc.CONSTRAINT_SCHEMA = kcu.CONSTRAINT_SCHEMA
        AND rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
       WHERE rc.CONSTRAINT_SCHEMA = '${dbName}'
       ORDER BY rc.CONSTRAINT_NAME;`,
    );
    const fks = fksRaw
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .map((line) => line.trim());
    expect(fks).toEqual([
      'business_settings_businessId_fkey\tbusiness_settings\tbusinessId\tbusinesses\tid\tCASCADE\tCASCADE',
      'businesses_logoMediaId_fkey\tbusinesses\tlogoMediaId\tmedia\tid\tRESTRICT\tCASCADE',
      'media_businessId_fkey\tmedia\tbusinessId\tbusinesses\tid\tCASCADE\tCASCADE',
      'products_businessId_fkey\tproducts\tbusinessId\tbusinesses\tid\tCASCADE\tCASCADE',
      'products_imageId_fkey\tproducts\timageId\tmedia\tid\tRESTRICT\tCASCADE',
      'sessions_userId_fkey\tsessions\tuserId\tusers\tid\tCASCADE\tCASCADE',
      'users_businessId_fkey\tusers\tbusinessId\tbusinesses\tid\tCASCADE\tCASCADE',
    ]);
  });

  it('verifies .htaccess security rules, static routing on F5 refresh, setup.php guards, full CRUD APIs, QR, cleanup CLI, and logout', async () => {
    // 1. Apache .htaccess security protections, cPanel AllowOverride safety (zero Options directives), & headers
    for (const htaccessRel of ['.htaccess', path.join('backend', '.htaccess')]) {
      const htaccessText = fs.readFileSync(path.join(DEPLOYMENT_DIR, htaccessRel), 'utf8');
      expect(htaccessText).not.toMatch(/^\s*Options\b/im);
    }

    for (const blockedPath of [
      '/.secret-test',
      '/backend',
      '/backend/',
      '/backend/.env',
      '/backend/config/bootstrap.php',
      '/backend/src/Shared/Config/AppConfig.php',
      '/backend/storage/media/',
      '/backend/cli/maintenance-cleanup.php',
    ]) {
      const res = await fetch(`${baseUrl}${blockedPath}`);
      expect(res.status, `Expected 403 on blocked path ${blockedPath}`).toBe(403);
    }

    const wellKnownRes = await fetch(`${baseUrl}/.well-known/acme-check`);
    expect(wellKnownRes.status).toBe(200);
    expect(await wellKnownRes.text()).toBe('ok');

    // 2. Static routes, security headers, and dynamic route F5 direct refresh (zero 404s)
    for (const pagePath of [
      '/',
      '/c/demo-preview',
      '/admin',
      '/admin/login',
      '/admin/dashboard',
      '/admin/products',
      '/admin/products?page=2',
      '/admin/products/new',
      '/admin/products/cm9test123/edit',
      '/admin/settings',
    ]) {
      const res = await fetch(`${baseUrl}${pagePath}`);
      expect(res.status, `Expected 200 HTML for ${pagePath}`).toBe(200);
      const html = await res.text();
      expect(html).toContain('lang="fa"');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('x-frame-options')).toBe('DENY');
      expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
      expect(res.headers.get('x-powered-by')).toBeNull();
    }

    const unknownPageRes = await fetch(`${baseUrl}/non-existent-route-xyz`);
    expect(unknownPageRes.status).toBe(404);
    expect(await unknownPageRes.text()).toContain('۴۰۴');

    // 3. Healthcheck & pre-setup primary business check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.status).toBe(200);
    expect(await healthRes.json()).toEqual({ data: { status: 'ok', database: 'ok' } });

    const prePrimaryRes = await fetch(`${baseUrl}/api/public/primary-business`);
    expect(prePrimaryRes.status).toBe(200);
    expect(await prePrimaryRes.json()).toEqual({ data: { slug: null } });

    // 4. setup.php guards: GET -> wrong tokens -> 429 throttle -> valid bootstrap -> permanent lock
    const setupGetHtmlRes = await fetch(`${baseUrl}/setup.php`);
    expect(setupGetHtmlRes.status).toBe(200);
    expect(await setupGetHtmlRes.text()).toContain('راه‌اندازی اولیه کاتالوگ دیجیتال');

    const setupGetJsonRes = await fetch(`${baseUrl}/setup.php`, {
      headers: { Accept: 'application/json' },
    });
    expect(setupGetJsonRes.status).toBe(200);

    for (let i = 0; i < 5; i += 1) {
      const badTokenRes = await fetch(`${baseUrl}/setup.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: baseUrl,
        },
        body: JSON.stringify({ installToken: 'wrong-token-attempt' }),
      });
      expect(badTokenRes.status).toBe(403);
    }

    const throttledSetupRes = await fetch(`${baseUrl}/setup.php`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: baseUrl,
      },
      body: JSON.stringify({ installToken }),
    });
    expect(throttledSetupRes.status).toBe(429);
    expect(Number(throttledSetupRes.headers.get('retry-after'))).toBeGreaterThan(0);

    // Clear setup throttle in temp DB to proceed with valid first-time bootstrap
    execMysqlRoot(`DELETE FROM \`${dbName}\`.auth_throttles;`);

    const businessSlug = 'cpanel-test-shop';
    const adminUsername = 'cp_admin';
    const adminPassword = 'CPanelAdmin#2026!';

    const validSetupRes = await fetch(`${baseUrl}/setup.php`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: baseUrl,
      },
      body: JSON.stringify({
        installToken,
        businessName: 'فروشگاه آزمایشی سی‌پنل',
        businessSlug,
        adminUsername,
        adminPassword,
      }),
    });
    expect(validSetupRes.status).toBe(201);
    expect(fs.existsSync(path.join(publicHtmlDir, 'backend', 'storage', '.installed.lock'))).toBe(
      true,
    );

    const repeatSetupRes = await fetch(`${baseUrl}/setup.php`, {
      headers: { Accept: 'application/json' },
    });
    expect(repeatSetupRes.status).toBe(403);

    // Primary business now resolves
    const postPrimaryRes = await fetch(`${baseUrl}/api/public/primary-business`);
    expect(postPrimaryRes.status).toBe(200);
    expect(await postPrimaryRes.json()).toEqual({ data: { slug: businessSlug } });

    // 5. Unauthenticated check, brute-force login throttle, valid login
    const unauthProdRes = await fetch(`${baseUrl}/api/admin/products`);
    expect(unauthProdRes.status).toBe(401);

    const decoyUser = 'other_admin_user';
    for (let i = 0; i < 5; i += 1) {
      const failRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: baseUrl },
        body: JSON.stringify({ username: decoyUser, password: 'WrongPassword123!' }),
      });
      expect(failRes.status).toBe(401);
    }
    const blockedLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ username: decoyUser, password: 'WrongPassword123!' }),
    });
    expect(blockedLoginRes.status).toBe(429);
    expect(Number(blockedLoginRes.headers.get('retry-after'))).toBeGreaterThan(0);

    const loginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ username: adminUsername, password: adminPassword }),
    });
    expect(loginRes.status).toBe(200);
    const cookieHeader = extractCookieValue(loginRes.headers.get('set-cookie'));
    const loginJson = (await loginRes.json()) as {
      data: { user: { username: string }; csrfToken: string };
    };
    const csrfToken = loginJson.data.csrfToken;
    expect(loginJson.data.user.username).toBe(adminUsername);
    expect(csrfToken).toMatch(/^[0-9a-f]{64}$/);

    // Session & Dashboard
    const sessionRes = await fetch(`${baseUrl}/api/admin/auth/session`, {
      headers: { Cookie: cookieHeader },
    });
    expect(sessionRes.status).toBe(200);
    const sessionJson = (await sessionRes.json()) as {
      data: { business: { slug: string; name: string } };
    };
    expect(sessionJson.data.business.slug).toBe(businessSlug);

    const dashRes = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Cookie: cookieHeader },
    });
    expect(dashRes.status).toBe(200);

    // 6. CSRF & Origin enforcement
    const missingCsrfRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        Origin: baseUrl,
      },
      body: JSON.stringify({ name: 'test' }),
    });
    expect(missingCsrfRes.status).toBe(403);

    const foreignOriginRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        Origin: 'https://evil.example.com',
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ name: 'test' }),
    });
    expect(foreignOriginRes.status).toBe(403);

    // 7. Media pipeline: reject SVG (415), invalid magic (415), oversize (413), accept PNG -> resize 1200x900 WebP (201)
    const svgForm = new FormData();
    svgForm.append('file', new File(['<svg></svg>'], 'bad.svg', { type: 'image/svg+xml' }));
    const svgRes = await fetch(`${baseUrl}/api/admin/media`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: baseUrl, 'X-CSRF-Token': csrfToken },
      body: svgForm,
    });
    expect(svgRes.status).toBe(415);

    const fakePngForm = new FormData();
    fakePngForm.append(
      'file',
      new File(['not a real png image'], 'fake.png', { type: 'image/png' }),
    );
    const fakePngRes = await fetch(`${baseUrl}/api/admin/media`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: baseUrl, 'X-CSRF-Token': csrfToken },
      body: fakePngForm,
    });
    expect(fakePngRes.status).toBe(415);

    const oversizeForm = new FormData();
    oversizeForm.append(
      'file',
      new File([new Uint8Array(5_300_000)], 'huge.png', { type: 'image/png' }),
    );
    const oversizeRes = await fetch(`${baseUrl}/api/admin/media`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: baseUrl, 'X-CSRF-Token': csrfToken },
      body: oversizeForm,
    });
    expect(oversizeRes.status).toBe(413);

    const bigPngBuffer = await sharp({
      create: { width: 1600, height: 1200, channels: 3, background: { r: 30, g: 80, b: 140 } },
    })
      .png()
      .toBuffer();
    const validForm = new FormData();
    validForm.append(
      'file',
      new File([new Uint8Array(bigPngBuffer)], 'product.png', { type: 'image/png' }),
    );
    const uploadRes = await fetch(`${baseUrl}/api/admin/media`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: baseUrl, 'X-CSRF-Token': csrfToken },
      body: validForm,
    });
    expect(uploadRes.status).toBe(201);
    const uploadJson = (await uploadRes.json()) as {
      data: { id: string; url: string; mimeType: string; width: number; height: number };
    };
    expect(uploadJson.data.mimeType).toBe('image/webp');
    expect(uploadJson.data.width).toBe(1200);
    expect(uploadJson.data.height).toBe(900);

    const serveMediaRes = await fetch(`${baseUrl}${uploadJson.data.url}`);
    expect(serveMediaRes.status).toBe(200);
    expect(serveMediaRes.headers.get('content-type')).toBe('image/webp');
    expect(serveMediaRes.headers.get('x-content-type-options')).toBe('nosniff');

    const traversalRes = await fetch(`${baseUrl}/media/..%2Fsecret.webp`);
    expect(traversalRes.status).toBe(404);

    // 8. Products CRUD, validation, conflict delete, reorder
    const badPriceRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        Origin: baseUrl,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        name: 'محصول نامعتبر',
        priceType: 'FIXED',
        priceAmount: '00100',
        imageId: uploadJson.data.id,
      }),
    });
    expect(badPriceRes.status).toBe(422);

    const createFixedRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        Origin: baseUrl,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        name: 'محصول قیمت ثابت',
        description: 'توضیح آزمایشی محصول اول',
        priceType: 'FIXED',
        priceAmount: '1250000',
        priceText: null,
        imageId: uploadJson.data.id,
        stockStatus: 'AVAILABLE',
        isActive: true,
        sortOrder: 2,
      }),
    });
    expect(createFixedRes.status).toBe(201);
    const prodFixed = (await createFixedRes.json()) as { data: { id: string } };

    const createCustomRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        Origin: baseUrl,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        name: 'محصول قیمت متنی',
        priceType: 'CUSTOM',
        priceAmount: null,
        priceText: 'تماس بگیرید',
        imageId: uploadJson.data.id,
        stockStatus: 'COMING_SOON',
        isActive: true,
        sortOrder: 1,
      }),
    });
    expect(createCustomRes.status).toBe(201);
    const prodCustom = (await createCustomRes.json()) as { data: { id: string } };

    const conflictDelRes = await fetch(`${baseUrl}/api/admin/media/${uploadJson.data.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader, Origin: baseUrl, 'X-CSRF-Token': csrfToken },
    });
    expect(conflictDelRes.status).toBe(409);

    const reorderRes = await fetch(`${baseUrl}/api/admin/products/reorder`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        Origin: baseUrl,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        items: [
          { id: prodFixed.data.id, sortOrder: 0 },
          { id: prodCustom.data.id, sortOrder: 1 },
        ],
      }),
    });
    expect(reorderRes.status).toBe(200);

    const patchProdRes = await fetch(`${baseUrl}/api/admin/products/${prodFixed.data.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        Origin: baseUrl,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        name: 'محصول قیمت ثابت ویرایش‌شده',
        priceAmount: '1500000',
      }),
    });
    expect(patchProdRes.status).toBe(200);
    const patchProdJson = (await patchProdRes.json()) as {
      data: { name: string; priceAmount: string | null };
    };
    expect(patchProdJson.data.priceAmount).toBe('1500000');

    const getProdRes = await fetch(`${baseUrl}/api/admin/products/${prodFixed.data.id}`, {
      headers: { Cookie: cookieHeader },
    });
    expect(getProdRes.status).toBe(200);
    const getProdJson = (await getProdRes.json()) as { data: { name: string } };
    expect(getProdJson.data.name).toBe('محصول قیمت ثابت ویرایش‌شده');

    const listPagedRes = await fetch(
      `${baseUrl}/api/admin/products?page=1&pageSize=1&sort=sortOrder`,
      { headers: { Cookie: cookieHeader } },
    );
    expect(listPagedRes.status).toBe(200);
    const listPagedJson = (await listPagedRes.json()) as {
      data: Array<{ id: string }>;
      meta: { page: number; pageSize: number; total: number };
    };
    expect(listPagedJson.data).toHaveLength(1);
    expect(listPagedJson.meta).toEqual({ page: 1, pageSize: 1, total: 2 });

    // 9. Settings theme + productLayout + contact + logo upload & cleanup
    const invalidLayoutRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        Origin: baseUrl,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ productLayout: 'masonry' }),
    });
    expect(invalidLayoutRes.status).toBe(422);

    const logoForm = new FormData();
    logoForm.append(
      'file',
      new File([new Uint8Array(bigPngBuffer)], 'logo.png', { type: 'image/png' }),
    );
    const logoUploadRes = await fetch(`${baseUrl}/api/admin/media`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: baseUrl, 'X-CSRF-Token': csrfToken },
      body: logoForm,
    });
    expect(logoUploadRes.status).toBe(201);
    const logoJson = (await logoUploadRes.json()) as { data: { id: string; url: string } };

    const updateSettingsRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        Origin: baseUrl,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        themeId: 'friendly',
        productLayout: 'list',
        phone: '02188776655',
        website: 'https://example.com',
        address: 'تهران، خیابان آزادی',
        logoMediaId: logoJson.data.id,
      }),
    });
    expect(updateSettingsRes.status).toBe(200);

    const getSettingsRes = await fetch(`${baseUrl}/api/admin/settings`, {
      headers: { Cookie: cookieHeader },
    });
    expect(getSettingsRes.status).toBe(200);
    const getSettingsJson = (await getSettingsRes.json()) as {
      data: { themeId: string; productLayout: string };
    };
    expect(getSettingsJson.data.themeId).toBe('friendly');
    expect(getSettingsJson.data.productLayout).toBe('list');

    // 10. Public catalog verification
    const pubCatRes = await fetch(`${baseUrl}/api/public/catalog/${businessSlug}`);
    expect(pubCatRes.status).toBe(200);
    const pubCatJson = (await pubCatRes.json()) as {
      data: {
        themeId: string;
        productLayout: string;
        business: { logoUrl: string | null };
        products: Array<Record<string, unknown>>;
      };
    };
    expect(pubCatJson.data.themeId).toBe('friendly');
    expect(pubCatJson.data.productLayout).toBe('list');
    expect(pubCatJson.data.business.logoUrl).toBe(logoJson.data.url);
    expect(pubCatJson.data.products).toHaveLength(2);
    expect(pubCatJson.data.products[0]?.id).toBe(prodFixed.data.id);
    expect(pubCatJson.data.products[0]).not.toHaveProperty('isActive');
    expect(pubCatJson.data.products[0]).not.toHaveProperty('businessId');

    const unknownCatRes = await fetch(`${baseUrl}/api/public/catalog/missing-slug-xyz`);
    expect(unknownCatRes.status).toBe(404);

    // 11. QR Code SVG & PNG endpoints
    const qrSvgRes = await fetch(`${baseUrl}/api/admin/qr-code?format=svg&download=1`, {
      headers: { Cookie: cookieHeader },
    });
    expect(qrSvgRes.status).toBe(200);
    expect(qrSvgRes.headers.get('content-disposition')).toContain(`catalog-qr-${businessSlug}.svg`);
    expect(await qrSvgRes.text()).toContain('<svg');

    const qrPngRes = await fetch(`${baseUrl}/api/admin/qr-code?format=png&size=1024&download=1`, {
      headers: { Cookie: cookieHeader },
    });
    expect(qrPngRes.status).toBe(200);
    expect(qrPngRes.headers.get('content-type')).toBe('image/png');
    const pngBuf = Buffer.from(await qrPngRes.arrayBuffer());
    expect(
      pngBuf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    ).toBe(true);
    expect(pngBuf.readUInt32BE(16)).toBe(1024);
    expect(pngBuf.readUInt32BE(20)).toBe(1024);

    // 12. Product deletion & logo clearing automatically clean up unreferenced media
    expect(
      (
        await fetch(`${baseUrl}/api/admin/products/${prodFixed.data.id}`, {
          method: 'DELETE',
          headers: { Cookie: cookieHeader, Origin: baseUrl, 'X-CSRF-Token': csrfToken },
        })
      ).status,
    ).toBe(204);
    expect(
      (
        await fetch(`${baseUrl}/api/admin/products/${prodCustom.data.id}`, {
          method: 'DELETE',
          headers: { Cookie: cookieHeader, Origin: baseUrl, 'X-CSRF-Token': csrfToken },
        })
      ).status,
    ).toBe(204);

    const removedProductMediaRes = await fetch(`${baseUrl}${uploadJson.data.url}`);
    expect(removedProductMediaRes.status).toBe(404);

    const clearLogoRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        Origin: baseUrl,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ logoMediaId: null }),
    });
    expect(clearLogoRes.status).toBe(200);
    expect((await fetch(`${baseUrl}${logoJson.data.url}`)).status).toBe(404);

    // 13. Maintenance CLI cleanup inside container
    const cliOut = execFileSync(
      'docker',
      ['exec', containerName, 'php', '/var/www/html/backend/cli/maintenance-cleanup.php'],
      { encoding: 'utf8' },
    );
    expect(JSON.parse(cliOut)).toHaveProperty('dryRun', false);

    // 14. Logout revokes session
    const logoutRes = await fetch(`${baseUrl}/api/admin/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: baseUrl, 'X-CSRF-Token': csrfToken },
    });
    expect(logoutRes.status).toBe(204);

    const postLogoutSessionRes = await fetch(`${baseUrl}/api/admin/auth/session`, {
      headers: { Cookie: cookieHeader },
    });
    expect(postLogoutSessionRes.status).toBe(401);
  }, 60_000);
});
