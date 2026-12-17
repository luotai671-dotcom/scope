import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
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

const OLD_BLUE_HEX = [
  '#0b5fff', '#0949cc', '#0b1623', '#132337', '#22d3ee', '#06b6d4', '#0891b2',
  '#38bdf8', '#67e8f9', '#7dd3fc', '#93c5fd', '#bae6fd', '#bfdbfe', '#f0f9ff',
  '#f3f6fa', '#eff5ff', '#0c4a6e', '#075985', '#1e3a5f', '#3b82f6', '#0e7490',
];

const REQUIRED_FOREST_HEX = [
  '#f1efe7', '#202b27', '#fffefa', '#477a68', '#b77a4d', '#263a32', '#29352f', '#788078', '#dedcd1',
];

function routeToDistHtml(route) {
  if (route === '/') return path.join(DIST, 'index.html');
  return path.join(DIST, route.replace(/^\/+/, ''), 'index.html');
}

async function waitForHttp(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status > 0) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timeout waiting for ${url}`);
}

async function main() {
  const servicesData = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'services.json'), 'utf8'));
  const affiliatesData = JSON.parse(fs.readFileSync(path.join(ROOT, 'server', 'private', 'affiliates.json'), 'utf8'));
  const whitelistData = JSON.parse(fs.readFileSync(path.join(ROOT, 'server', 'private', 'redirect-whitelist.json'), 'utf8'));
  const aiToolsData = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'ai-tools.json'), 'utf8'));
  const aiCategories = aiToolsData.categories || [];
  const aiTools = aiToolsData.tools || [];
  const affMap = new Map(affiliatesData.affiliates.map((a) => [a.slug, a]));
  const services = servicesData.services;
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

  // 1. Visual CSS, Forest palette, zero-blue & responsive rules check
  const cssFiles = fs.readdirSync(path.join(DIST, '_astro')).filter((f) => f.endsWith('.css'));
  const combinedCss = cssFiles.map((f) => fs.readFileSync(path.join(DIST, '_astro', f), 'utf8').toLowerCase()).join('\n');
  for (const hex of [...REQUIRED_FOREST_HEX, '#18382d', '#203f33', '#c6a36a']) {
    assert.ok(combinedCss.includes(hex), `Missing Forest Editorial hex ${hex} in built CSS`);
  }
  for (const old of OLD_BLUE_HEX) {
    assert.ok(!combinedCss.includes(old), `Residual old blue hex ${old} found in CSS`);
  }
  for (const bp of ['1440px', '1280px', '1120px', '960px', '680px', '520px', '1600px', '220px', '280px']) {
    assert.ok(combinedCss.includes(bp), `Missing layout/responsive rule ${bp} in built CSS`);
  }

  // 2. All 102 pages + 404.html + root index.html + public/favicon.svg audit
  const allHtmlRoutes = [...canonicalRoutes, '/404'];
  let anchorCount = 0;
  let totalH2 = 0;
  let totalH3 = 0;
  const seenTitles = new Set();
  const seenDescs = new Set();

  for (const route of allHtmlRoutes) {
    const htmlPath = route === '/404' ? path.join(DIST, '404.html') : routeToDistHtml(route);
    assert.ok(fs.existsSync(htmlPath), `Missing built HTML for ${route}`);
    const html = fs.readFileSync(htmlPath, 'utf8');
    const lower = html.toLowerCase();
    for (const old of OLD_BLUE_HEX) {
      assert.ok(!lower.includes(old), `Residual old blue hex ${old} in ${route}`);
    }

    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    assert.ok(titleMatch && titleMatch[1].trim().length > 0, `Missing title on ${route}`);
    assert.ok(!seenTitles.has(titleMatch[1].trim()), `Duplicate title on ${route}`);
    seenTitles.add(titleMatch[1].trim());

    const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
    assert.ok(descMatch && descMatch[1].trim().length > 10, `Missing description on ${route}`);
    assert.ok(!seenDescs.has(descMatch[1].trim()), `Duplicate description on ${route}`);
    seenDescs.add(descMatch[1].trim());

    const ids = new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g)).map((m) => m[1]));
    const anchors = Array.from(html.matchAll(/href="#([^"]+)"/g)).map((m) => m[1]);
    for (const a of anchors) {
      anchorCount++;
      assert.ok(ids.has(a), `Broken in-page anchor #${a} on ${route}`);
    }

    assert.ok(!/sitemap\.xml/i.test(html) && !html.includes('网站地图'), `Sitemap reference leaked in ${route}`);
    assert.equal((html.match(/<h1[\s>]/gi) || []).length, 1, `Expected 1 H1 on ${route}`);
    totalH2 += (html.match(/<h2[\s>]/gi) || []).length;
    totalH3 += (html.match(/<h3[\s>]/gi) || []).length;

    assert.ok(!html.includes('<svg class="brand-mark"'), `Old inline SVG brand-mark found on ${route}`);
    assert.ok(
      html.includes('src="/brand/logo-icon.svg"') && html.includes('alt="机场 Scope (JICHANG SCOPE) 品牌 Logo"'),
      `Missing unified real static logo asset on ${route}`
    );
    assert.ok(
      html.includes('data-logo-slot="mobile"') && html.includes('data-logo-slot="sidebar"') && html.includes('data-logo-slot="footer"'),
      `Missing mobile/sidebar/footer logo slot on ${route}`
    );

    assert.ok(
      html.includes('href="/favicon.ico?v=20261217"') &&
        html.includes('href="/favicon.svg?v=20261217"') &&
        html.includes('href="/favicon-32x32.png?v=20261217"') &&
        html.includes('href="/favicon-16x16.png?v=20261217"') &&
        html.includes('href="/apple-touch-icon.png?v=20261217"') &&
        html.includes('href="/site.webmanifest?v=20261217"'),
      `Missing versioned (?v=20261217) favicon/manifest <head> tags on ${route}`
    );

    const imgTags = html.match(/<img\b[^>]*>/gi) || [];
    for (const img of imgTags) {
      assert.ok(/\balt=["'][^"']+["']/i.test(img), `Image missing alt on ${route}`);
    }

    if (route === '/404') {
      assert.ok(html.includes('content="noindex, follow"'), '404 page must have noindex, follow');
      assert.ok(!html.includes('rel="canonical"'), '404 page must not emit canonical');
    } else {
      assert.ok(html.includes(`href="${DOMAIN}${route === '/' ? '/' : route}"`), `Canonical check failed on ${route}`);
      const hrefRegex = /href="(\/[^"#?]*)(?:[#?][^"]*)?"/g;
      let m;
      while ((m = hrefRegex.exec(html)) !== null) {
        const t = m[1].length > 1 ? m[1].replace(/\/+$/, '') : m[1];
        if (
          t.startsWith('/_astro/') ||
          t.startsWith('/brand/') ||
          t === '/favicon.ico' ||
          t === '/favicon.svg' ||
          t === '/favicon-32x32.png' ||
          t === '/favicon-16x16.png' ||
          t === '/apple-touch-icon.png' ||
          t === '/site.webmanifest' ||
          t === '/data/index.json'
        ) continue;
        assert.ok(validRouteSet.has(t) || validGoSet.has(t), `Broken internal link ${m[1]} on ${route}`);
      }
    }
  }

  // Budget-topic Stage 3 + Brand Visual Identity checks
  const BUDGET_SLUGS = [
    '/free-airport-guide-2027',
    '/free-airport-vs-paid',
    '/one-yuan-airport-guide',
    '/one-yuan-airport-cost',
    '/one-cent-airport-guide',
    '/one-cent-airport-review',
    '/cheap-airport-guide-2027',
    '/cheap-airport-comparison',
  ];
  const homeBuiltHtml = fs.readFileSync(routeToDistHtml('/'), 'utf8');
  assert.ok(homeBuiltHtml.includes('id="budget-topics-showcase"'), 'Homepage missing #budget-topics-showcase');
  assert.ok(
    homeBuiltHtml.includes('<title>机场 Scope - 专线网络架构与机场服务观察</title>'),
    'Homepage browser <title> must match updated brand title'
  );
  const homeH1Match = homeBuiltHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  assert.ok(homeH1Match, 'Homepage missing <h1>');
  const homeH1Text = homeH1Match[1].replace(/<[^>]+>/g, '').trim();
  assert.notEqual(
    homeH1Text,
    '机场 Scope - 专线网络架构与机场服务观察',
    'Homepage <h1> must be separated from browser <title>'
  );
  assert.ok(homeBuiltHtml.includes('data-logo-slot="mobile"') && homeBuiltHtml.includes('data-logo-slot="sidebar"') && homeBuiltHtml.includes('data-logo-slot="footer"') && homeBuiltHtml.includes('data-logo-slot="hero"'), 'Homepage missing unified BrandLogo slots across mobile/sidebar/hero/footer');
  const err404Html = fs.readFileSync(path.join(DIST, '404.html'), 'utf8');
  assert.ok(err404Html.includes('data-logo-slot="err404"') && err404Html.includes('brand-lockup--light') && err404Html.includes('data-logo-slot="footer"'), '404 page missing unified BrandLogo');
  const sampleArticleHtml = fs.readFileSync(routeToDistHtml('/tech/articles/iepl-dedicated-line'), 'utf8');
  assert.ok(sampleArticleHtml.includes('article-brand-bar') && sampleArticleHtml.includes('data-logo-slot="article"'), 'Article detail page missing light-surface article-brand-bar');

  // Redesigned 4-column Footer check across Homepage, Article, and 404
  const expectedFooterLinks = [
    '/', '/recommend', '/services', '/reviews', '/pricing', '/buying-guide',
    '/tech/iepl', '/tech/iplc', '/tech/vless-reality', '/tech/speed-stability', '/knowledge', '/troubleshooting', '/ai-tools',
    '/tutorials', '/tutorials/windows', '/tutorials/macos', '/tutorials/linux', '/tutorials/ios', '/tutorials/android', '/tutorials/ipados',
    '/about', '/review-policy', '/affiliate-disclosure', '/privacy', '/disclaimer', '/contact',
  ];
  for (const [label, html] of [['Homepage', homeBuiltHtml], ['Article', sampleArticleHtml], ['404', err404Html]]) {
    for (const marker of ['核心频道', '技术专题', '教程与规范', '官方网站：', '保留所有权利 · 本站不提供代理服务端点，仅作网络技术与公开信息观察归档。']) {
      assert.ok(html.includes(marker), `${label} footer missing marker: ${marker}`);
    }
    for (const href of expectedFooterLinks) {
      assert.ok(html.includes(`href="${href}"`), `${label} footer missing link ${href}`);
    }
  }
  const manifestRaw = fs.readFileSync(path.join(DIST, 'site.webmanifest'), 'utf8');
  const manifestData = JSON.parse(manifestRaw);
  assert.equal(manifestData.name, '机场 Scope - 专线网络架构与机场服务观察', 'Manifest name mismatch');
  assert.equal(manifestData.short_name, '机场 Scope', 'Manifest short_name mismatch');
  assert.ok(Array.isArray(manifestData.icons) && manifestData.icons.length >= 2, 'Manifest missing icons');
  for (const icon of manifestData.icons) {
    const iconCleanPath = icon.src.split('?')[0].replace(/^\/+/, '');
    assert.ok(fs.existsSync(path.join(DIST, iconCleanPath)), `Manifest icon missing in dist: ${icon.src}`);
  }
  const icoBufDist = fs.readFileSync(path.join(DIST, 'favicon.ico'));
  assert.equal(icoBufDist.slice(0, 4).toString('hex'), '00000100', 'Invalid ICO header magic');
  assert.equal(icoBufDist.readUInt16LE(4), 3, 'favicon.ico must pack 3 BMP DIB frames (16/32/48)');
  for (const bRoute of BUDGET_SLUGS) {
    assert.ok(homeBuiltHtml.includes(`href="${bRoute}"`), `Homepage missing link to budget topic ${bRoute}`);
    const bHtml = fs.readFileSync(routeToDistHtml(bRoute), 'utf8');
    assert.ok(bHtml.includes('mobile-toc-accordion'), `${bRoute} missing mobile-toc-accordion`);
    assert.ok(bHtml.includes('id="shandianshu-cta"'), `${bRoute} missing #shandianshu-cta`);
    assert.ok(bHtml.includes('href="/go/shandianshu"'), `${bRoute} missing /go/shandianshu CTA`);
    assert.ok(bHtml.includes('/affiliate-disclosure'), `${bRoute} missing /affiliate-disclosure`);
    assert.ok(bHtml.includes('id="related-content-hub"'), `${bRoute} missing #related-content-hub`);
    assert.ok(bHtml.includes('href="/pricing"'), `${bRoute} missing /pricing internal link`);
    assert.ok(bHtml.includes('href="/reviews/shandianshu"'), `${bRoute} missing /reviews/shandianshu internal link`);
    assert.ok(bHtml.includes('href="/tech/iepl"'), `${bRoute} missing /tech/iepl internal link`);
    assert.ok(bHtml.includes('href="/services/shandianshu"'), `${bRoute} missing /services/shandianshu internal link`);
  }

  // Root index.html & favicon.svg & brand SVG check
  const rootHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').toLowerCase();
  const faviconSvg = fs.readFileSync(path.join(ROOT, 'public', 'favicon.svg'), 'utf8').toLowerCase();
  const brandSvgs = fs
    .readdirSync(path.join(ROOT, 'public', 'brand'))
    .filter((f) => f.endsWith('.svg'))
    .map((f) => ({ name: f, text: fs.readFileSync(path.join(ROOT, 'public', 'brand', f), 'utf8').toLowerCase() }));
  for (const old of OLD_BLUE_HEX) {
    assert.ok(!rootHtml.includes(old), `Old blue ${old} in root index.html`);
    assert.ok(!faviconSvg.includes(old), `Old blue ${old} in favicon.svg`);
    for (const bs of brandSvgs) {
      assert.ok(!bs.text.includes(old), `Old blue ${old} in public/brand/${bs.name}`);
    }
  }

  // Zero-AFF-Leak gate across dist/, root index.html, public/, src/
  function walkFiles(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walkFiles(full, out);
      else out.push(full);
    }
    return out;
  }

  const forbiddenTokens = [];
  for (const a of affiliatesData.affiliates) {
    assert.ok(whitelistData.routes[a.slug]?.targetUrl === a.affiliateUrl, `Private whitelist mismatch for ${a.slug}`);
    forbiddenTokens.push(
      { label: `${a.slug}:affiliateUrl`, val: a.affiliateUrl },
      { label: `${a.slug}:allowedHost`, val: a.allowedHost },
      { label: `${a.slug}:inviteCode`, val: a.inviteCode }
    );
  }
  forbiddenTokens.push(
    { label: 'query:?code=', val: '?code=' },
    { label: 'hash:#/?code=', val: '#/?code=' },
    { label: 'hash:#/register?code=', val: '#/register?code=' }
  );

  const scanTargets = [
    ...walkFiles(DIST),
    ...walkFiles(path.join(ROOT, 'public')),
    ...walkFiles(path.join(ROOT, 'src')),
    path.join(ROOT, 'index.html'),
  ];
  let affLeakCount = 0;
  for (const filePath of scanTargets) {
    if (/\.(png|jpg|jpeg|ico|woff2?|webp)$/i.test(filePath)) continue;
    const text = fs.readFileSync(filePath, 'utf8');
    for (const tok of forbiddenTokens) {
      if (text.includes(tok.val)) {
        affLeakCount++;
        throw new Error(`AFF leak detected [${tok.label}] in ${path.relative(ROOT, filePath)}`);
      }
    }
  }
  assert.equal(affLeakCount, 0, 'Zero AFF leaks allowed in frontend/dist/public/src');

  // Ensure zero static /go/ intermediate HTML pages exist and _routes.json routes /go/*
  assert.ok(!fs.existsSync(path.join(DIST, 'go')), 'dist/go must NOT exist (302 redirects must be purely server-side)');
  for (const routesFile of [path.join(ROOT, 'public', '_routes.json'), path.join(DIST, '_routes.json')]) {
    assert.ok(fs.existsSync(routesFile), `Missing ${path.relative(ROOT, routesFile)}`);
    const rc = JSON.parse(fs.readFileSync(routesFile, 'utf8'));
    assert.ok(Array.isArray(rc.include) && rc.include.includes('/go/*'), `${path.relative(ROOT, routesFile)} must include /go/*`);
  }

  // Sponsored + nofollow & external link check across all built HTML files + root index.html
  const htmlFilesToCheck = [...walkFiles(DIST).filter((f) => f.endsWith('.html')), path.join(ROOT, 'index.html')];
  const affHostSet = new Set(affiliatesData.affiliates.map((a) => a.allowedHost));
  let totalGoLinks = 0;
  for (const htmlFile of htmlFilesToCheck) {
    const content = fs.readFileSync(htmlFile, 'utf8');
    for (const forbiddenUi of ['window.alert', '请通过线上站点', '运行 npm run preview', '此页面显示', '<meta http-equiv="refresh"']) {
      assert.ok(!content.includes(forbiddenUi), `Forbidden /go/ alert or simulated redirect "${forbiddenUi}" in ${path.relative(ROOT, htmlFile)}`);
    }
    const goTagRx = /<a\b[^>]*href="(\/go\/[^"]+)"[^>]*>/gi;
    let gm;
    while ((gm = goTagRx.exec(content)) !== null) {
      totalGoLinks++;
      const tag = gm[0];
      const relMatch = tag.match(/\brel="([^"]*)"/i);
      const relTokens = relMatch ? relMatch[1].toLowerCase().split(/\s+/) : [];
      assert.ok(
        relTokens.includes('sponsored') && relTokens.includes('nofollow'),
        `Missing rel="sponsored nofollow" on /go/ link in ${path.relative(ROOT, htmlFile)}: ${tag}`
      );
    }
    const extRx = /<a\b[^>]*href="(https?:\/\/[^"]+)"/gi;
    let em;
    while ((em = extRx.exec(content)) !== null) {
      const extHost = new URL(em[1]).hostname;
      assert.ok(!affHostSet.has(extHost), `External anchor leaked AFF host ${extHost} in ${path.relative(ROOT, htmlFile)}`);
    }
  }
  assert.ok(totalGoLinks > 0, 'Expected at least 1 /go/ anchor in built HTML');

  // Verify sitemap.xml keeps 204 SEO canonical URLs and contains zero /go/ links
  for (const smPath of [path.join(ROOT, 'public', 'sitemap.xml'), path.join(DIST, 'sitemap.xml')]) {
    const smText = fs.readFileSync(smPath, 'utf8');
    const locs = Array.from(smText.matchAll(/<loc>(.*?)<\/loc>/g)).map((x) => x[1]);
    assert.equal(locs.length, 204, `Expected 204 URLs in ${path.relative(ROOT, smPath)}`);
    assert.ok(!locs.some((u) => u.includes('/go/')), `Sitemap ${path.relative(ROOT, smPath)} must not contain /go/ URLs`);
  }

  // AI tools & categories dedicated completeness check
  const requiredPromptTools = [
    'chatgpt',
    'claude',
    'gemini',
    'perplexity',
    'cursor',
    'github-copilot',
    'midjourney',
    'runway',
    'elevenlabs',
    'genspark',
    'notebooklm',
  ];
  const toolSlugSet = new Set(aiTools.map((t) => t.slug));
  for (const reqSlug of requiredPromptTools) {
    assert.ok(toolSlugSet.has(reqSlug), `Missing required AI tool route /ai-tools/${reqSlug}`);
  }
  // AI tools hub 11-module check
  const aiHubHtml = fs.readFileSync(routeToDistHtml('/ai-tools'), 'utf8');
  for (const modId of [
    'ai-categories',
    'ai-featured-tools',
    'ai-latest-articles',
    'ai-directory',
    'ai-beginner-guides',
    'ai-coding-topic',
    'ai-search-topic',
    'ai-media-topic',
    'ai-office-topic',
    'ai-compare-topic',
    'ai-troubleshooting-topic',
  ]) {
    assert.ok(aiHubHtml.includes(`id="${modId}"`), `/ai-tools missing required module #${modId}`);
  }

  for (const cat of aiCategories) {
    const catHtml = fs.readFileSync(routeToDistHtml(cat.href), 'utf8');
    for (const marker of ['一、分类定位与技术背景', '二、核心选型评估维度', '三、推荐工程化工作流', '四、跨境网络访问与分流稳定性提示']) {
      assert.ok(catHtml.includes(marker), `AI category ${cat.slug} missing section ${marker}`);
    }
    assert.ok(catHtml.includes('/ai-tools/articles/'), `AI category ${cat.slug} missing bidirectional links to /ai-tools/articles/`);
  }
  for (const tool of aiTools) {
    const toolHtml = fs.readFileSync(routeToDistHtml(tool.href), 'utf8');
    const stripped = toolHtml.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    assert.ok(stripped.length >= 1500, `AI tool ${tool.slug} rendered text too short (${stripped.length})`);
    for (const marker of ['一、产品定位与发展背景', '八、免费与付费方案对比', '十二、同类产品横向对比', '十三、官方资料与参考来源', '十四、相关文章推荐与稳定网络接入参考']) {
      assert.ok(toolHtml.includes(marker), `AI tool ${tool.slug} missing section ${marker}`);
    }
    for (const reqHref of [`/ai-tools/category/${tool.categoryId}`, '/ai-tools/articles/', '/tutorials/clients/', '/services/shandianshu', '/go/shandianshu', '/affiliate-disclosure']) {
      assert.ok(toolHtml.includes(reqHref), `AI tool ${tool.slug} missing cross-link ${reqHref}`);
    }
    assert.ok(toolHtml.includes('商业推广') && toolHtml.includes('第三方'), `AI tool ${tool.slug} missing third-party commercial disclosure`);
  }
  assert.equal(aiArticleFiles.length, aiTools.length * 3, `Expected ${aiTools.length * 3} AI article files`);
  for (const f of aiArticleFiles) {
    const slug = f.replace(/\.md$/, '');
    const artHtml = fs.readFileSync(routeToDistHtml(`/ai-tools/articles/${slug}`), 'utf8');
    const stripped = artHtml.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    assert.ok(stripped.length >= 1800, `AI article ${slug} rendered text too short (${stripped.length})`);
    assert.ok(artHtml.includes('id="article-faq"') || artHtml.includes('常见问题'), `AI article ${slug} missing FAQ section`);
    for (const reqHref of ['/ai-tools/category/', '/tutorials/clients/', '/services/shandianshu', '/go/shandianshu', '/affiliate-disclosure']) {
      assert.ok(artHtml.includes(reqHref), `AI article ${slug} missing cross-link ${reqHref}`);
    }
  }

  assert.equal(budgetTopicFiles.length, 8, `Expected 8 budget-topic article files, got ${budgetTopicFiles.length}`);
  for (const f of budgetTopicFiles) {
    const slug = f.replace(/\.md$/, '');
    const bHtml = fs.readFileSync(routeToDistHtml(`/${slug}`), 'utf8');
    const stripped = bHtml.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    assert.ok(stripped.length >= 1400, `Budget topic ${slug} rendered text too short (${stripped.length})`);
    assert.ok(bHtml.includes('id="article-faq"') && bHtml.includes('id="budget-topics-nav"'), `Budget topic ${slug} missing FAQ or cross-topic navigation`);
  }

  console.log(
    `[verify:final] 1/2 Visual, SEO, 404, Zero-AFF-Leak (${scanTargets.length} files), ${totalGoLinks} /go/ links (100% rel="sponsored nofollow"), AI Tools (${aiCategories.length} categories / ${aiTools.length} tools / ${aiArticleFiles.length} AI articles), Budget Topics (${budgetTopicFiles.length}), sitemap (204 SEO / 0 /go/) & ${anchorCount} anchor checks across 205 HTML files PASSED (H1:205, H2:${totalH2}, H3:${totalH3}).`
  );

  // 3. Live HTTP verification for 15 page categories + all 102 canonical routes + 23x 302 + 404
  const port = 4335;
  const baseUrl = `http://127.0.0.1:${port}`;
  const previewProc = spawn(
    process.execPath,
    [path.join(ROOT, 'scripts', 'local-preview.mjs'), '--host', '127.0.0.1', '--port', String(port)],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }
  );

  try {
    await waitForHttp(`${baseUrl}/`);

    const namedChecks = [
      '/',
      '/recommend',
      '/services',
      '/reviews',
      '/services/shandianshu',
      '/pricing',
      '/tech/iepl',
      '/tech/iplc',
      '/tech/vless-reality',
      '/tutorials',
      '/ai-tools',
      '/ai-tools/category/ai-chat',
      '/ai-tools/chatgpt',
      '/ai-tools/claude',
      '/ai-tools/gemini',
      '/ai-tools/perplexity',
      '/ai-tools/cursor',
      '/ai-tools/github-copilot',
      '/ai-tools/midjourney',
      '/ai-tools/runway',
      '/ai-tools/elevenlabs',
      '/ai-tools/genspark',
      '/ai-tools/notebooklm',
      '/knowledge',
      '/tech/articles/iepl-dedicated-line',
    ];
    for (const p of namedChecks) {
      const r = await fetch(`${baseUrl}${p}`);
      assert.equal(r.status, 200, `Named page ${p} must return 200`);
    }

    for (const route of canonicalRoutes) {
      const r = await fetch(`${baseUrl}${route}`);
      assert.equal(r.status, 200, `Canonical route ${route} must return 200`);
    }

    assert.equal((await fetch(`${baseUrl}/robots.txt`)).status, 200);
    assert.equal((await fetch(`${baseUrl}/sitemap.xml`)).status, 200);
    for (const brandAsset of [
      '/favicon.ico?v=20261217',
      '/favicon.svg?v=20261217',
      '/favicon-32x32.png?v=20261217',
      '/favicon-16x16.png?v=20261217',
      '/apple-touch-icon.png?v=20261217',
      '/site.webmanifest?v=20261217',
      '/brand/logo-icon.svg',
      '/brand/logo-icon-192.png',
      '/brand/logo-icon-512.png',
      '/brand/logo-horizontal.svg',
      '/brand/logo-horizontal-light.svg',
      '/brand/logo-horizontal.png',
      '/brand/logo-horizontal-light.png',
    ]) {
      const ar = await fetch(`${baseUrl}${brandAsset}`);
      assert.equal(ar.status, 200, `Brand asset ${brandAsset} must return 200`);
      assert.equal(ar.headers.get('cache-control'), 'no-cache', `Expected Cache-Control: no-cache for ${brandAsset}`);
      const buf = await ar.arrayBuffer();
      assert.ok(buf.byteLength > 200, `Brand asset ${brandAsset} returned unexpected small payload (${buf.byteLength}B)`);
      const ct = ar.headers.get('content-type') || '';
      const cleanPath = brandAsset.split('?')[0];
      if (cleanPath.endsWith('.svg')) assert.ok(ct.includes('image/svg+xml'), `Bad content-type for ${brandAsset}: ${ct}`);
      if (cleanPath.endsWith('.png')) assert.ok(ct.includes('image/png'), `Bad content-type for ${brandAsset}: ${ct}`);
      if (cleanPath.endsWith('.ico')) assert.ok(ct.includes('image/x-icon'), `Bad content-type for ${brandAsset}: ${ct}`);
      if (cleanPath.endsWith('.webmanifest')) assert.ok(ct.includes('application/manifest+json'), `Bad content-type for ${brandAsset}: ${ct}`);
    }

    const notFoundRes = await fetch(`${baseUrl}/nonexistent-404`);
    assert.equal(notFoundRes.status, 404, 'Missing route must return HTTP 404');
    const notFoundBody = await notFoundRes.text();
    assert.ok(notFoundBody.includes('HTTP 404') && notFoundBody.includes('机场 Scope'), '404 response must serve styled Forest Editorial 404 page');

    const logFile = path.join(ROOT, 'server', 'private', 'logs', 'go-redirects.jsonl');
    const initialLogLines = fs.existsSync(logFile)
      ? fs.readFileSync(logFile, 'utf8').trim().split(/\r?\n/).filter(Boolean).length
      : 0;

    const redirectReport = [];
    for (const svc of services) {
      const aff = affMap.get(svc.slug);
      assert.ok(aff, `Missing private affiliate config for ${svc.slug}`);
      const r = await fetch(`${baseUrl}${svc.goPath}`, { redirect: 'manual' });
      const body = await r.text();
      assert.equal(r.status, 302, `Expected 302 (never 301) for ${svc.goPath}`);
      assert.equal(r.statusText, 'Found', `Expected HTTP statusText "Found" for ${svc.goPath}`);
      assert.equal(body, '', `Expected empty body for ${svc.goPath}`);
      assert.equal(r.headers.get('content-length'), '0', `Expected Content-Length: 0 for ${svc.goPath}`);
      assert.ok(!String(r.headers.get('content-type') || '').toLowerCase().includes('text/html'), `302 response must not be HTML for ${svc.goPath}`);
      const loc = r.headers.get('location') || '';
      assert.equal(loc, aff.affiliateUrl, `Location mismatch for ${svc.goPath}`);
      assert.ok(loc.startsWith(`https://${aff.allowedHost}`), `Host mismatch for ${svc.goPath}`);
      assert.ok(loc.includes(aff.inviteCode) && loc.includes('code='), `Invite code missing in Location for ${svc.goPath}`);
      assert.equal(r.headers.get('x-scope-redirect'), 'whitelist-302');
      assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
      assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow');

      const rHeadSvc = await fetch(`${baseUrl}${svc.goPath}`, { method: 'HEAD', redirect: 'manual' });
      assert.equal(rHeadSvc.status, 302, `Expected HEAD 302 for ${svc.goPath}`);
      assert.equal(rHeadSvc.headers.get('location'), aff.affiliateUrl);

      const hashRouteType = loc.includes('#/register?code=') ? '#/register?code=<redacted>' : '#/?code=<redacted>';
      redirectReport.push({
        rank: svc.rank,
        name: svc.name,
        goPath: svc.goPath,
        getStatus: r.status,
        headStatus: rHeadSvc.status,
        hashRouteType,
        locationMatched: loc === aff.affiliateUrl,
        invitePreserved: loc.includes(aff.inviteCode),
        couponLabel: svc.couponLabel,
      });
    }
    console.log('[verify:final] 23-brand 302 matrix (sanitized):', JSON.stringify(redirectReport));

    // Trailing slash on /go/shandianshu/ also returns direct 302 Found
    const rSlash = await fetch(`${baseUrl}/go/shandianshu/`, { redirect: 'manual' });
    assert.equal(rSlash.status, 302);
    assert.equal(rSlash.statusText, 'Found');
    assert.equal(await rSlash.text(), '');
    assert.equal(rSlash.headers.get('location'), affMap.get('shandianshu').affiliateUrl);

    // HEAD support on /go/<slug>
    const headRes = await fetch(`${baseUrl}/go/shandianshu`, { method: 'HEAD', redirect: 'manual' });
    assert.equal(headRes.status, 302, 'HEAD /go/shandianshu must return 302');
    assert.equal(headRes.headers.get('location'), affMap.get('shandianshu').affiliateUrl);
    assert.equal(await headRes.text(), '', 'HEAD /go/shandianshu must return empty body');

    // Method hardening: POST /go/shandianshu must return 405
    const postRes = await fetch(`${baseUrl}/go/shandianshu`, { method: 'POST', redirect: 'manual' });
    assert.equal(postRes.status, 405, 'POST /go/shandianshu must return 405');
    assert.equal(postRes.headers.get('allow'), 'GET, HEAD');

    // Open-redirect defense checks
    for (const qPath of [
      '/go/shandianshu?url=https://evil.example',
      '/go/shandianshu?redirect=https://evil.example',
      '/go/shandianshu?next=//evil.example',
    ]) {
      const qRes = await fetch(`${baseUrl}${qPath}`, { redirect: 'manual' });
      assert.equal(qRes.status, 302);
      assert.equal(qRes.headers.get('location'), affMap.get('shandianshu').affiliateUrl);
    }
    for (const badPath of [
      '/go/https://evil.example',
      '/go//evil.example',
      '/go/%2F%2Fevil.example',
      '/go/..%2Fetc%2Fpasswd',
      '/go/SHANDIANSHU',
      '/go/unknown-brand',
    ]) {
      const bRes = await fetch(`${baseUrl}${badPath}`, { redirect: 'manual' });
      assert.equal(bRes.status, 404, `Open-redirect/invalid path ${badPath} must return 404`);
      assert.equal(bRes.headers.get('location'), null);
    }

    // Anti-cloaking parity check: desktop browser, Googlebot, Bingbot receive identical 302 Found response
    const userAgents = [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    ];
    for (const ua of userAgents) {
      const uaRes = await fetch(`${baseUrl}/go/shandianshu`, {
        redirect: 'manual',
        headers: { 'User-Agent': ua },
      });
      assert.equal(uaRes.status, 302, `Zero-cloaking check failed for UA: ${ua}`);
      assert.equal(uaRes.statusText, 'Found');
      assert.equal(uaRes.headers.get('location'), affMap.get('shandianshu').affiliateUrl);
      assert.equal(uaRes.headers.get('x-robots-tag'), 'noindex, nofollow');
      assert.equal(await uaRes.text(), '');
    }

    // Verify private structured access logs exist and contain zero AFF URLs/invite codes
    assert.ok(fs.existsSync(logFile), 'Missing server/private/logs/go-redirects.jsonl after 302 requests');
    const allLogLines = fs.readFileSync(logFile, 'utf8').trim().split(/\r?\n/).filter(Boolean);
    const newLogs = allLogLines.slice(initialLogLines).map((l) => JSON.parse(l));
    assert.ok(newLogs.some((e) => e.status === 302 && e.method === 'GET' && e.slug === 'shandianshu' && e.outcome === 'redirect_302'), 'Missing GET 302 audit log');
    assert.ok(newLogs.some((e) => e.status === 302 && e.method === 'HEAD' && e.slug === 'shandianshu'), 'Missing HEAD 302 audit log');
    assert.ok(newLogs.some((e) => e.status === 405 && e.method === 'POST' && e.outcome === 'method_not_allowed'), 'Missing POST 405 audit log');
    assert.ok(newLogs.some((e) => e.status === 404), 'Missing 404 audit log');
    const rawNewLogs = allLogLines.slice(initialLogLines).join('\n');
    for (const a of affiliatesData.affiliates) {
      assert.ok(!rawNewLogs.includes(a.affiliateUrl), `Server redirect log leaked affiliateUrl for ${a.slug}`);
      assert.ok(!rawNewLogs.includes(a.inviteCode), `Server redirect log leaked inviteCode for ${a.slug}`);
    }

    // Cloudflare Pages Function parity (GET, HEAD, POST 405, 404)
    const cfGo = await import('../functions/go/[slug].js');
    for (const svc of services) {
      const aff = affMap.get(svc.slug);
      const rGet = cfGo.onRequestGet({ params: { slug: svc.slug }, request: { method: 'GET', headers: new Headers() } });
      assert.equal(rGet.status, 302);
      assert.equal(rGet.headers.get('location'), aff.affiliateUrl);
    }
    for (const ua of userAgents) {
      const rUa = cfGo.onRequestGet({
        params: { slug: 'shandianshu' },
        request: { method: 'GET', headers: new Headers({ 'User-Agent': ua }) },
      });
      assert.equal(rUa.status, 302);
      assert.equal(rUa.headers.get('location'), affMap.get('shandianshu').affiliateUrl);
    }
    assert.equal(
      cfGo.onRequestGet({ params: { slug: ' shandianshu ' }, request: { method: 'GET', headers: new Headers() } }).status,
      404
    );
    const rHead = cfGo.onRequestHead({ params: { slug: 'shandianshu' }, request: { method: 'HEAD', headers: new Headers() } });
    assert.equal(rHead.status, 302);
    assert.equal(rHead.headers.get('location'), affMap.get('shandianshu').affiliateUrl);
    const rPost = cfGo.onRequest({ params: { slug: 'shandianshu' }, request: { method: 'POST', headers: new Headers() } });
    assert.equal(rPost.status, 405);
    assert.equal(rPost.headers.get('allow'), 'GET, HEAD');

    console.log('[verify:final] 2/2 Live HTTP 200 (204 routes + robots/sitemap), styled 404, 23/23 HTTP 302 (GET/HEAD/405/CF parity) & sanitized server redirect logs PASSED.');
  } finally {
    previewProc.kill('SIGTERM');
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('[verify:final] FAILED:', err);
  process.exit(1);
});
