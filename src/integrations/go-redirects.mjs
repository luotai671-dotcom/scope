import fs from 'node:fs';
import path from 'node:path';
import { buildGoRedirectLog, resolveGoRedirect } from '../lib/redirect-resolver.mjs';
import { appendLocalGoRedirectLog } from '../../server/private/redirect-logger.mjs';

function loadWhitelist(rootDir) {
  const whitelistPath = path.join(rootDir, 'server', 'private', 'redirect-whitelist.json');
  return JSON.parse(fs.readFileSync(whitelistPath, 'utf8'));
}

function createGoMiddleware(rootDir) {
  return function goRedirectMiddleware(req, res, next) {
    const rawUrl = req.url || '/';
    let pathname;
    try {
      pathname = new URL(rawUrl, 'http://localhost').pathname;
    } catch {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end('404 Not Found: Invalid redirect target');
      return;
    }

    if (!pathname.startsWith('/go/')) {
      next();
      return;
    }

    const stripped = pathname.slice('/go/'.length).replace(/\/+$/, '');
    const method = (req.method || 'GET').toUpperCase();
    const referer = String(req.headers?.referer || '');
    const userAgent = String(req.headers?.['user-agent'] || '');

    if (method !== 'GET' && method !== 'HEAD') {
      appendLocalGoRedirectLog(
        rootDir,
        buildGoRedirectLog({
          method,
          rawSlug: stripped,
          statusOverride: 405,
          outcomeOverride: 'method_not_allowed',
          referer,
          userAgent,
          runtime: 'vite-dev',
        })
      );
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, HEAD');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('405 Method Not Allowed');
      return;
    }

    let whitelist;
    try {
      whitelist = loadWhitelist(rootDir);
    } catch {
      res.statusCode = 500;
      res.end('Redirect whitelist unavailable');
      return;
    }

    const result = resolveGoRedirect(stripped, whitelist);
    appendLocalGoRedirectLog(
      rootDir,
      buildGoRedirectLog({
        method,
        rawSlug: stripped,
        result,
        referer,
        userAgent,
        runtime: 'vite-dev',
      })
    );

    if (!result.ok) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(method === 'HEAD' ? '' : '404 Not Found: Invalid redirect target');
      return;
    }

    res.statusCode = 302;
    res.statusMessage = 'Found';
    for (const [key, value] of Object.entries(result.headers)) {
      res.setHeader(key, value);
    }
    res.setHeader('Content-Length', '0');
    res.end();
  };
}

export function goRedirectsVitePlugin(rootDir = process.cwd()) {
  const middleware = createGoMiddleware(rootDir);
  return {
    name: 'jichang-scope-go-redirects',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
