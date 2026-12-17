import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const NAV_ROUTES = [
  '/',
  '/recommend',
  '/services',
  '/reviews',
  '/pricing',
  '/buying-guide',
  '/tech/iepl',
  '/tech/iplc',
  '/tech/vless-reality',
  '/tech/speed-stability',
  '/knowledge',
  '/troubleshooting',
  '/hot-search',
  '/articles',
  '/ai-tools',
  '/tutorials',
  '/tutorials/windows',
  '/tutorials/macos',
  '/tutorials/linux',
  '/tutorials/ios',
  '/tutorials/android',
  '/tutorials/ipados',
];

const TECH_SLUGS = [
  'iepl-dedicated-line',
  'iplc-private-circuit',
  'iepl-vs-iplc-differences',
  'vless-protocol-architecture',
  'reality-tls-handshake',
  'xtls-vision-flow-control',
  'mihomo-core-architecture',
  'xray-core-engine',
  'sing-box-universal-platform',
  'tcp-congestion-control-bbr',
  'rtt-network-latency-analysis',
  'dns-resolution-split-routing',
  'network-packet-loss-diagnosis',
  'route-stability-evaluation',
  'multi-platform-client-architecture',
  'network-troubleshooting-playbook',
];

const TUTORIAL_SLUGS = [
  'clash-verge-rev-windows',
  'v2rayn-windows',
  'clash-verge-rev-macos',
  'stash-macos',
  'mihomo-linux',
  'sing-box-linux',
  'shadowrocket-ios',
  'loon-ios',
  'clash-meta-android',
  'v2rayng-android',
  'shadowrocket-ipados',
  'stash-ipados',
];

function routeToDistHtml(route) {
  if (route === '/') return path.join(ROOT, 'dist', 'index.html');
  const trimmed = route.replace(/^\/+/, '');
  return path.join(ROOT, 'dist', trimmed, 'index.html');
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Preview server did not become ready at ${url}`);
}

async function main() {
  // 1. Run full content originality, length & anti-fabrication audit
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'audit-content-originality.mjs')], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  console.log('[verify:phase2] 1/4 Originality & compliance audit across 74 docs PASSED.');

  // 2. Verify all 96 built static pages exist in dist/
  const servicesData = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'services.json'), 'utf8'));
  const affiliatesData = JSON.parse(fs.readFileSync(path.join(ROOT, 'server', 'private', 'affiliates.json'), 'utf8'));
  const affMap = new Map(affiliatesData.affiliates.map((a) => [a.slug, a]));
  const services = servicesData.services;
  assert.equal(services.length, 23, 'Expected 23 services');

  let builtCount = 0;
  for (const r of NAV_ROUTES) {
    const file = routeToDistHtml(r);
    assert.ok(fs.existsSync(file), `Missing nav page ${r}`);
    builtCount++;
  }
  for (const svc of services) {
    const profileFile = routeToDistHtml(`/services/${svc.slug}`);
    const reviewFile = routeToDistHtml(`/reviews/${svc.slug}`);
    assert.ok(fs.existsSync(profileFile), `Missing profile page /services/${svc.slug}`);
    assert.ok(fs.existsSync(reviewFile), `Missing review page /reviews/${svc.slug}`);
    builtCount += 2;
  }
  for (const slug of TECH_SLUGS) {
    const file = routeToDistHtml(`/tech/articles/${slug}`);
    assert.ok(fs.existsSync(file), `Missing tech article /tech/articles/${slug}`);
    builtCount++;
  }
  for (const slug of TUTORIAL_SLUGS) {
    const file = routeToDistHtml(`/tutorials/clients/${slug}`);
    assert.ok(fs.existsSync(file), `Missing tutorial page /tutorials/clients/${slug}`);
    builtCount++;
  }
  assert.equal(builtCount, 96, `Expected 96 built pages, verified ${builtCount}`);
  console.log('[verify:phase2] 2/4 All 96 static HTML pages verified in dist/.');

  // 3. Verify all 14 required homepage sections & 闪电鼠 spotlight in dist/index.html
  const indexHtml = fs.readFileSync(routeToDistHtml('/'), 'utf8');
  const requiredHomeMarkers = [
    'id="brand-intro"',
    'id="recommend-entry"',
    'id="shandianshu-spotlight"',
    'id="ranking-23"',
    'id="price-compare"',
    'id="iepl-iplc"',
    'id="vless-reality"',
    'id="speed-stability"',
    'id="troubleshooting"',
    'id="tutorials-hub"',
    'id="ai-tools"',
    'id="latest-articles"',
    'id="hot-faq"',
    'id="beginner-guide"',
    '/services/shandianshu',
    '/reviews/shandianshu',
    '/go/shandianshu',
    'sd88',
  ];
  for (const marker of requiredHomeMarkers) {
    assert.ok(indexHtml.includes(marker), `Homepage missing required section/marker: ${marker}`);
  }
  console.log('[verify:phase2] 3/4 All 14 homepage sections and 闪电鼠 spotlight verified.');

  // 4. Live preview HTTP 200 content checks & HTTP 302 redirect security checks
  const port = 4331;
  const baseUrl = `http://127.0.0.1:${port}`;
  const previewProc = spawn(
    process.execPath,
    [path.join(ROOT, 'scripts', 'local-preview.mjs'), '--host', '127.0.0.1', '--port', String(port)],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }
  );

  try {
    await waitForServer(`${baseUrl}/`);

    const pageChecks = [
      { path: '/', mustInclude: '闪电鼠' },
      { path: '/services/shandianshu', mustInclude: '待核实' },
      { path: '/reviews/shandianshu', mustInclude: '商业合作' },
      { path: '/tech/articles/iepl-dedicated-line', mustInclude: 'IEPL' },
      { path: '/tutorials/clients/clash-verge-rev-windows', mustInclude: 'Clash Verge Rev' },
    ];
    for (const check of pageChecks) {
      const res = await fetch(`${baseUrl}${check.path}`);
      assert.equal(res.status, 200, `Expected 200 for ${check.path}`);
      const html = await res.text();
      assert.ok(html.includes(check.mustInclude), `Expected "${check.mustInclude}" in ${check.path}`);
    }

    const idxRes = await fetch(`${baseUrl}/data/index.json`);
    assert.equal(idxRes.status, 200, 'Expected 200 for /data/index.json');
    const idxJson = await idxRes.json();
    assert.equal(idxJson.services.length, 23, 'index.json must list 23 services');
    assert.equal(idxJson.articles.length, 122, 'index.json must list 122 articles (16 tech + 12 tutorials + 23 reviews + 63 AI articles + 8 budget topics)');

    for (const svc of services) {
      const aff = affMap.get(svc.slug);
      assert.ok(aff, `Missing private affiliate config for ${svc.slug}`);
      const res = await fetch(`${baseUrl}${svc.goPath}`, { redirect: 'manual' });
      assert.equal(res.status, 302, `Expected 302 for ${svc.goPath}`);
      assert.equal(res.headers.get('location'), aff.affiliateUrl, `Location mismatch for ${svc.goPath}`);
    }

    const badRes = await fetch(`${baseUrl}/go/non-existent-slug`, { redirect: 'manual' });
    assert.equal(badRes.status, 404, 'Unknown /go/ slug must return 404');

    console.log('[verify:phase2] 4/4 Live preview HTTP 200/302 & synced index audit PASSED.');
  } finally {
    previewProc.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('[verify:phase2] FAILED:', err);
  process.exit(1);
});
