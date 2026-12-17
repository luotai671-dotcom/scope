import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function main() {
  const distIndexPath = path.join(ROOT, 'dist', 'index.html');
  if (!fs.existsSync(distIndexPath)) {
    throw new Error('[sync-root-entry] Missing dist/index.html; run astro build first.');
  }

  let html = fs.readFileSync(distIndexPath, 'utf8');
  html = html
    .replaceAll('href="/_astro/', 'href="./dist/_astro/')
    .replaceAll('src="/_astro/', 'src="./dist/_astro/')
    .replaceAll('src="/brand/', 'src="./dist/brand/')
    .replace(/href="\/(favicon[^"?]*|apple-touch-icon\.png|site\.webmanifest)(?:\?v=[^"]+)?"/g, 'href="./dist/$1"')
    .replaceAll('href="/brand/', 'href="./dist/brand/');

  const rootIndexPath = path.join(ROOT, 'index.html');
  fs.writeFileSync(rootIndexPath, html, 'utf8');
  console.log('[sync-root-entry] Generated root index.html pointing to ./dist/ assets.');
}

main();
