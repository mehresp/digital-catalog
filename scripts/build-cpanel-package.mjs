import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'out');
const deploymentDir = path.join(rootDir, 'deployment');
const distDir = path.join(deploymentDir, 'dist');
const backendDir = path.join(deploymentDir, 'backend');

function collectFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

console.log('[1/4] Building static Next.js frontend (`next build` -> out/)...');
execSync('npx next build', { cwd: rootDir, stdio: 'inherit' });

if (!fs.existsSync(outDir)) {
  throw new Error(`Expected static export output directory at ${outDir}`);
}

console.log('[2/4] Packaging static output into deployment/dist/...');
fs.rmSync(distDir, { recursive: true, force: true });
fs.cpSync(outDir, distDir, { recursive: true });

// Keep deployment/dist purely static (strip any leftover .env/.sql if ever added to public/)
const expectedPages = [
  'index.html',
  '404.html',
  'admin/index.html',
  'admin/login/index.html',
  'admin/dashboard/index.html',
  'admin/products/index.html',
  'admin/products/new/index.html',
  'admin/products/__id__/edit/index.html',
  'admin/settings/index.html',
  'c/__slug__/index.html',
];

for (const relPath of expectedPages) {
  const absPath = path.join(distDir, relPath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Missing expected static HTML shell in deployment/dist/: ${relPath}`);
  }
}

console.log('[3/4] Auditing deployment/dist/ for leaked secrets or unsafe files...');
const distFiles = collectFiles(distDir);
const forbiddenNames = /^\.env|\.sql$|\.php$|\.lock$/i;
const leakPatterns = [/SESSION_SECRET/, /DB_PASS/, /INSTALL_TOKEN/, /DATABASE_URL/, /mysql:\/\//i];

// Also load any local .env secret values (>= 8 chars) to verify zero actual credential leakage
const rootEnvPath = path.join(rootDir, '.env');
const leakLiterals = [];
if (fs.existsSync(rootEnvPath)) {
  const rawEnv = fs.readFileSync(rootEnvPath, 'utf8');
  for (const line of rawEnv.split(/\r?\n/)) {
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    if (!['DATABASE_URL', 'SESSION_SECRET', 'INITIAL_ADMIN_PASSWORD'].includes(key)) continue;
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (val.length >= 8 && !val.startsWith('REPLACE_WITH_')) {
      leakLiterals.push({ key, val });
    }
  }
}

for (const filePath of distFiles) {
  const baseName = path.basename(filePath);
  if (forbiddenNames.test(baseName)) {
    throw new Error(`Unsafe file found inside static dist/: ${filePath}`);
  }
  if (/\.(html|js|css|txt|json)$/i.test(baseName)) {
    const content = fs.readFileSync(filePath, 'utf8');
    for (const pattern of leakPatterns) {
      if (pattern.test(content)) {
        throw new Error(`Sensitive pattern ${pattern} matched inside ${filePath}`);
      }
    }
    for (const { key, val } of leakLiterals) {
      if (content.includes(val)) {
        throw new Error(`Actual ${key} value from .env leaked inside ${filePath}`);
      }
    }
  }
}

console.log('[4/4] Checking PHP syntax (`php -l`) across deployment/backend/...');
const phpFiles = collectFiles(backendDir).filter((f) => f.endsWith('.php'));
if (phpFiles.length === 0) {
  throw new Error('No PHP files found under deployment/backend/');
}

for (const phpFile of phpFiles) {
  execSync(`php -l "${phpFile}"`, { stdio: 'pipe' });
}

console.log(
  `cPanel deployment package built cleanly: ${distFiles.length} static files in deployment/dist/, ${phpFiles.length} PHP files verified.`,
);
