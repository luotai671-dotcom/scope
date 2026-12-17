import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const DOMAIN = 'https://jichangscope.homes';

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

const POLICY_ROUTES = [
  '/about',
  '/review-policy',
  '/affiliate-disclosure',
  '/privacy',
  '/disclaimer',
  '/contact',
];

const EXPECTED_ORDER = [
  '闪电鼠', '大佬云', '榴莲云', '神行加速', '环球梯', '云界线', '极连云',
  '光速云', '暮光加速', '飞V', '瞬云', '灵动云', '星岛梦', '光年梯',
  '速界', '二猫云', '浪网', '梯子云', '鲲鹏加速', '隐形人', '闪跃', '边缘节点', '云图',
];

function routeToDistHtml(route) {
  if (route === '/') return path.join(DIST, 'index.html');
  return path.join(DIST, route.replace(/^\/+/, ''), 'index.html');
}

function countCnChars(body) {
  const cleaned = body
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]*`/g, '')
    .replace(/https?:\/\/\S+/g, '');
  return (cleaned.match(/[\u4e00-\u9fff]/g) || []).length;
}

function collectMarkdownStats(dirName) {
  const dir = path.join(ROOT, 'src', 'content', dirName);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
  const counts = files.map((f) => {
    const raw = fs.readFileSync(path.join(dir, f), 'utf8');
    const m = raw.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n([\s\S]*)$/);
    return { slug: f.replace(/\.md$/, ''), chars: countCnChars(m ? m[1] : raw) };
  });
  const vals = counts.map((c) => c.chars);
  const total = vals.reduce((a, b) => a + b, 0);
  return {
    count: counts.length,
    min: Math.min(...vals),
    max: Math.max(...vals),
    avg: Math.round(total / counts.length),
    total,
  };
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Preview server timeout at ${url}`);
}

async function main() {
  // 1. Content originality & exact word count stats
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'audit-content-originality.mjs')], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  const stats = {
    profiles: collectMarkdownStats('service-profiles'),
    reviews: collectMarkdownStats('reviews'),
    tech: collectMarkdownStats('tech'),
    tutorials: collectMarkdownStats('tutorials'),
    aiArticles: collectMarkdownStats('ai-articles'),
    budgetTopics: collectMarkdownStats('budget-topics'),
  };
  console.log('[verify:phase3] Content Stats:', JSON.stringify(stats));

  // 2. Services & local index integrity
  const servicesData = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'services.json'), 'utf8'));
  const affiliatesData = JSON.parse(fs.readFileSync(path.join(ROOT, 'server', 'private', 'affiliates.json'), 'utf8'));
  const aiToolsData = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'ai-tools.json'), 'utf8'));
  const aiCategories = aiToolsData.categories || [];
  const aiTools = aiToolsData.tools || [];
  const affMap = new Map(affiliatesData.affiliates.map((a) => [a.slug, a]));
  const siteIndex = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'site-index.json'), 'utf8'));
  const publicIndex = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'index.json'), 'utf8'));
  const whitelist = JSON.parse(fs.readFileSync(path.join(ROOT, 'server', 'private', 'redirect-whitelist.json'), 'utf8'));

  const services = servicesData.services;
  assert.equal(services.length, 23, 'Must have 23 services');
  services.forEach((svc, idx) => {
    const aff = affMap.get(svc.slug);
    assert.ok(aff, `Missing private affiliate config for ${svc.slug}`);
    assert.equal(svc.rank, idx + 1);
    assert.equal(svc.name, EXPECTED_ORDER[idx]);
    assert.ok(!('affiliateUrl' in svc) && !('inviteCode' in svc), `Public service entry must hide affiliateUrl/inviteCode for ${svc.slug}`);
    assert.equal(whitelist.routes[svc.slug]?.targetUrl, aff.affiliateUrl);
  });
  assert.equal(services[0].name, '闪电鼠');
  assert.equal(services[1].name, '大佬云');
  assert.equal(services[6].name, '极连云');
  assert.equal(siteIndex.services.length, 23);
  assert.equal(publicIndex.services.length, 23);
  assert.equal(siteIndex.articles.length, 122);
  assert.equal(publicIndex.articles.length, 122);

  // Build canonical route list (204 routes = 196 prior + 8 budget-topic articles)
  const techFiles = fs.readdirSync(path.join(ROOT, 'src', 'content', 'tech')).filter((f) => f.endsWith('.md'));
  const tutFiles = fs.readdirSync(path.join(ROOT, 'src', 'content', 'tutorials')).filter((f) => f.endsWith('.md'));
  const aiArticleFiles = fs.readdirSync(path.join(ROOT, 'src', 'content', 'ai-articles')).filter((f) => f.endsWith('.md'));
  const budgetTopicFiles = fs.readdirSync(path.join(ROOT, 'src', 'content', 'budget-topics')).filter((f) => f.endsWith('.md'));
  const canonicalRoutes = [
    ...NAV_ROUTES,
    ...POLICY_ROUTES,
    ...services.map((s) => `/services/${s.slug}`),
    ...services.map((s) => `/reviews/${s.slug}`),
    ...techFiles.map((f) => `/tech/articles/${f.replace(/\.md$/, '')}`),
    ...tutFiles.map((f) => `/tutorials/clients/${f.replace(/\.md$/, '')}`),
    ...aiCategories.map((c) => c.href),
    ...aiTools.map((t) => t.href),
    ...aiArticleFiles.map((f) => `/ai-tools/articles/${f.replace(/\.md$/, '')}`),
    ...budgetTopicFiles.map((f) => `/${f.replace(/\.md$/, '')}`),
  ];
  assert.equal(canonicalRoutes.length, 204, `Expected 204 canonical routes, got ${canonicalRoutes.length}`);
  const validRouteSet = new Set(canonicalRoutes);
  const validGoSet = new Set(services.map((s) => s.goPath));

  // 3. Audit all 102 HTML files in dist/ (SEO, JSON-LD, Logo, Footer, Zero Sitemap Links, Zero Broken Links)
  const seenTitles = new Map();
  const seenDescs = new Map();
  let faqSchemaPages = 0;
  let articleSchemaPages = 0;
  let brokenLinks = [];

  for (const route of canonicalRoutes) {
    const htmlPath = routeToDistHtml(route);
    assert.ok(fs.existsSync(htmlPath), `Missing built HTML for ${route}`);
    const html = fs.readFileSync(htmlPath, 'utf8');

    // Title uniqueness
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    assert.ok(titleMatch && titleMatch[1].trim().length > 0, `Missing <title> on ${route}`);
    const title = titleMatch[1].trim();
    assert.ok(!seenTitles.has(title), `Duplicate <title> "${title}" on ${route} and ${seenTitles.get(title)}`);
    seenTitles.set(title, route);

    // Description uniqueness
    const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
    assert.ok(descMatch && descMatch[1].trim().length > 10, `Missing meta description on ${route}`);
    const desc = descMatch[1].trim();
    assert.ok(!seenDescs.has(desc), `Duplicate meta description on ${route} and ${seenDescs.get(desc)}`);
    seenDescs.set(desc, route);

    // Exactly 1 H1
    const h1Matches = html.match(/<h1[\s>]/gi) || [];
    assert.equal(h1Matches.length, 1, `Expected exactly 1 <h1> on ${route}, found ${h1Matches.length}`);

    // Canonical URL
    const expectedCanonical = `${DOMAIN}${route === '/' ? '/' : route}`;
    assert.ok(
      html.includes(`<link rel="canonical" href="${expectedCanonical}">`) ||
        html.includes(`<link rel="canonical" href="${expectedCanonical}" />`),
      `Invalid or missing canonical on ${route}, expected ${expectedCanonical}`
    );

    // JSON-LD Structured Data
    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    assert.ok(ldMatch, `Missing JSON-LD on ${route}`);
    const ld = JSON.parse(ldMatch[1]);
    const types = (ld['@graph'] || []).map((n) => n['@type']);
    assert.ok(types.includes('Organization'), `Missing Organization schema on ${route}`);
    assert.ok(types.includes('WebSite'), `Missing WebSite schema on ${route}`);
    if (route !== '/') {
      assert.ok(types.includes('BreadcrumbList'), `Missing BreadcrumbList schema on ${route}`);
    }
    if (types.includes('Article') || types.includes('TechArticle')) {
      articleSchemaPages++;
    }
    if (types.includes('FAQPage')) {
      faqSchemaPages++;
    }

    // Logo & exclusive footer check
    assert.ok(html.includes('机场 Scope') && html.includes('JICHANG SCOPE'), `Brand lockup missing on ${route}`);
    assert.ok(
      html.includes('/about') && html.includes('/review-policy') && html.includes('/affiliate-disclosure') &&
      html.includes('/privacy') && html.includes('/disclaimer') && html.includes('/contact'),
      `Exclusive footer links missing on ${route}`
    );

    // STRICT: Zero frontend sitemap links or "网站地图" text
    assert.ok(!/sitemap\.xml/i.test(html), `Forbidden sitemap.xml reference found in frontend HTML of ${route}`);
    assert.ok(!html.includes('网站地图'), `Forbidden text "网站地图" found in frontend HTML of ${route}`);

    // Images alt check
    const imgTags = html.match(/<img\b[^>]*>/gi) || [];
    for (const img of imgTags) {
      assert.ok(/\balt=["'][^"']+["']/i.test(img), `Image missing non-empty alt on ${route}: ${img}`);
    }

    // Internal link verification (exclude /_astro/ static assets and /favicon.svg and /data/index.json)
    const hrefRegex = /href="(\/[^"#?]*)(?:[#?][^"]*)?"/g;
    let m;
    while ((m = hrefRegex.exec(html)) !== null) {
      const target = m[1].length > 1 ? m[1].replace(/\/+$/, '') : m[1];
      if (
        target.startsWith('/_astro/') ||
        target.startsWith('/brand/') ||
        target === '/favicon.ico' ||
        target === '/favicon.svg' ||
        target === '/favicon-32x32.png' ||
        target === '/favicon-16x16.png' ||
        target === '/apple-touch-icon.png' ||
        target === '/site.webmanifest' ||
        target === '/data/index.json'
      ) continue;
      if (!validRouteSet.has(target) && !validGoSet.has(target)) {
        brokenLinks.push(`${route} -> ${m[1]}`);
      }
    }

    // Non-blank page check
    const textOnly = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    assert.ok(textOnly.length >= 400, `Page ${route} looks too empty (${textOnly.length} text chars)`);
  }
  assert.equal(brokenLinks.length, 0, `Found broken internal links: ${brokenLinks.slice(0, 10).join(', ')}`);
  assert.equal(articleSchemaPages, 176, `Expected 176 Article/TechArticle schema pages, got ${articleSchemaPages}`);
  assert.equal(faqSchemaPages, 118, `Expected 118 FAQPage schema pages, got ${faqSchemaPages}`);
  console.log(`[verify:phase3] SEO/GEO/Layout audit across all 204 built pages PASSED (176 Article/TechArticle, 118 FAQPage, 0 broken links, 0 sitemap UI links).`);

  // 4. Robots.txt, Sitemap.xml & Responsive CSS check
  const robotsTxt = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
  assert.ok(robotsTxt.includes('Disallow: /go/') && robotsTxt.includes(`Sitemap: ${DOMAIN}/sitemap.xml`));

  const sitemapXml = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
  const locs = Array.from(sitemapXml.matchAll(/<loc>(.*?)<\/loc>/g)).map((x) => x[1]);
  assert.equal(locs.length, 204, `Expected 204 <loc> in sitemap.xml, got ${locs.length}`);
  assert.equal(new Set(locs).size, 204, 'Duplicate <loc> found in sitemap.xml');
  for (const loc of locs) {
    assert.ok(!loc.includes('/go/') && !loc.includes('/data/'), `Forbidden internal path in sitemap: ${loc}`);
  }

  const cssFiles = fs.readdirSync(path.join(DIST, '_astro')).filter((f) => f.endsWith('.css'));
  const combinedCss = cssFiles.map((f) => fs.readFileSync(path.join(DIST, '_astro', f), 'utf8')).join('\n');
  assert.ok(combinedCss.includes('960px') && combinedCss.includes('1280px'), 'Missing mobile/tablet responsive breakpoints in built CSS');
  assert.ok(combinedCss.includes('footer-grid') && combinedCss.includes('scope-table-wrap'), 'Missing footer/table responsive rules');
  console.log('[verify:phase3] robots.txt, sitemap.xml (204 URLs), and responsive CSS audit PASSED.');

  // 5. Real HTTP requests across all 102 pages + 23 /go/ 302s + 404s
  const port = 4333;
  const baseUrl = `http://127.0.0.1:${port}`;
  const previewProc = spawn(
    process.execPath,
    [path.join(ROOT, 'scripts', 'local-preview.mjs'), '--host', '127.0.0.1', '--port', String(port)],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }
  );

  try {
    await waitForServer(`${baseUrl}/`);

    for (const route of canonicalRoutes) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `Expected HTTP 200 for ${route}, got ${res.status}`);
    }
    assert.equal((await fetch(`${baseUrl}/robots.txt`)).status, 200);
    assert.equal((await fetch(`${baseUrl}/sitemap.xml`)).status, 200);
    assert.equal((await fetch(`${baseUrl}/favicon.ico`)).status, 200);
    assert.equal((await fetch(`${baseUrl}/favicon.svg`)).status, 200);
    assert.equal((await fetch(`${baseUrl}/site.webmanifest`)).status, 200);
    assert.equal((await fetch(`${baseUrl}/data/index.json`)).status, 200);

    for (const svc of services) {
      const aff = affMap.get(svc.slug);
      const res = await fetch(`${baseUrl}${svc.goPath}`, { redirect: 'manual' });
      const body = await res.text();
      assert.equal(res.status, 302, `Expected 302 for ${svc.goPath}`);
      assert.equal(body, '', `302 must have empty body for ${svc.goPath}`);
      assert.equal(res.headers.get('location'), aff.affiliateUrl, `Location header mismatch for ${svc.goPath}`);
    }

    // Security & 404 checks
    const evilQuery = await fetch(`${baseUrl}/go/shandianshu?url=https://evil.example`, { redirect: 'manual' });
    assert.equal(evilQuery.status, 302);
    assert.equal(evilQuery.headers.get('location'), affMap.get(services[0].slug).affiliateUrl);

    for (const bad of ['/go/unknown-brand', '/go/https://evil.example', '/go/..%2Fetc%2Fpasswd', '/nonexistent-404-page']) {
      const badRes = await fetch(`${baseUrl}${bad}`, { redirect: 'manual' });
      assert.equal(badRes.status, 404, `Expected 404 for ${bad}, got ${badRes.status}`);
      assert.equal(badRes.headers.get('location'), null);
    }

    // Cloudflare Pages Function parity
    const fn = await import('../functions/go/[slug].js');
    for (const svc of services) {
      const aff = affMap.get(svc.slug);
      const r = fn.onRequestGet({ params: { slug: svc.slug } });
      assert.equal(r.status, 302);
      assert.equal(r.headers.get('location'), aff.affiliateUrl);
    }
    assert.equal(fn.onRequestGet({ params: { slug: 'invalid' } }).status, 404);

    console.log('[verify:phase3] Live HTTP 200 (204 pages + robots/sitemap/index) & 23/23 HTTP 302 & 404 security audit PASSED.');
  } finally {
    previewProc.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('[verify:phase3] FAILED:', err);
  process.exit(1);
});
