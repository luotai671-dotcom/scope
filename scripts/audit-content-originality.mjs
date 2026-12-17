import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const REQUIRED_TECH_SLUGS = [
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

const REQUIRED_TUTORIAL_SLUGS = [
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

const REQUIRED_BUDGET_SLUGS = [
  'free-airport-guide-2027',
  'free-airport-vs-paid',
  'one-yuan-airport-guide',
  'one-yuan-airport-cost',
  'one-cent-airport-guide',
  'one-cent-airport-review',
  'cheap-airport-guide-2027',
  'cheap-airport-comparison',
];

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw };
  const yamlText = match[1];
  const body = match[2].trim();
  const meta = {};
  for (const line of yamlText.split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!kv) continue;
    let val = kv[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    meta[kv[1]] = val;
  }
  return { meta, body };
}

function countChineseChars(text) {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]*`/g, '')
    .replace(/https?:\/\/\S+/g, '');
  return (cleaned.match(/[\u4e00-\u9fff]/g) || []).length;
}

function extractBodyParagraphs(body) {
  return body
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !p.startsWith('#') && !p.startsWith('```') && !p.startsWith('|') && !p.startsWith('---'));
}

function extractFaqQuestions(body) {
  const questions = [];
  const lines = body.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^#{3,4}\s+.*[？?]$/.test(trimmed)) {
      questions.push(trimmed.replace(/^#{3,4}\s+/, '').replace(/^\d+[\.、]\s*/, '').trim());
    } else if (/^\*\*Q\d*[:：]?.*[？?]\*\*/.test(trimmed)) {
      questions.push(trimmed.replace(/\*\*/g, '').replace(/^Q\d*[:：]\s*/, '').trim());
    }
  }
  return questions;
}

function extractFrontmatterFaqs(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) return [];
  const faqMatch = match[1].match(/^faqs:\r?\n([\s\S]*)$/m);
  if (!faqMatch) return [];
  const items = [];
  for (const m of faqMatch[1].matchAll(/-\s+question:\s*(.+)\r?\n\s+answer:\s*(.+)/g)) {
    items.push({
      question: m[1].trim().replace(/^["']|["']$/g, ''),
      answer: m[2].trim().replace(/^["']|["']$/g, ''),
    });
  }
  return items;
}

function makeChineseShingles(text, n = 5) {
  const chars = (text.match(/[\u4e00-\u9fff]/g) || []).join('');
  const set = new Set();
  for (let i = 0; i <= chars.length - n; i++) {
    set.add(chars.slice(i, i + n));
  }
  return set;
}

function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  const [small, large] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  for (const item of small) {
    if (large.has(item)) inter++;
  }
  return inter / (setA.size + setB.size - inter);
}

function loadCollection(dirName, expectedSlugs, minChars) {
  const dirPath = path.join(ROOT, 'src', 'content', dirName);
  if (!fs.existsSync(dirPath)) {
    return { docs: [], errors: [`Missing directory: src/content/${dirName}`] };
  }
  const files = fs.readdirSync(dirPath).filter((f) => f.endsWith('.md'));
  const fileMap = new Map(files.map((f) => [f.replace(/\.md$/, ''), path.join(dirPath, f)]));
  const errors = [];
  const docs = [];

  for (const slug of expectedSlugs) {
    if (!fileMap.has(slug)) {
      errors.push(`[${dirName}] Missing required file: ${slug}.md`);
      continue;
    }
    const raw = fs.readFileSync(fileMap.get(slug), 'utf8');
    const { meta, body } = parseFrontmatter(raw);
    const cnCount = countChineseChars(body);
    if (cnCount < minChars) {
      errors.push(`[${dirName}/${slug}] Chinese char count ${cnCount} < minimum ${minChars}`);
    }
    if (dirName === 'budget-topics' && cnCount > 2000) {
      errors.push(`[${dirName}/${slug}] Chinese char count ${cnCount} > maximum 2000`);
    }
    if (!meta.title) {
      errors.push(`[${dirName}/${slug}] Missing frontmatter title`);
    }
    if (!meta.summary && !meta.metaDescription) {
      errors.push(`[${dirName}/${slug}] Missing frontmatter summary or metaDescription`);
    }
    const usesFrontmatterFaqs = dirName === 'ai-articles' || dirName === 'budget-topics';
    const fmFaqs = usesFrontmatterFaqs ? extractFrontmatterFaqs(raw) : [];
    if (dirName === 'ai-articles') {
      if (fmFaqs.length < 3) {
        errors.push(`[${dirName}/${slug}] Requires >= 3 frontmatter FAQs, got ${fmFaqs.length}`);
      }
      const faqCn = countChineseChars(fmFaqs.map((f) => f.question + f.answer).join(''));
      if (faqCn < 140 || faqCn > 300) {
        errors.push(`[${dirName}/${slug}] FAQ total CN chars ${faqCn} out of target range 140-300`);
      }
    }
    if (dirName === 'budget-topics') {
      if (!meta.summary || !meta.directAnswer || !meta.author || !meta.updatedAt) {
        errors.push(`[${dirName}/${slug}] Missing required SEO/GEO fields (summary/directAnswer/author/updatedAt)`);
      }
      if (fmFaqs.length < 3 || fmFaqs.length > 5) {
        errors.push(`[${dirName}/${slug}] Requires 3-5 frontmatter FAQs, got ${fmFaqs.length}`);
      }
      const faqCn = countChineseChars(fmFaqs.map((f) => f.question + f.answer).join(''));
      if (faqCn < 200) {
        errors.push(`[${dirName}/${slug}] FAQ total CN chars ${faqCn} < minimum 200`);
      }
      const reqElements = [
        ['iepl_iplc', /IEPL|IPLC/],
        ['vless', /VLESS/],
        ['latency_test', /延迟测试|测速方法|丢包|MTR|curl|TCP|RTT|抖动/],
        ['privacy', /隐私|日志|证书|加密/],
        ['refund_renew', /退款|续费|有效期|期限/],
        ['checklist', /检查清单|核对清单|核查|必做/],
        ['audience', /适用人群|不适用|适合.*不适合/],
        ['bandwidth_quota', /流量限制|带宽|限速|倍率/],
      ];
      for (const [key, rx] of reqElements) {
        if (!rx.test(body)) {
          errors.push(`[${dirName}/${slug}] Missing required content element "${key}"`);
        }
      }
    }
    docs.push({
      collection: dirName,
      slug,
      key: `${dirName}/${slug}`,
      title: meta.title || '',
      summary: meta.summary || meta.metaDescription || '',
      meta,
      body,
      cnCount,
      paragraphs: extractBodyParagraphs(body),
      faqs: usesFrontmatterFaqs ? fmFaqs.map((f) => f.question) : extractFaqQuestions(body),
      faqAnswers: usesFrontmatterFaqs ? fmFaqs.map((f) => f.answer) : [],
      shingles: makeChineseShingles(body, 5),
    });
  }

  return { docs, errors };
}

function main() {
  const servicesData = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'services.json'), 'utf8'));
  const serviceSlugs = servicesData.services.map((s) => s.slug);
  const aiToolsData = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'ai-tools.json'), 'utf8'));
  const aiArticleDir = path.join(ROOT, 'src', 'content', 'ai-articles');
  const aiArticleSlugs = fs.existsSync(aiArticleDir)
    ? fs.readdirSync(aiArticleDir).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, '')).sort()
    : [];

  const c1 = loadCollection('service-profiles', serviceSlugs, 2000);
  const c2 = loadCollection('reviews', serviceSlugs, 1200);
  const c3 = loadCollection('tech', REQUIRED_TECH_SLUGS, 2000);
  const c4 = loadCollection('tutorials', REQUIRED_TUTORIAL_SLUGS, 2000);
  const c5 = loadCollection('ai-articles', aiArticleSlugs, 2000);
  const c6 = loadCollection('budget-topics', REQUIRED_BUDGET_SLUGS, 1500);

  const errors = [...c1.errors, ...c2.errors, ...c3.errors, ...c4.errors, ...c5.errors, ...c6.errors];
  if (c5.docs.length !== aiToolsData.tools.length * 3) {
    errors.push(`[ai-articles] Expected ${aiToolsData.tools.length * 3} articles (3 per tool), got ${c5.docs.length}`);
  }
  const allDocs = [...c1.docs, ...c2.docs, ...c3.docs, ...c4.docs, ...c5.docs, ...c6.docs];

  // Uniqueness checks
  const seenTitles = new Map();
  const seenFirstParas = new Map();
  const seenLastParas = new Map();
  const seenFaqs = new Map();
  const seenFaqAnswers = new Map();
  const seenPromoParas = new Map();
  const seenBudgetCtaHeadings = new Map();
  const seenBudgetCtaCopies = new Map();
  const seenBudgetCtaButtons = new Map();

  const antiFabricationPatterns = [
    /实测[下载上传延迟速度峰值带宽]{1,5}\s*\d+\s*(Mbps|Gbps|ms|MB\/s)/i,
    /晚高峰实测\s*\d+/,
    /实际测速达到\s*\d+/,
    /在线率高达?\s*99\.\d+%/,
    /用户普遍反馈|众多老用户表示|实测截图/,
  ];

  for (const doc of allDocs) {
    // Title uniqueness
    if (doc.title) {
      if (seenTitles.has(doc.title)) {
        errors.push(`Duplicate title "${doc.title}" in ${doc.key} and ${seenTitles.get(doc.title)}`);
      } else {
        seenTitles.set(doc.title, doc.key);
      }
    }

    // First & last paragraph uniqueness
    if (doc.paragraphs.length > 0) {
      const first = doc.paragraphs[0].replace(/\s+/g, '');
      const last = doc.paragraphs[doc.paragraphs.length - 1].replace(/\s+/g, '');
      if (seenFirstParas.has(first)) {
        errors.push(`Identical opening paragraph in ${doc.key} and ${seenFirstParas.get(first)}`);
      } else {
        seenFirstParas.set(first, doc.key);
      }
      if (doc.paragraphs.length > 1) {
        if (seenLastParas.has(last)) {
          errors.push(`Identical closing paragraph in ${doc.key} and ${seenLastParas.get(last)}`);
        } else {
          seenLastParas.set(last, doc.key);
        }
      }
    }

    // FAQ uniqueness
    for (const q of doc.faqs) {
      const normQ = q.replace(/[^\u4e00-\u9fffa-zA-Z0-9]/g, '').toLowerCase();
      if (normQ.length < 6) continue;
      if (seenFaqs.has(normQ)) {
        errors.push(`Duplicate FAQ question "${q}" in ${doc.key} and ${seenFaqs.get(normQ)}`);
      } else {
        seenFaqs.set(normQ, doc.key);
      }
    }
    for (const ans of doc.faqAnswers || []) {
      const normA = ans.replace(/\s+/g, '');
      if (normA.length < 10) continue;
      if (seenFaqAnswers.has(normA)) {
        errors.push(`Duplicate FAQ answer in ${doc.key} and ${seenFaqAnswers.get(normA)}`);
      } else {
        seenFaqAnswers.set(normA, doc.key);
      }
    }

    // Duplicate 闪电鼠 promo paragraph check across all paragraphs mentioning 闪电鼠
    for (const p of doc.paragraphs) {
      if (p.includes('闪电鼠')) {
        const normP = p.replace(/\s+/g, '');
        if (seenPromoParas.has(normP)) {
          errors.push(`Duplicate 闪电鼠 promo paragraph in ${doc.key} and ${seenPromoParas.get(normP)}`);
        } else {
          seenPromoParas.set(normP, doc.key);
        }
      }
    }

    // Compliance checks per collection
    if (doc.collection === 'service-profiles') {
      if (!doc.body.includes('待核实')) {
        errors.push(`[${doc.key}] Must explicitly mark unverified specs as "待核实"`);
      }
    }

    if (doc.collection === 'reviews') {
      const hasDisclosure =
        doc.meta.commercialDisclosure?.length > 10 ||
        /商业合作|推广链接|返佣|联盟计划|利益披露/.test(doc.body);
      if (!hasDisclosure) {
        errors.push(`[${doc.key}] Review missing commercial disclosure`);
      }
    }

    if (doc.collection === 'ai-articles') {
      if (!doc.body.includes('/services/shandianshu')) {
        errors.push(`[${doc.key}] Missing internal link /services/shandianshu`);
      }
      if (!doc.body.includes('/affiliate-disclosure')) {
        errors.push(`[${doc.key}] Missing internal link /affiliate-disclosure`);
      }
      if (!/商业推广|推广合作|第三方独立/.test(doc.body)) {
        errors.push(`[${doc.key}] Missing commercial promotion / third-party disclosure text`);
      }
      for (const p of doc.paragraphs) {
        if (p.includes('闪电鼠') && /官方合作|官方指定|官方线路|官方服务/.test(p) && !/并非|非\s*[A-Za-z0-9\s\u4e00-\u9fff]{0,20}官方|不是|无官方|不代表/.test(p)) {
          errors.push(`[${doc.key}] Prohibited unnegated official-partnership claim near 闪电鼠`);
        }
      }
    }

    if (doc.collection === 'budget-topics') {
      const h = (doc.meta.ctaHeading || '').trim();
      const c = (doc.meta.ctaCopy || '').trim();
      const b = (doc.meta.ctaButtonText || '').trim();
      if (!h || !c || !b) {
        errors.push(`[${doc.key}] Missing bespoke ctaHeading/ctaCopy/ctaButtonText`);
      } else {
        if (seenBudgetCtaHeadings.has(h)) {
          errors.push(`[${doc.key}] Duplicate ctaHeading with ${seenBudgetCtaHeadings.get(h)}`);
        } else {
          seenBudgetCtaHeadings.set(h, doc.key);
        }
        if (seenBudgetCtaCopies.has(c)) {
          errors.push(`[${doc.key}] Duplicate ctaCopy with ${seenBudgetCtaCopies.get(c)}`);
        } else {
          seenBudgetCtaCopies.set(c, doc.key);
        }
        if (seenBudgetCtaButtons.has(b)) {
          errors.push(`[${doc.key}] Duplicate ctaButtonText with ${seenBudgetCtaButtons.get(b)}`);
        } else {
          seenBudgetCtaButtons.set(b, doc.key);
        }
      }
    }

    // Anti-fabrication check
    for (const rx of antiFabricationPatterns) {
      if (rx.test(doc.body)) {
        errors.push(`[${doc.key}] Anti-fabrication pattern matched: ${rx}`);
      }
    }
  }

  // Pairwise 5-gram Jaccard similarity across all pairs
  const SIMILARITY_THRESHOLD = 0.2;
  for (let i = 0; i < allDocs.length; i++) {
    for (let j = i + 1; j < allDocs.length; j++) {
      const sim = jaccardSimilarity(allDocs[i].shingles, allDocs[j].shingles);
      if (sim >= SIMILARITY_THRESHOLD) {
        errors.push(
          `High 5-gram similarity (${(sim * 100).toFixed(1)}%) between ${allDocs[i].key} and ${allDocs[j].key}`
        );
      }
    }
  }

  // Print summary
  console.log(
    `[audit-content] Checked ${allDocs.length} docs (profiles:${c1.docs.length}, reviews:${c2.docs.length}, tech:${c3.docs.length}, tutorials:${c4.docs.length}, ai-articles:${c5.docs.length}, budget-topics:${c6.docs.length}).`
  );
  if (allDocs.length > 0) {
    const minProfile = Math.min(...(c1.docs.length ? c1.docs.map((d) => d.cnCount) : [0]));
    const minReview = Math.min(...(c2.docs.length ? c2.docs.map((d) => d.cnCount) : [0]));
    const minTech = Math.min(...(c3.docs.length ? c3.docs.map((d) => d.cnCount) : [0]));
    const minTutorial = Math.min(...(c4.docs.length ? c4.docs.map((d) => d.cnCount) : [0]));
    const minAiArticle = Math.min(...(c5.docs.length ? c5.docs.map((d) => d.cnCount) : [0]));
    const minBudget = Math.min(...(c6.docs.length ? c6.docs.map((d) => d.cnCount) : [0]));
    const maxBudget = Math.max(...(c6.docs.length ? c6.docs.map((d) => d.cnCount) : [0]));
    console.log(
      `[audit-content] Min CN chars -> profiles:${minProfile}, reviews:${minReview}, tech:${minTech}, tutorials:${minTutorial}, ai-articles:${minAiArticle}, budget-topics:${minBudget}-${maxBudget}`
    );
  }

  if (errors.length > 0) {
    console.error(`[audit-content] FAILED with ${errors.length} issue(s):`);
    for (const err of errors.slice(0, 40)) {
      console.error(`  - ${err}`);
    }
    if (errors.length > 40) {
      console.error(`  ... and ${errors.length - 40} more issues.`);
    }
    process.exit(1);
  }

  console.log('[audit-content] ALL ORIGINALITY, LENGTH, AND COMPLIANCE CHECKS PASSED.');
}

main();
