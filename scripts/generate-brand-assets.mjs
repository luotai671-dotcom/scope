import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const BRAND_DIR = path.join(PUBLIC_DIR, 'brand');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Generates the "Aperture Node Scope" SVG mark.
 * Original geometric mark combining:
 * - Chamfered forest-emerald instrument housing + dual-tone emerald/champagne bezel
 * - Segmented optical scope calibration ring & compass axis ticks
 * - Dual bezier routing trajectories linking 3 precision relay nodes (center diamond node)
 * - 3 quantitative telemetry bars in lower-right quadrant
 */
function buildIconSvg({ compact = false, fullBleed = false, size = 64 } = {}) {
  const rx = fullBleed ? 0 : 15;
  const frameAttr = fullBleed
    ? `x="0" y="0" width="64" height="64"`
    : `x="2" y="2" width="60" height="60" rx="${rx}"`;
  const innerFrameAttr = fullBleed
    ? `x="4" y="4" width="56" height="56" rx="12"`
    : `x="4.5" y="4.5" width="55" height="55" rx="12.5"`;

  const routeStroke = compact ? 3.4 : 2.9;
  const arcStroke = compact ? 2.4 : 2.0;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" fill="none">
  <defs>
    <linearGradient id="scope-emblem-bg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#152C24"/>
      <stop offset="52%" stop-color="#1E3E33"/>
      <stop offset="100%" stop-color="#0F4C3A"/>
    </linearGradient>
    <linearGradient id="scope-route-grad" x1="14" y1="44" x2="50" y2="18" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#5EB294"/>
      <stop offset="50%" stop-color="#9BD4BE"/>
      <stop offset="100%" stop-color="#D4A96A"/>
    </linearGradient>
    <linearGradient id="scope-gold-grad" x1="16" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#E6C38E"/>
      <stop offset="100%" stop-color="#B77A4D"/>
    </linearGradient>
  </defs>
  <rect ${frameAttr} fill="url(#scope-emblem-bg)" stroke="#477A68" stroke-width="1.8"/>
  <rect ${innerFrameAttr} stroke="#C99D62" stroke-opacity="0.34" stroke-width="0.9"/>

  <!-- Optical scope aperture ring -->
  <circle cx="32" cy="32" r="20.5" stroke="#2E6F5E" stroke-opacity="0.65" stroke-width="1.2"/>
  <path d="M14.2 22.8 A20.5 20.5 0 0 1 26.2 12.3" stroke="url(#scope-gold-grad)" stroke-width="${arcStroke}" stroke-linecap="round"/>
  <path d="M37.8 12.3 A20.5 20.5 0 0 1 49.8 22.8" stroke="#4F907A" stroke-width="${arcStroke}" stroke-linecap="round"/>
  <path d="M49.8 41.2 A20.5 20.5 0 0 1 37.8 51.7" stroke="url(#scope-gold-grad)" stroke-width="${arcStroke}" stroke-linecap="round"/>
  <path d="M26.2 51.7 A20.5 20.5 0 0 1 14.2 41.2" stroke="#4F907A" stroke-width="${arcStroke}" stroke-linecap="round"/>

  <!-- Compass / telemetry axis ticks -->
  <line x1="32" y1="8.5" x2="32" y2="14.5" stroke="#78B8A0" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="32" y1="49.5" x2="32" y2="55.5" stroke="#78B8A0" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="8.5" y1="32" x2="14.5" y2="32" stroke="#78B8A0" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="49.5" y1="32" x2="55.5" y2="32" stroke="#78B8A0" stroke-width="1.5" stroke-linecap="round"/>

  <!-- Secondary backup routing trajectory -->
  <path d="M16 41 C22 25, 36 42, 48 21" stroke="#4F907A" stroke-opacity="0.58" stroke-width="1.6" stroke-dasharray="2.6 2.6" stroke-linecap="round"/>

  <!-- Primary routing trajectory across optical relay -->
  <path d="M16 41 C21 37, 25 32, 32 32 C39 32, 43 26, 48 21" stroke="url(#scope-route-grad)" stroke-width="${routeStroke}" stroke-linecap="round"/>

  <!-- Quantitative telemetry bars (lower-right data quadrant) -->
  <rect x="38" y="42.5" width="2.6" height="4.5" rx="1" fill="#4F907A"/>
  <rect x="42.2" y="39.5" width="2.6" height="7.5" rx="1" fill="#78B8A0"/>
  <rect x="46.4" y="36.5" width="2.6" height="10.5" rx="1" fill="#D4A96A"/>

  <!-- Ingress, focal diamond relay, and egress nodes -->
  <circle cx="16" cy="41" r="${compact ? 3.1 : 2.7}" fill="#5EB294" stroke="#F7F4EC" stroke-width="1.1"/>
  <polygon points="32,27.2 36.8,32 32,36.8 27.2,32" fill="#152C24" stroke="#D4A96A" stroke-width="1.7"/>
  <circle cx="32" cy="32" r="1.7" fill="#E6C38E"/>
  <circle cx="48" cy="21" r="${compact ? 3.2 : 2.8}" fill="#D4A96A" stroke="#F7F4EC" stroke-width="1.1"/>
</svg>
`;
}

function buildHorizontalSvg({ theme = 'dark', width = 500, height = 96 } = {}) {
  const isDark = theme === 'dark';
  const bg = isDark ? '#1A2E27' : '#FFFEFA';
  const border = isDark ? '#345247' : '#DEDCD1';
  const titleColor = isDark ? '#F7F4EC' : '#1A2B24';
  const subColor = isDark ? '#D4A96A' : '#8E6134';
  const pillBg = isDark ? '#243F35' : '#EDF4F0';
  const pillText = isDark ? '#9BD4BE' : '#2E6F5E';

  // Embed inner emblem scaled cleanly at (20, 16) -> 64x64
  const emblemInner = buildIconSvg({ compact: false, fullBleed: false, size: 64 })
    .replace(/^<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" fill="none">
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="16" fill="${bg}" stroke="${border}" stroke-width="1.5"/>
  <g transform="translate(18, 16)">
    ${emblemInner}
  </g>
  <text x="98" y="45" fill="${titleColor}" font-family="'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', 'Segoe UI', sans-serif" font-size="25" font-weight="800" letter-spacing="0.4">机场 Scope</text>
  <rect x="240" y="25" width="114" height="22" rx="11" fill="${pillBg}"/>
  <text x="297" y="40" text-anchor="middle" fill="${pillText}" font-family="'Consolas', 'JetBrains Mono', monospace" font-size="10.5" font-weight="700" letter-spacing="0.6">OBSERVATORY</text>
  <text x="98" y="68" fill="${subColor}" font-family="'Consolas', 'Segoe UI', sans-serif" font-size="10.4" font-weight="600" letter-spacing="0.45">JICHANG SCOPE · NETWORK ROUTE &amp; SERVICE OBSERVATORY</text>
</svg>
`;
}

const ICON_VERSION = '20261217';

/**
 * Encodes an RGBA raw buffer (size x size) into a standard 32-bit BGRA BMP DIB frame for ICO.
 */
function encodeBmpDibFrame(rgbaBuf, size) {
  const headerSize = 40;
  const xorSize = size * size * 4;
  const andStride = Math.ceil(size / 32) * 4;
  const andSize = andStride * size;
  const dib = Buffer.alloc(headerSize + xorSize + andSize);

  // BITMAPINFOHEADER
  dib.writeUInt32LE(headerSize, 0);
  dib.writeInt32LE(size, 4);
  dib.writeInt32LE(size * 2, 8); // Combined height of XOR + AND masks
  dib.writeUInt16LE(1, 12); // biPlanes
  dib.writeUInt16LE(32, 14); // biBitCount
  dib.writeUInt32LE(0, 16); // BI_RGB
  dib.writeUInt32LE(xorSize + andSize, 20);

  // Bottom-up BGRA pixel array
  let dst = headerSize;
  for (let y = size - 1; y >= 0; y--) {
    for (let x = 0; x < size; x++) {
      const src = (y * size + x) * 4;
      dib[dst++] = rgbaBuf[src + 2]; // B
      dib[dst++] = rgbaBuf[src + 1]; // G
      dib[dst++] = rgbaBuf[src]; // R
      dib[dst++] = rgbaBuf[src + 3]; // A
    }
  }

  return dib;
}

/**
 * Builds a multi-frame binary .ico file using universal 32-bit BGRA DIB frames (16x16, 32x32, 48x48).
 */
function buildIcoBuffer(framesWithSizes) {
  const count = framesWithSizes.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  let offset = headerSize + count * dirEntrySize;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Image type: 1 = ICO
  header.writeUInt16LE(count, 4);

  const entries = [];
  for (const { size, dib } of framesWithSizes) {
    const entry = Buffer.alloc(dirEntrySize);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(dib.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += dib.length;
    entries.push(entry);
  }

  return Buffer.concat([header, ...entries, ...framesWithSizes.map((x) => x.dib)]);
}

async function main() {
  ensureDir(PUBLIC_DIR);
  ensureDir(BRAND_DIR);

  const faviconSvg = buildIconSvg({ compact: true, fullBleed: false, size: 64 });
  const logoIconSvg = buildIconSvg({ compact: false, fullBleed: false, size: 64 });
  const appleSvg = buildIconSvg({ compact: false, fullBleed: true, size: 180 });
  const horizDarkSvg = buildHorizontalSvg({ theme: 'dark', width: 500, height: 96 });
  const horizLightSvg = buildHorizontalSvg({ theme: 'light', width: 500, height: 96 });

  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.svg'), faviconSvg, 'utf8');
  fs.writeFileSync(path.join(BRAND_DIR, 'logo-icon.svg'), logoIconSvg, 'utf8');
  fs.writeFileSync(path.join(BRAND_DIR, 'logo-horizontal.svg'), horizDarkSvg, 'utf8');
  fs.writeFileSync(path.join(BRAND_DIR, 'logo-horizontal-light.svg'), horizLightSvg, 'utf8');

  const png512 = await sharp(Buffer.from(logoIconSvg), { density: 300 }).resize(512, 512).png().toBuffer();
  const png192 = await sharp(Buffer.from(logoIconSvg), { density: 300 }).resize(192, 192).png().toBuffer();
  const png180 = await sharp(Buffer.from(appleSvg), { density: 300 }).resize(180, 180).png().toBuffer();
  const png48Raw = await sharp(Buffer.from(logoIconSvg), { density: 300 }).resize(48, 48).ensureAlpha().raw().toBuffer();
  const png32Sharp = sharp(Buffer.from(faviconSvg), { density: 300 }).resize(32, 32);
  const png32 = await png32Sharp.clone().png().toBuffer();
  const png32Raw = await png32Sharp.ensureAlpha().raw().toBuffer();
  const png16Sharp = sharp(Buffer.from(faviconSvg), { density: 300 }).resize(16, 16);
  const png16 = await png16Sharp.clone().png().toBuffer();
  const png16Raw = await png16Sharp.ensureAlpha().raw().toBuffer();

  const horizDarkPng = await sharp(Buffer.from(horizDarkSvg), { density: 200 }).resize(1000, 192).png().toBuffer();
  const horizLightPng = await sharp(Buffer.from(horizLightSvg), { density: 200 }).resize(1000, 192).png().toBuffer();

  fs.writeFileSync(path.join(BRAND_DIR, 'logo-icon-512.png'), png512);
  fs.writeFileSync(path.join(BRAND_DIR, 'logo-icon-192.png'), png192);
  fs.writeFileSync(path.join(BRAND_DIR, 'logo-horizontal.png'), horizDarkPng);
  fs.writeFileSync(path.join(BRAND_DIR, 'logo-horizontal-light.png'), horizLightPng);
  fs.writeFileSync(path.join(PUBLIC_DIR, 'apple-touch-icon.png'), png180);
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon-32x32.png'), png32);
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon-16x16.png'), png16);

  const icoBuf = buildIcoBuffer([
    { size: 16, dib: encodeBmpDibFrame(png16Raw, 16) },
    { size: 32, dib: encodeBmpDibFrame(png32Raw, 32) },
    { size: 48, dib: encodeBmpDibFrame(png48Raw, 48) },
  ]);
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.ico'), icoBuf);

  const manifest = {
    name: '机场 Scope - 专线网络架构与机场服务观察',
    short_name: '机场 Scope',
    description: '专注跨境专线网络架构观察、公开服务资料档案与多平台客户端配置文档。',
    start_url: '/',
    display: 'standalone',
    background_color: '#F1EFE7',
    theme_color: '#1E3A30',
    lang: 'zh-CN',
    icons: [
      {
        src: `/brand/logo-icon-192.png?v=${ICON_VERSION}`,
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: `/brand/logo-icon-512.png?v=${ICON_VERSION}`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable',
      },
    ],
  };
  fs.writeFileSync(path.join(PUBLIC_DIR, 'site.webmanifest'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  console.log('[generate-brand-assets] Generated 3-size DIB favicon.ico (16/32/48), SVG/PNG icons & versioned manifest cleanly.');
}

main().catch((err) => {
  console.error('[generate-brand-assets] FAILED:', err);
  process.exit(1);
});
