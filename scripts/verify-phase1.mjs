import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { goRedirectsVitePlugin } from '../src/integrations/go-redirects.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const EXPECTED_BRANDS = [
  { rank: 1, slug: 'shandianshu', name: '闪电鼠', price: 8, line: 'IEPL + 内网专线', coupon: 'sd88', url: 'https://chenpin.shandianshuaff.com/#/?code=m28TvPVX' },
  { rank: 2, slug: 'dalaoyun', name: '大佬云', price: 8, line: 'IEPL', coupon: 'dly88', url: 'https://chenpin01.dalaoyunaff.com/#/?code=GQ6CL6Km' },
  { rank: 3, slug: 'liulianyun', name: '榴莲云', price: 8, line: 'IEPL', coupon: 'll88', url: 'https://chenpingan.liulianyunaff.com/#/?code=7pdjs9zt' },
  { rank: 4, slug: 'shenxing', name: '神行加速', price: 15, line: 'IEPL', coupon: 'sx0077', url: 'https://chenpingan01.shenxingaff.com/#/?code=RZ48f9wP' },
  { rank: 5, slug: 'huanqiuti', name: '环球梯', price: 8, line: '内网专线 + IEPL', coupon: 'hq66', url: 'https://chenpingan01.huanqiutiaff.com/#/?code=FGCcYdFo' },
  { rank: 6, slug: 'yunjiexian', name: '云界线', price: 15, line: 'IEPL', coupon: 'yjx888', url: 'https://chenpinga.yunjiexianaff.com/#/?code=rTCMGvQT' },
  { rank: 7, slug: 'jilianyun', name: '极连云', price: 18, line: 'IEPL', coupon: 'jly888', url: 'https://haozevpn.jlyvipaff.com/#/?code=6h2TMD5b' },
  { rank: 8, slug: 'guangsuyun', name: '光速云', price: 15, line: 'IPLC 专线', coupon: '无', url: 'https://hu8jnfv.gsyvipaff.com/#/?code=vELLETdq' },
  { rank: 9, slug: 'muguang', name: '暮光加速', price: 20, line: 'IPLC 专线', coupon: 'mm88', url: 'https://njn.twilightaff.com/#/?code=AwUDlUfF' },
  { rank: 10, slug: 'feiv', name: '飞V', price: 25, line: 'IEPL', coupon: 'fly1111', url: 'https://xz.flyvaff.com/#/?code=MfoDYZhb' },
  { rank: 11, slug: 'shunyun', name: '瞬云', price: 20, line: 'IPLC 专线', coupon: '未提供', url: 'https://ddd.jichang.best/#/register?code=weN73kGq' },
  { rank: 12, slug: 'lingdongyun', name: '灵动云', price: 20, line: 'IPLC 专线', coupon: 'ld888', url: 'https://xv.lingdongaff.com/#/?code=o90hdEVFl' },
  { rank: 13, slug: 'xingdaomeng', name: '星岛梦', price: 20, line: '未提供', coupon: '未提供', url: 'https://rweqr.xdmttt4.click/#/?code=lSVhHFnY' },
  { rank: 14, slug: 'guangnianti', name: '光年梯', price: 10, line: 'IEPL', coupon: '未提供', url: 'https://gnt001.gntvipaff.cc/#/?code=rN3ybxa7' },
  { rank: 15, slug: 'sujie', name: '速界', price: 15, line: 'IPLC 专线', coupon: 'sujie80', url: 'https://pygllc.speedworldaff.cc/#/?code=ll8LjYBJ' },
  { rank: 16, slug: 'ermaoyun', name: '二猫云', price: 25, line: 'IEPL', coupon: '未提供', url: 'https://server.ermaotztz3.homes/#/?code=Vf45aB7S' },
  { rank: 17, slug: 'langwang', name: '浪网', price: 30, line: 'IPLC 专线', coupon: 'lw888', url: 'https://sa.wavenetaff.com/#/?code=SYKgKyc7' },
  { rank: 18, slug: 'tiziyun', name: '梯子云', price: 25, line: 'IPLC 专线', coupon: '2hy85', url: 'https://hz.ladderaff.com/#/?code=F0toRraB' },
  { rank: 19, slug: 'kunpeng', name: '鲲鹏加速', price: 15, line: 'IPLC 专线', coupon: '未提供', url: 'https://kunpengjiasu.com/#/register?code=oBWoiCcv' },
  { rank: 20, slug: 'yinxingren', name: '隐形人', price: 24, line: 'IPLC 专线', coupon: 'yxr888', url: 'https://lw.invisibleaff.com/#/?code=8msgQBgl' },
  { rank: 21, slug: 'shanyue', name: '闪跃', price: 24, line: 'IEPL', coupon: 'shanyue', url: 'https://koolykh88.flashleapaff.com/#/?code=vIqdvntr' },
  { rank: 22, slug: 'bianyuan', name: '边缘节点', price: 22, line: '未提供', coupon: 'xk808', url: 'https://wep.edgenovaaff.com/#/?code=papME7sh' },
  { rank: 23, slug: 'yuntu', name: '云图', price: 20, line: 'IPLC 专线', coupon: '未提供', url: 'https://super.ytjcok.org/#/register?code=BKvuyYJI' },
];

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

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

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
  throw new Error(`Preview server did not become ready at ${url} within ${timeoutMs}ms`);
}

function assertViteDevMiddlewareParity() {
  const plugin = goRedirectsVitePlugin(ROOT);
  let middlewareFn = null;
  plugin.configureServer({
    middlewares: {
      use(fn) {
        middlewareFn = fn;
      },
    },
  });
  assert.ok(typeof middlewareFn === 'function', 'Vite dev middleware must register');

  const runMock = (url) => {
    const headers = {};
    let body = '';
    const res = {
      statusCode: 200,
      setHeader(k, v) {
        headers[k.toLowerCase()] = v;
      },
      end(chunk = '') {
        body = String(chunk);
      },
    };
    middlewareFn({ url }, res, () => {
      throw new Error(`next() should not be called for ${url}`);
    });
    return { statusCode: res.statusCode, headers, body };
  };

  const good = runMock('/go/shandianshu');
  assert.equal(good.statusCode, 302, 'Dev middleware must return 302 for /go/shandianshu');
  assert.equal(good.headers.location, EXPECTED_BRANDS[0].url, 'Dev middleware must preserve #/?code=');

  const bad = runMock('/go/bad-slug');
  assert.equal(bad.statusCode, 404, 'Dev middleware must return 404 for unknown slug');
}

async function main() {
  // 1. Data & Fixed Order Audit
  const servicesJson = readJson('src/data/services.json');
  const affiliatesJson = readJson('server/private/affiliates.json');
  const whitelistJson = readJson('server/private/redirect-whitelist.json');
  const siteIndexJson = readJson('src/data/site-index.json');
  const publicIndexJson = readJson('public/data/index.json');

  assert.equal(servicesJson.services.length, 23, 'services.json must contain 23 brands');
  assert.equal(affiliatesJson.affiliates.length, 23, 'server/private/affiliates.json must contain 23 brands');
  assert.equal(siteIndexJson.services.length, 23, 'site-index.json must contain 23 brands');
  assert.equal(publicIndexJson.services.length, 23, 'public/data/index.json must contain 23 brands');

  for (let i = 0; i < EXPECTED_BRANDS.length; i++) {
    const exp = EXPECTED_BRANDS[i];
    const act = servicesJson.services[i];
    const aff = affiliatesJson.affiliates[i];
    assert.equal(act.rank, exp.rank, `Rank mismatch at index ${i}`);
    assert.equal(act.slug, exp.slug, `Slug mismatch at rank ${exp.rank}`);
    assert.equal(act.name, exp.name, `Name mismatch at rank ${exp.rank}`);
    assert.equal(act.startingPrice, exp.price, `Price mismatch for ${exp.name}`);
    assert.equal(act.lineType, exp.line, `Line mismatch for ${exp.name}`);
    assert.equal(act.protocol, 'VLESS', `Protocol mismatch for ${exp.name}`);
    assert.equal(act.couponLabel, exp.coupon, `Coupon mismatch for ${exp.name}`);
    assert.ok(!('affiliateUrl' in act) && !('inviteCode' in act), `Public services.json must hide affiliateUrl/inviteCode for ${exp.name}`);
    assert.equal(aff.slug, exp.slug, `Private affiliate slug mismatch for ${exp.name}`);
    assert.equal(aff.affiliateUrl, exp.url, `Private affiliateUrl mismatch for ${exp.name}`);
    assert.equal(act.goPath, `/go/${exp.slug}`, `goPath mismatch for ${exp.name}`);
    assert.equal(whitelistJson.routes[exp.slug]?.targetUrl, exp.url, `Whitelist URL mismatch for ${exp.slug}`);
  }
  console.log('[verify] 1/4 Data integrity & fixed 1-23 ranking audit PASSED.');

  // 2. Static Build Audit (22 nav pages + 23 brand archive pages = 45 pages)
  for (const route of NAV_ROUTES) {
    const file = routeToDistHtml(route);
    assert.ok(fs.existsSync(file), `Missing built page for nav route ${route}: ${file}`);
  }
  for (const exp of EXPECTED_BRANDS) {
    const file = routeToDistHtml(`/services/${exp.slug}`);
    assert.ok(fs.existsSync(file), `Missing built archive page for ${exp.slug}: ${file}`);
  }
  console.log('[verify] 2/4 Built static pages audit (22 nav + 23 brand archives = 45 pages) PASSED.');

  // 3. Cloudflare Pages Function & Vite Dev Middleware parity audit
  const pagesFnModule = await import('../functions/go/[slug].js');
  for (const exp of EXPECTED_BRANDS) {
    const res = pagesFnModule.onRequestGet({ params: { slug: exp.slug } });
    assert.equal(res.status, 302, `Pages function must return 302 for ${exp.slug}`);
    assert.equal(res.headers.get('location'), exp.url, `Pages function Location mismatch for ${exp.slug}`);
  }
  const fn404 = pagesFnModule.onRequestGet({ params: { slug: 'unknown-brand' } });
  assert.equal(fn404.status, 404, 'Pages function must return 404 for unknown slug');
  assertViteDevMiddlewareParity();
  console.log('[verify] 3/4 Cloudflare Pages Function & Vite dev middleware parity audit PASSED.');

  // 4. Live HTTP Preview & 302 Open-Redirect Security Audit via local-preview.mjs
  const port = 4329;
  const baseUrl = `http://127.0.0.1:${port}`;
  const previewScript = path.join(ROOT, 'scripts', 'local-preview.mjs');
  const previewProc = spawn(process.execPath, [previewScript, '--host', '127.0.0.1', '--port', String(port)], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await waitForServer(`${baseUrl}/`);

    const homeRes = await fetch(`${baseUrl}/`);
    assert.equal(homeRes.status, 200, 'GET / must return 200');
    const homeHtml = await homeRes.text();
    assert.ok(homeHtml.includes('机场 Scope'), 'GET / must contain 机场 Scope');

    const svcRes = await fetch(`${baseUrl}/services/shandianshu`);
    assert.equal(svcRes.status, 200, 'GET /services/shandianshu must return 200');
    const svcHtml = await svcRes.text();
    assert.ok(svcHtml.includes('闪电鼠'), 'GET /services/shandianshu must contain 闪电鼠');

    const idxRes = await fetch(`${baseUrl}/data/index.json`);
    assert.equal(idxRes.status, 200, 'GET /data/index.json must return 200');
    const idxData = await idxRes.json();
    assert.equal(idxData.services.length, 23, '/data/index.json must contain 23 services');

    for (const exp of EXPECTED_BRANDS) {
      const res = await fetch(`${baseUrl}/go/${exp.slug}`, { redirect: 'manual' });
      const body = await res.text();
      assert.equal(res.status, 302, `Expected HTTP 302 for /go/${exp.slug}, got ${res.status}`);
      assert.equal(body, '', `Expected empty body for 302 /go/${exp.slug}`);
      assert.equal(res.headers.get('x-scope-redirect'), 'whitelist-302', `Expected X-Scope-Redirect header for /go/${exp.slug}`);
      assert.equal(res.headers.get('location'), exp.url, `Location header mismatch for /go/${exp.slug}`);
    }

    // Security negative checks
    const evilQueryRes = await fetch(`${baseUrl}/go/shandianshu?url=https://evil.example`, { redirect: 'manual' });
    assert.equal(evilQueryRes.status, 302, 'Whitelisted slug with ?url= must still resolve via whitelist');
    assert.equal(
      evilQueryRes.headers.get('location'),
      EXPECTED_BRANDS[0].url,
      'Open-redirect query param must be ignored completely'
    );

    const badSlugs = ['/go/not-a-brand', '/go/https://evil.example', '/go/..%2Fetc%2Fpasswd'];
    for (const badPath of badSlugs) {
      const badRes = await fetch(`${baseUrl}${badPath}`, { redirect: 'manual' });
      assert.equal(badRes.status, 404, `Expected 404 for ${badPath}, got ${badRes.status}`);
      assert.equal(badRes.headers.get('location'), null, `No Location header allowed for 404 ${badPath}`);
    }

    console.log('[verify] 4/4 Live local-preview HTTP 200/302 hash/code preservation & security audit PASSED.');
  } finally {
    previewProc.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('[verify] FAILED:', err);
  process.exit(1);
});
