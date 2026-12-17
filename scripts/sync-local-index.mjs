import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const EXPECTED_ORDER = [
  '闪电鼠',
  '大佬云',
  '榴莲云',
  '神行加速',
  '环球梯',
  '云界线',
  '极连云',
  '光速云',
  '暮光加速',
  '飞V',
  '瞬云',
  '灵动云',
  '星岛梦',
  '光年梯',
  '速界',
  '二猫云',
  '浪网',
  '梯子云',
  '鲲鹏加速',
  '隐形人',
  '闪跃',
  '边缘节点',
  '云图',
];

const MANDATORY_TOP7_SLUGS = {
  1: 'shandianshu',
  2: 'dalaoyun',
  3: 'liulianyun',
  4: 'shenxing',
  5: 'huanqiuti',
  6: 'yunjiexian',
  7: 'jilianyun',
};

const POLICY_PAGES = [
  { label: '关于本站', href: '/about' },
  { label: '评测标准', href: '/review-policy' },
  { label: '商业推广声明', href: '/affiliate-disclosure' },
  { label: '隐私政策', href: '/privacy' },
  { label: '免责声明', href: '/disclaimer' },
  { label: '联系方式', href: '/contact' },
];

function readJson(relPath) {
  const fullPath = path.join(ROOT, relPath);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function writeJson(relPath, data) {
  const fullPath = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function writeText(relPath, content) {
  const fullPath = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`[sync-local-index] Integrity error: ${message}`);
  }
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw };
  const yamlText = match[1];
  const body = match[2].trim();
  const meta = {};
  const lines = yamlText.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    let val = kv[2].trim();

    if (val === '') {
      const arr = [];
      while (i + 1 < lines.length && /^\s*-\s+/.test(lines[i + 1])) {
        i++;
        let item = lines[i].replace(/^\s*-\s+/, '').trim();
        if ((item.startsWith('"') && item.endsWith('"')) || (item.startsWith("'") && item.endsWith("'"))) {
          item = item.slice(1, -1);
        }
        arr.push(item);
      }
      meta[key] = arr;
      continue;
    }

    if (val.startsWith('[') && val.endsWith(']')) {
      try {
        meta[key] = JSON.parse(val);
      } catch {
        meta[key] = val
          .slice(1, -1)
          .split(',')
          .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
          .filter(Boolean);
      }
    } else if (val === 'true' || val === 'false') {
      meta[key] = val === 'true';
    } else if (/^\d+$/.test(val)) {
      meta[key] = Number(val);
    } else {
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      meta[key] = val;
    }
  }
  return { meta, body };
}

function loadMarkdownCollection(dirName) {
  const dirPath = path.join(ROOT, 'src', 'content', dirName);
  if (!fs.existsSync(dirPath)) return [];
  const files = fs.readdirSync(dirPath).filter((f) => f.endsWith('.md')).sort();
  return files.map((file) => {
    const raw = fs.readFileSync(path.join(dirPath, file), 'utf8');
    const { meta } = parseFrontmatter(raw);
    const slug = meta.slug || file.replace(/\.md$/, '');
    return { ...meta, slug };
  });
}

function main() {
  const servicesData = readJson('src/data/services.json');
  const affiliatesData = readJson('server/private/affiliates.json');
  const aiToolsData = readJson('src/data/ai-tools.json');
  const navigationData = readJson('src/data/navigation.json');

  const services = servicesData.services;
  const affiliates = affiliatesData.affiliates;
  const aiCategories = aiToolsData.categories || [];
  const aiTools = aiToolsData.tools || [];
  assert(Array.isArray(services), 'services.json must contain a services array');
  assert(services.length === 23, `Expected 23 services, got ${services.length}`);
  assert(Array.isArray(affiliates) && affiliates.length === 23, 'server/private/affiliates.json must contain 23 affiliates');
  assert(aiCategories.length === 10, `Expected 10 AI categories, got ${aiCategories.length}`);
  assert(aiTools.length >= 20, `Expected >= 20 AI tools, got ${aiTools.length}`);

  const affiliateMap = new Map();
  for (const aff of affiliates) {
    assert(typeof aff.slug === 'string' && /^[a-z0-9-]+$/.test(aff.slug), `Invalid affiliate slug "${aff.slug}"`);
    assert(!affiliateMap.has(aff.slug), `Duplicate affiliate slug "${aff.slug}"`);
    affiliateMap.set(aff.slug, aff);
  }

  const seenSlugs = new Set();
  const seenIds = new Set();
  const allowedHostSet = new Set();
  const routes = {};
  const serviceMap = new Map();

  services.forEach((svc, idx) => {
    const expectedRank = idx + 1;
    assert(svc.rank === expectedRank, `Rank mismatch at index ${idx}: got ${svc.rank}, expected ${expectedRank}`);
    assert(
      svc.name === EXPECTED_ORDER[idx],
      `Brand order mismatch at rank ${expectedRank}: got "${svc.name}", expected "${EXPECTED_ORDER[idx]}"`
    );
    assert(typeof svc.slug === 'string' && /^[a-z0-9-]+$/.test(svc.slug), `Invalid slug "${svc.slug}" for ${svc.name}`);
    assert(svc.id === svc.slug, `id must equal slug for ${svc.name}`);
    assert(!seenSlugs.has(svc.slug), `Duplicate slug "${svc.slug}"`);
    assert(!seenIds.has(svc.id), `Duplicate id "${svc.id}"`);
    assert(!Object.prototype.hasOwnProperty.call(svc, 'affiliateUrl'), `Public services.json must NOT contain affiliateUrl for ${svc.name}`);
    assert(!Object.prototype.hasOwnProperty.call(svc, 'inviteCode'), `Public services.json must NOT contain inviteCode for ${svc.name}`);
    seenSlugs.add(svc.slug);
    seenIds.add(svc.id);
    serviceMap.set(svc.id, svc);

    if (MANDATORY_TOP7_SLUGS[expectedRank]) {
      assert(
        svc.slug === MANDATORY_TOP7_SLUGS[expectedRank],
        `Rank ${expectedRank} must use slug "${MANDATORY_TOP7_SLUGS[expectedRank]}", got "${svc.slug}"`
      );
    }

    assert(svc.goPath === `/go/${svc.slug}`, `goPath mismatch for ${svc.name}`);
    assert(svc.detailPath === `/services/${svc.slug}`, `detailPath mismatch for ${svc.name}`);
    assert(typeof svc.startingPrice === 'number' && svc.startingPrice > 0, `Invalid price for ${svc.name}`);
    assert(svc.protocol === 'VLESS', `Protocol must be VLESS for ${svc.name}`);

    const aff = affiliateMap.get(svc.slug);
    assert(aff, `Missing server/private/affiliates.json entry for ${svc.name} (${svc.slug})`);
    assert(aff.rank === svc.rank && aff.name === svc.name && aff.id === svc.id, `Affiliate metadata mismatch for ${svc.name}`);
    assert(typeof aff.inviteCode === 'string' && aff.inviteCode.length >= 4, `Missing inviteCode in private config for ${svc.name}`);
    assert(typeof aff.affiliateUrl === 'string' && aff.affiliateUrl.startsWith('https://'), `affiliateUrl must start with https:// for ${svc.name}`);
    assert(aff.affiliateUrl.includes('#/') && aff.affiliateUrl.includes('code=') && aff.affiliateUrl.includes(aff.inviteCode), `affiliateUrl must retain #/ and code= for ${svc.name}`);

    const parsed = new URL(aff.affiliateUrl);
    allowedHostSet.add(parsed.hostname);

    routes[svc.slug] = {
      slug: svc.slug,
      name: svc.name,
      rank: svc.rank,
      targetUrl: aff.affiliateUrl,
      allowedHost: parsed.hostname,
    };
  });

  // Sync all 6 content collections dynamically (auto-adds new docs & purges deleted docs)
  const profileDocs = loadMarkdownCollection('service-profiles');
  const reviewDocs = loadMarkdownCollection('reviews');
  const techDocs = loadMarkdownCollection('tech').sort((a, b) => (a.readingOrder || 99) - (b.readingOrder || 99));
  const tutorialDocs = loadMarkdownCollection('tutorials');
  const aiArticleDocs = loadMarkdownCollection('ai-articles');
  const budgetTopicDocs = loadMarkdownCollection('budget-topics');

  const expectedBudgetSlugs = new Set([
    'free-airport-guide-2027',
    'free-airport-vs-paid',
    'one-yuan-airport-guide',
    'one-yuan-airport-cost',
    'one-cent-airport-guide',
    'one-cent-airport-review',
    'cheap-airport-guide-2027',
    'cheap-airport-comparison',
  ]);
  assert(budgetTopicDocs.length === 8, `Expected 8 budget-topic articles, got ${budgetTopicDocs.length}`);
  const budgetTopicOrder = { free: 1, 'one-yuan': 2, 'one-cent': 3, cheap: 4 };
  const sortedBudgetDocs = [...budgetTopicDocs].sort((a, b) => {
    const ta = budgetTopicOrder[a.topicId] ?? 9;
    const tb = budgetTopicOrder[b.topicId] ?? 9;
    if (ta !== tb) return ta - tb;
    return (a.articleOrder || 9) - (b.articleOrder || 9);
  });
  for (const bd of sortedBudgetDocs) {
    assert(expectedBudgetSlugs.has(bd.slug), `Unexpected budget-topic slug "${bd.slug}"`);
  }

  const aiToolOrder = new Map(aiTools.map((t, idx) => [t.slug, idx]));
  const aiStageOrder = { beginner: 0, 'deep-dive': 1, advanced: 2 };
  const aiToolStages = new Map();
  for (const a of aiArticleDocs) {
    assert(aiToolOrder.has(a.toolSlug), `AI article "${a.slug}" references unknown toolSlug "${a.toolSlug}"`);
    assert(Object.prototype.hasOwnProperty.call(aiStageOrder, a.stage), `AI article "${a.slug}" has invalid stage "${a.stage}"`);
    if (!aiToolStages.has(a.toolSlug)) aiToolStages.set(a.toolSlug, new Set());
    aiToolStages.get(a.toolSlug).add(a.stage);
  }
  assert(
    aiArticleDocs.length === aiTools.length * 3,
    `Expected ${aiTools.length * 3} AI articles (3 per tool), got ${aiArticleDocs.length}`
  );
  for (const tool of aiTools) {
    const stages = aiToolStages.get(tool.slug);
    assert(
      stages && stages.size === 3 && stages.has('beginner') && stages.has('deep-dive') && stages.has('advanced'),
      `AI tool "${tool.slug}" must have beginner, deep-dive, and advanced articles`
    );
  }
  const sortedAiArticles = [...aiArticleDocs].sort((a, b) => {
    const ta = aiToolOrder.get(a.toolSlug) ?? 999;
    const tb = aiToolOrder.get(b.toolSlug) ?? 999;
    if (ta !== tb) return ta - tb;
    return (aiStageOrder[a.stage] ?? 9) - (aiStageOrder[b.stage] ?? 9);
  });

  const syncedArticles = [];
  const seenArticleUrls = new Set();

  for (const t of techDocs) {
    for (const refId of t.relatedServiceIds || []) {
      assert(seenIds.has(refId), `Tech article "${t.slug}" references unknown service id "${refId}"`);
    }
    const href = `/tech/articles/${t.slug}`;
    assert(!seenArticleUrls.has(href), `Duplicate article href ${href}`);
    seenArticleUrls.add(href);

    syncedArticles.push({
      id: `tech-${t.slug}`,
      slug: t.slug,
      type: 'tech',
      title: t.title,
      category: t.category || '技术专题',
      topicChannel: t.topicChannel || '/knowledge',
      href,
      publishedAt: t.publishedAt || '2026-12-17',
      summary: t.summary,
      relatedServiceIds: Array.isArray(t.relatedServiceIds) ? t.relatedServiceIds : [],
      tags: Array.isArray(t.tags) ? t.tags : [],
    });
  }

  for (const tut of tutorialDocs) {
    for (const refId of tut.relatedServiceIds || []) {
      assert(seenIds.has(refId), `Tutorial "${tut.slug}" references unknown service id "${refId}"`);
    }
    const href = `/tutorials/clients/${tut.slug}`;
    assert(!seenArticleUrls.has(href), `Duplicate article href ${href}`);
    seenArticleUrls.add(href);

    syncedArticles.push({
      id: `tutorial-${tut.slug}`,
      slug: tut.slug,
      type: 'tutorial',
      title: tut.title,
      category: '软件教程',
      os: tut.os,
      clientName: tut.clientName,
      href,
      publishedAt: tut.publishedAt || '2026-12-17',
      summary: tut.summary,
      relatedServiceIds: Array.isArray(tut.relatedServiceIds) ? tut.relatedServiceIds : [],
      tags: Array.isArray(tut.tags) ? tut.tags : [],
    });
  }

  const sortedReviews = [...reviewDocs].sort((a, b) => {
    const ra = serviceMap.get(a.serviceId)?.rank ?? 99;
    const rb = serviceMap.get(b.serviceId)?.rank ?? 99;
    return ra - rb;
  });

  for (const rev of sortedReviews) {
    assert(seenIds.has(rev.serviceId), `Review "${rev.slug}" references unknown serviceId "${rev.serviceId}"`);
    const svc = serviceMap.get(rev.serviceId);
    const href = `/reviews/${rev.slug}`;
    assert(!seenArticleUrls.has(href), `Duplicate article href ${href}`);
    seenArticleUrls.add(href);

    syncedArticles.push({
      id: `review-${rev.slug}`,
      slug: rev.slug,
      type: 'review',
      serviceId: rev.serviceId,
      title: rev.title,
      category: '机场测评',
      verdictTag: rev.verdictTag || '',
      href,
      publishedAt: rev.publishedAt || '2026-12-17',
      summary: rev.summary,
      relatedServiceIds: [rev.serviceId],
      tags: [svc.name, svc.lineType, svc.protocol, rev.verdictTag].filter(Boolean),
    });
  }

  for (const aiArt of sortedAiArticles) {
    const href = `/ai-tools/articles/${aiArt.slug}`;
    assert(!seenArticleUrls.has(href), `Duplicate article href ${href}`);
    seenArticleUrls.add(href);

    syncedArticles.push({
      id: `ai-${aiArt.slug}`,
      slug: aiArt.slug,
      type: 'ai-article',
      toolSlug: aiArt.toolSlug,
      toolName: aiArt.toolName,
      stage: aiArt.stage,
      stageLabel: aiArt.stageLabel,
      title: aiArt.title,
      category: aiArt.categoryName || 'AI 工具教程',
      href,
      publishedAt: aiArt.publishedAt || '2026-12-17',
      summary: aiArt.metaDescription,
      relatedServiceIds: [],
      tags: Array.isArray(aiArt.keywords) ? aiArt.keywords : [],
    });
  }

  for (const bd of sortedBudgetDocs) {
    const href = `/${bd.slug}`;
    assert(!seenArticleUrls.has(href), `Duplicate article href ${href}`);
    seenArticleUrls.add(href);

    syncedArticles.push({
      id: `budget-${bd.slug}`,
      slug: bd.slug,
      type: 'budget-topic',
      topicId: bd.topicId,
      articleOrder: bd.articleOrder,
      title: bd.title,
      category: bd.topicName,
      href,
      publishedAt: bd.publishedAt || '2026-12-17',
      summary: bd.metaDescription,
      relatedServiceIds: [],
      tags: Array.isArray(bd.keywords) ? bd.keywords : [],
    });
  }

  writeJson('src/data/articles.json', { articles: syncedArticles });

  const navGroups = navigationData.groups || [];
  const navItems = navGroups.flatMap((g) => g.items || []);
  assert(navItems.length === 22, `Expected 22 navigation items, got ${navItems.length}`);

  const generatedAt = servicesData.rankingPolicy?.lockedAt || new Date().toISOString().slice(0, 10);
  const allowedHosts = Array.from(allowedHostSet).sort();

  const redirectWhitelist = {
    schemaVersion: '1.0.0',
    generatedAt,
    allowedHosts,
    routes,
  };
  writeJson('server/private/redirect-whitelist.json', redirectWhitelist);
  fs.writeFileSync(
    path.join(ROOT, 'server', 'private', 'redirect-whitelist.mjs'),
    `export default ${JSON.stringify(redirectWhitelist, null, 2)};\n`,
    'utf8'
  );

  // Build canonical URL registry & generate public/sitemap.xml (excluding /go/* and /data/*)
  const siteDomain = servicesData.site.domain.replace(/\/+$/, '');
  const sitemapEntries = [];
  const seenLocs = new Set();

  function addSitemapEntry(relPath, changefreq, priority, lastmod = generatedAt) {
    const norm = relPath === '/' ? '/' : relPath.replace(/\/+$/, '');
    assert(!norm.startsWith('/go/') && !norm.startsWith('/data/'), `Sitemap must exclude internal path: ${norm}`);
    const loc = `${siteDomain}${norm}`;
    assert(!seenLocs.has(loc), `Duplicate sitemap URL: ${loc}`);
    seenLocs.add(loc);
    sitemapEntries.push({ loc, lastmod, changefreq, priority });
  }

  for (const item of navItems) {
    const prio = item.href === '/' ? '1.0' : ['/recommend', '/services', '/reviews', '/pricing'].includes(item.href) ? '0.9' : '0.8';
    addSitemapEntry(item.href, 'weekly', prio);
  }
  for (const p of POLICY_PAGES) {
    addSitemapEntry(p.href, 'monthly', '0.5');
  }
  for (const svc of services) {
    addSitemapEntry(svc.detailPath, 'weekly', svc.rank <= 7 ? '0.85' : '0.75');
  }
  for (const art of syncedArticles) {
    const prio = art.type === 'tech' || art.type === 'tutorial' || art.type === 'ai-article' || art.type === 'budget-topic' ? '0.8' : '0.75';
    addSitemapEntry(art.href, 'weekly', prio, art.publishedAt || generatedAt);
  }
  for (const cat of aiCategories) {
    assert(cat.href === `/ai-tools/category/${cat.slug}`, `Invalid AI category href: ${cat.href}`);
    addSitemapEntry(cat.href, 'weekly', '0.8', aiToolsData.updatedAt || generatedAt);
  }
  for (const tool of aiTools) {
    assert(tool.href === `/ai-tools/${tool.slug}`, `Invalid AI tool href: ${tool.href}`);
    addSitemapEntry(tool.href, 'weekly', '0.8', aiToolsData.updatedAt || generatedAt);
  }

  const xmlLines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapEntries.map(
      (e) =>
        `  <url><loc>${escapeXml(e.loc)}</loc><lastmod>${escapeXml(e.lastmod)}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`
    ),
    '</urlset>',
    '',
  ];
  writeText('public/sitemap.xml', xmlLines.join('\n'));

  const prices = services.map((s) => s.startingPrice);
  const ieplServices = services.filter((s) => s.lineType.includes('IEPL'));
  const iplcServices = services.filter((s) => s.lineType.includes('IPLC'));
  const unprovidedLineServices = services.filter((s) => !s.lineProvided || s.lineType === '未提供');
  const couponAvailableServices = services.filter((s) => s.couponStatus === 'available');

  const metrics = {
    totalServices: services.length,
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
    ieplCount: ieplServices.length,
    iplcCount: iplcServices.length,
    unprovidedLineCount: unprovidedLineServices.length,
    couponAvailableCount: couponAvailableServices.length,
    navigationCount: navItems.length,
    policyPageCount: POLICY_PAGES.length,
    articleCount: syncedArticles.length,
    profileCount: profileDocs.length,
    reviewCount: reviewDocs.length,
    techArticleCount: techDocs.length,
    tutorialCount: tutorialDocs.length,
    aiCategoryCount: aiCategories.length,
    aiToolCount: aiTools.length,
    aiArticleCount: aiArticleDocs.length,
    budgetTopicCount: budgetTopicDocs.length,
    totalContentDocs: profileDocs.length + reviewDocs.length + techDocs.length + tutorialDocs.length + aiArticleDocs.length + budgetTopicDocs.length,
    canonicalPageCount: sitemapEntries.length,
  };

  const compactAiCategories = aiCategories.map((c) => ({
    id: c.id,
    slug: c.slug,
    order: c.order,
    name: c.name,
    href: c.href,
    summary: c.summary,
    toolCount: (c.toolSlugs || []).length,
  }));

  const compactAiTools = aiTools.map((t) => ({
    id: t.id,
    slug: t.slug,
    name: t.name,
    brand: t.brand,
    categoryId: t.categoryId,
    categoryName: t.categoryName,
    href: t.href,
    positioning: t.positioning,
    platforms: t.platforms,
  }));

  const siteIndex = {
    schemaVersion: '3.1.0',
    generatedAt,
    site: servicesData.site,
    rankingPolicy: servicesData.rankingPolicy,
    metrics,
    navigation: navGroups,
    policyPages: POLICY_PAGES,
    services,
    articles: syncedArticles,
    aiCategories: compactAiCategories,
    aiTools: compactAiTools,
    canonicalUrls: sitemapEntries.map((e) => e.loc),
    goRoutes: Object.values(routes).map((r) => ({
      rank: r.rank,
      slug: r.slug,
      name: r.name,
      goPath: `/go/${r.slug}`,
    })),
  };
  writeJson('src/data/site-index.json', siteIndex);

  const robotsContent = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /go/',
    'Disallow: /data/',
    '',
    `Sitemap: ${siteDomain}/sitemap.xml`,
    '',
  ].join('\n');
  writeText('public/robots.txt', robotsContent);
  writeText('robots.txt', robotsContent);

  const publicIndex = {
    schemaVersion: '3.0.0',
    generatedAt,
    site: servicesData.site,
    metrics,
    services: services.map((s) => ({
      id: s.id,
      slug: s.slug,
      rank: s.rank,
      tier: s.tier,
      name: s.name,
      startingPrice: s.startingPrice,
      startingPriceText: s.startingPriceText,
      lineType: s.lineType,
      lineProvided: s.lineProvided,
      lineTags: s.lineTags,
      protocol: s.protocol,
      couponCode: s.couponCode,
      couponStatus: s.couponStatus,
      couponLabel: s.couponLabel,
      goPath: s.goPath,
      detailPath: s.detailPath,
      reviewPath: `/reviews/${s.slug}`,
    })),
    navigation: [...navItems, ...POLICY_PAGES].map((item) => ({
      label: item.label,
      href: item.href,
      icon: item.icon || 'file-text',
    })),
    articles: syncedArticles.map((a) => ({
      id: a.id,
      type: a.type,
      title: a.title,
      category: a.category,
      href: a.href,
      summary: a.summary,
      tags: a.tags,
      relatedServiceIds: a.relatedServiceIds,
    })),
    aiCategories: compactAiCategories,
    aiTools: compactAiTools,
  };
  writeJson('public/data/index.json', publicIndex);

  console.log(
    `[sync-local-index] Synced ${services.length} services, ${profileDocs.length} profiles, ${reviewDocs.length} reviews, ${techDocs.length} tech articles, ${tutorialDocs.length} tutorials, ${aiCategories.length} AI categories, ${aiTools.length} AI tools, ${aiArticleDocs.length} AI articles, ${budgetTopicDocs.length} budget topics, ${sitemapEntries.length} canonical URLs -> sitemap.xml.`
  );
}

main();
