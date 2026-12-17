import whitelist from '../../server/private/redirect-whitelist.mjs';
import { buildGoRedirectLog, resolveGoRedirect } from '../../src/lib/redirect-resolver.mjs';

function handleGoRequest(context, fallbackMethod = 'GET') {
  const rawSlug = typeof context?.params?.slug === 'string' ? context.params.slug : '';
  const slug = rawSlug.replace(/\/$/, '');
  const req = context?.request;
  const method = (req?.method || fallbackMethod).toUpperCase();
  const referer = req?.headers?.get ? req.headers.get('referer') || '' : '';
  const userAgent = req?.headers?.get ? req.headers.get('user-agent') || '' : '';

  if (method !== 'GET' && method !== 'HEAD') {
    console.log(
      JSON.stringify(
        buildGoRedirectLog({
          method,
          rawSlug: slug,
          statusOverride: 405,
          outcomeOverride: 'method_not_allowed',
          referer,
          userAgent,
          runtime: 'cloudflare-pages',
        })
      )
    );
    return new Response('405 Method Not Allowed', {
      status: 405,
      headers: {
        Allow: 'GET, HEAD',
        'Cache-Control': 'no-store',
        'Content-Type': 'text/plain; charset=utf-8',
      },
    });
  }

  const result = resolveGoRedirect(slug, whitelist);
  console.log(
    JSON.stringify(
      buildGoRedirectLog({
        method,
        rawSlug: slug,
        result,
        referer,
        userAgent,
        runtime: 'cloudflare-pages',
      })
    )
  );

  if (!result.ok) {
    return new Response(method === 'HEAD' ? null : '404 Not Found: Invalid redirect target', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }

  return new Response(null, {
    status: 302,
    statusText: 'Found',
    headers: result.headers,
  });
}

export function onRequestGet(context) {
  return handleGoRequest(context, 'GET');
}

export function onRequestHead(context) {
  return handleGoRequest(context, 'HEAD');
}

export function onRequest(context) {
  return handleGoRequest(context, context?.request?.method || 'GET');
}
