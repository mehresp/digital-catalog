import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import { hashPassword } from '@/shared/security/password';

const ROOT_DIR = path.resolve(__dirname, '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'deployment', 'backend');
const BOOTSTRAP_PATH = path.join(BACKEND_DIR, 'config', 'bootstrap.php');

function collectPhpFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectPhpFiles(abs));
    } else if (entry.isFile() && entry.name.endsWith('.php')) {
      out.push(abs);
    }
  }
  return out;
}

function runPhpEval<T>(phpCode: string): T {
  const wrapper = `
    require_once ${JSON.stringify(BOOTSTRAP_PATH)};
    ${phpCode}
  `;
  const stdout = execFileSync('php', ['-r', wrapper], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  return JSON.parse(stdout) as T;
}

describe('PHP backend unit and cross-compatibility suite', () => {
  it('passes `php -l` syntax checks on every PHP file under deployment/backend', () => {
    const files = collectPhpFiles(BACKEND_DIR);
    expect(files.length).toBeGreaterThan(20);
    for (const file of files) {
      const result = execFileSync('php', ['-l', file], { encoding: 'utf8' });
      expect(result).toContain('No syntax errors detected');
    }
  });

  it('parses UTF-8 BOM, CRLF, inline comments, and quoted special secrets in EnvLoader', () => {
    const tmpFile = path.join(os.tmpdir(), `dc-env-test-${Date.now()}.env`);
    const sample =
      '\uFEFF# Leading comment\r\n' +
      'APP_URL="https://example.ir" # trailing comment\r\n' +
      "DB_PASS='P@ss#word$123!'\r\n" +
      'export SESSION_SECRET="sec#ret@with$chars\\"and\\\\slash"\r\n' +
      'PLAIN_KEY=simple_value # inline comment\r\n';
    fs.writeFileSync(tmpFile, sample, 'utf8');

    try {
      const parsed = runPhpEval<Record<string, string>>(`
        $vars = \\DigitalCatalog\\Shared\\Config\\EnvLoader::parseFile(${JSON.stringify(tmpFile)});
        echo json_encode($vars, JSON_THROW_ON_ERROR);
      `);
      expect(parsed).toEqual({
        APP_URL: 'https://example.ir',
        DB_PASS: 'P@ss#word$123!',
        SESSION_SECRET: 'sec#ret@with$chars"and\\slash',
        PLAIN_KEY: 'simple_value',
      });
    } finally {
      fs.rmSync(tmpFile, { force: true });
    }
  });

  it('hashes passwords securely, rejects short passwords, and verifies Node.js scrypt hashes', async () => {
    const nodeScryptHash = await hashPassword('StrongNode#Pass2026!');
    const nodeScryptHashB64 = Buffer.from(nodeScryptHash, 'utf8').toString('base64');

    const result = runPhpEval<{
      hashPrefixOk: boolean;
      verifyPhpTrue: boolean;
      verifyPhpFalse: boolean;
      verifyNodeScryptTrue: boolean;
      verifyNodeScryptFalse: boolean;
      shortRejected: boolean;
    }>(`
      use DigitalCatalog\\Shared\\Security\\PasswordHasher;
      use DigitalCatalog\\Shared\\Errors\\ValidationError;

      $nodeHash = base64_decode(${JSON.stringify(nodeScryptHashB64)}, true);
      $phpHash = PasswordHasher::hash('PhpAdmin#2026!Secure');
      $shortRejected = false;
      try {
          PasswordHasher::hash('short');
      } catch (ValidationError $e) {
          $shortRejected = true;
      }

      echo json_encode([
          'hashPrefixOk' => str_starts_with($phpHash, '$'),
          'verifyPhpTrue' => PasswordHasher::verify('PhpAdmin#2026!Secure', $phpHash),
          'verifyPhpFalse' => PasswordHasher::verify('WrongPassword#2026', $phpHash),
          'verifyNodeScryptTrue' => PasswordHasher::verify('StrongNode#Pass2026!', $nodeHash),
          'verifyNodeScryptFalse' => PasswordHasher::verify('WrongNode#Pass2026!', $nodeHash),
          'shortRejected' => $shortRejected,
      ], JSON_THROW_ON_ERROR);
    `);

    expect(result.hashPrefixOk).toBe(true);
    expect(result.verifyPhpTrue).toBe(true);
    expect(result.verifyPhpFalse).toBe(false);
    expect(result.verifyNodeScryptTrue).toBe(true);
    expect(result.verifyNodeScryptFalse).toBe(false);
    expect(result.shortRejected).toBe(true);
  }, 30_000);

  it('executes PdoMysqlDatabase prepared bindings (bool/int/null/string) and transaction commit/rollback cleanly', () => {
    const result = runPhpEval<{
      committedCount: number;
      rolledBackCount: number;
      fetchedIsActive: number;
      fetchedNote: string | null;
      pagedNames: string[];
    }>(`
      use DigitalCatalog\\Infrastructure\\Database\\PdoMysqlDatabase;

      $pdo = new PDO('sqlite::memory:');
      $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
      $pdo->exec('CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, isActive INTEGER NOT NULL, note TEXT NULL)');

      $db = new PdoMysqlDatabase($pdo);

      $db->transaction(function (PdoMysqlDatabase $tx): void {
          $tx->execute('INSERT INTO items (name, isActive, note) VALUES (?, ?, ?)', ['item-a', false, null]);
          $tx->execute('INSERT INTO items (name, isActive, note) VALUES (?, ?, ?)', ['item-b', true, 'hello']);
          $tx->execute('INSERT INTO items (name, isActive, note) VALUES (?, ?, ?)', ['item-c', true, 'world']);
      });

      $committedCount = (int) $db->fetchOne('SELECT COUNT(*) AS cnt FROM items')['cnt'];

      try {
          $db->transaction(function (PdoMysqlDatabase $tx): void {
              $tx->execute('INSERT INTO items (name, isActive, note) VALUES (?, ?, ?)', ['rollback-item', true, null]);
              throw new RuntimeException('force rollback');
          });
      } catch (RuntimeException) {
          // Expected rollback
      }

      $rolledBackCount = (int) $db->fetchOne('SELECT COUNT(*) AS cnt FROM items')['cnt'];
      $rowA = $db->fetchOne('SELECT isActive, note FROM items WHERE name = ?', ['item-a']);
      $paged = $db->fetchAll('SELECT name FROM items ORDER BY id ASC LIMIT ? OFFSET ?', [2, 1]);

      echo json_encode([
          'committedCount' => $committedCount,
          'rolledBackCount' => $rolledBackCount,
          'fetchedIsActive' => (int) $rowA['isActive'],
          'fetchedNote' => $rowA['note'],
          'pagedNames' => array_map(fn($r) => $r['name'], $paged),
      ], JSON_THROW_ON_ERROR);
    `);

    expect(result.committedCount).toBe(3);
    expect(result.rolledBackCount).toBe(3);
    expect(result.fetchedIsActive).toBe(0);
    expect(result.fetchedNote).toBeNull();
    expect(result.pagedNames).toEqual(['item-b', 'item-c']);
  });

  it('matches Node qrcode Byte-mode M matrix bit-for-bit across diverse URLs and generates valid SVG & PNG chunks', () => {
    const urls = [
      'https://a.ir/c/s',
      'https://example.com/c/fajr-gostar',
      'https://shop.domain.ir/c/my-digital-catalog-2026',
      'https://very-long-subdomain.example-shop.ir/c/catalog-with-many-segments-for-version-7-plus-testing-qr-alignment-patterns-and-version-bits',
      'https://domain.ir/c/test-123-abc?ref=qr&utm_source=print',
    ];

    for (const url of urls) {
      const nodeQr = QRCode.create([{ data: Buffer.from(url, 'utf8'), mode: 'byte' }], {
        errorCorrectionLevel: 'M',
      });
      const phpQr = runPhpEval<{ size: number; data: number[] }>(`
        echo json_encode(\\DigitalCatalog\\Modules\\QrCode\\QrEncoder::encodeMatrix(${JSON.stringify(url)}), JSON_THROW_ON_ERROR);
      `);

      expect(phpQr.size).toBe(nodeQr.modules.size);
      expect(phpQr.data).toEqual(Array.from(nodeQr.modules.data));
    }

    // Validate SVG output, PNG IHDR dimensions, and 422 size/format errors
    const qrCheck = runPhpEval<{
      svgHasTag: boolean;
      svgHasViewBox: boolean;
      png256Dims: [number, number];
      png512Dims: [number, number];
      png1024Dims: [number, number];
      invalidSizeCaught: boolean;
      invalidFormatCaught: boolean;
    }>(`
      use DigitalCatalog\\Modules\\QrCode\\QrCodeService;
      use DigitalCatalog\\Shared\\Errors\\ValidationError;

      $svc = new QrCodeService();
      $svgRes = $svc->generate('https://example.com/c/fajr', 'svg');

      $readPngDims = static function (string $pngBytes): array {
          if (!str_starts_with($pngBytes, "\\x89PNG\\r\\n\\x1A\\n")) {
              return [0, 0];
          }
          $unpacked = unpack('Nw/Nh', substr($pngBytes, 16, 8));
          return [(int) $unpacked['w'], (int) $unpacked['h']];
      };

      $png256 = $svc->generate('https://example.com/c/fajr', 'png', 256);
      $png512 = $svc->generate('https://example.com/c/fajr', 'png', null);
      $png1024 = $svc->generate('https://example.com/c/fajr', 'png', 1024);

      $invalidSizeCaught = false;
      try { $svc->generate('https://example.com/c/fajr', 'png', 128); } catch (ValidationError) { $invalidSizeCaught = true; }

      $invalidFormatCaught = false;
      try { $svc->generate('https://example.com/c/fajr', 'webp', 512); } catch (ValidationError) { $invalidFormatCaught = true; }

      echo json_encode([
          'svgHasTag' => str_contains($svgRes['body'], '<svg xmlns="http://www.w3.org/2000/svg"'),
          'svgHasViewBox' => str_contains($svgRes['body'], 'viewBox='),
          'png256Dims' => $readPngDims($png256['body']),
          'png512Dims' => $readPngDims($png512['body']),
          'png1024Dims' => $readPngDims($png1024['body']),
          'invalidSizeCaught' => $invalidSizeCaught,
          'invalidFormatCaught' => $invalidFormatCaught,
      ], JSON_THROW_ON_ERROR);
    `);

    expect(qrCheck.svgHasTag).toBe(true);
    expect(qrCheck.svgHasViewBox).toBe(true);
    expect(qrCheck.png256Dims).toEqual([256, 256]);
    expect(qrCheck.png512Dims).toEqual([512, 512]);
    expect(qrCheck.png1024Dims).toEqual([1024, 1024]);
    expect(qrCheck.invalidSizeCaught).toBe(true);
    expect(qrCheck.invalidFormatCaught).toBe(true);
  });
});
