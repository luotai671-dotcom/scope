const SLUG_PATTERN = /^[a-z0-9-]+$/;

/**
 * Resolve a `/go/<slug>` redirect strictly against the static whitelist.
 * Never reads query parameters or dynamic URLs to prevent open redirects,
 * and preserves the verbatim targetUrl string including hash fragments and query parameters.
 */
export function resolveGoRedirect(rawSlug, whitelistData) {
  if (typeof rawSlug !== 'string' || !SLUG_PATTERN.test(rawSlug)) {
    return { ok: false, status: 404, outcome: 'invalid_slug', brand: null, rank: null };
  }

  if (!whitelistData || typeof whitelistData !== 'object' || !whitelistData.routes) {
    return { ok: false, status: 404, outcome: 'unknown_slug', brand: null, rank: null };
  }

  const routes = whitelistData.routes;
  if (!Object.prototype.hasOwnProperty.call(routes, rawSlug)) {
    return { ok: false, status: 404, outcome: 'unknown_slug', brand: null, rank: null };
  }

  const entry = routes[rawSlug];
  if (!entry || typeof entry.targetUrl !== 'string') {
    return {
      ok: false,
      status: 404,
      outcome: 'invalid_target',
      brand: entry?.name || null,
      rank: typeof entry?.rank === 'number' ? entry.rank : null,
    };
  }

  let parsed;
  try {
    parsed = new URL(entry.targetUrl);
  } catch {
    return {
      ok: false,
      status: 404,
      outcome: 'invalid_target',
      brand: entry.name || null,
      rank: typeof entry.rank === 'number' ? entry.rank : null,
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      status: 404,
      outcome: 'invalid_target',
      brand: entry.name || null,
      rank: typeof entry.rank === 'number' ? entry.rank : null,
    };
  }

  const allowedHosts = Array.isArray(whitelistData.allowedHosts) ? whitelistData.allowedHosts : [];
  if (!allowedHosts.includes(parsed.hostname)) {
    return {
      ok: false,
      status: 404,
      outcome: 'host_not_whitelisted',
      brand: entry.name || null,
      rank: typeof entry.rank === 'number' ? entry.rank : null,
    };
  }

  return {
    ok: true,
    status: 302,
    outcome: 'redirect_302',
    brand: entry.name || null,
    rank: typeof entry.rank === 'number' ? entry.rank : null,
    location: entry.targetUrl,
    headers: {
      Location: entry.targetUrl,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'no-referrer',
      'X-Scope-Redirect': 'whitelist-302',
    },
  };
}

function sanitizeControlChars(value, maxLen = 120) {
  return String(value || '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function extractRefererPath(referer) {
  if (!referer || typeof referer !== 'string') return null;
  try {
    return new URL(referer).pathname || '/';
  } catch {
    return null;
  }
}

/**
 * Build a privacy-safe structured audit log entry for `/go/<slug>` requests.
 * Never includes real affiliate URLs, target hosts, or invite codes.
 */
export function buildGoRedirectLog({
  method = 'GET',
  rawSlug = '',
  result = null,
  statusOverride = null,
  outcomeOverride = null,
  referer = '',
  userAgent = '',
  runtime = 'server',
}) {
  const cleanSlug = sanitizeControlChars(rawSlug, 80);
  const status = typeof statusOverride === 'number' ? statusOverride : result?.status || 404;
  const outcome = outcomeOverride || result?.outcome || (status === 302 ? 'redirect_302' : 'unknown_slug');

  return {
    timestamp: new Date().toISOString(),
    event: 'go_redirect',
    runtime: sanitizeControlChars(runtime, 40),
    method: sanitizeControlChars(method, 16).toUpperCase(),
    slug: cleanSlug,
    goPath: cleanSlug ? `/go/${cleanSlug}` : '/go/',
    status,
    outcome,
    brand: result?.brand || null,
    rank: typeof result?.rank === 'number' ? result.rank : null,
    refererPath: extractRefererPath(referer),
    userAgent: sanitizeControlChars(userAgent, 160),
  };
}
