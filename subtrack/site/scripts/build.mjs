// Copies public/ to dist/ without the APK (Pages rejects files over 25 MB).
// The APK is uploaded to R2 separately; latest.json stays a static file.
import { cpSync, rmSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
const dist = join(root, 'dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
cpSync(pub, dist, {
  recursive: true,
  filter: (src) => !src.endsWith('.apk') && !src.includes('/.DS_Store'),
});

const latest = join(pub, 'downloads', 'latest.json');
if (existsSync(latest)) {
  const info = JSON.parse(readFileSync(latest, 'utf8'));
  console.log(`Built dist/ · latest.json says v${info.version} (${Math.round(info.size / 1048576)} MB)`);
  console.log(`Remember to upload public/downloads/${info.file} to R2 (npm run deploy does this).`);
} else {
  console.warn('Built dist/ · no downloads/latest.json yet. Run scripts/pack-apk.sh first.');
}
