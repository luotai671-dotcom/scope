import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGoRedirectLog, resolveGoRedirect } from '../src/lib/redirect-resolver.mjs';
import { appendLocalGoRedirectLog } from '../server/private/redirect-logger.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const WHITELIST_PATH = path.join(ROOT, 'server', 'private', 'redirect-whitelist.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function parseArgs(argv) {
  let port = Number(process.env.PORT || 4321);
  let host = process.env.HOST || '127.0.0.1';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--port' && argv[i + 1]) {
      port = Number(argv[i + 1]);
      i++;
    } else if (argv[i] === '--host' && argv[i + 1]) {
      host = argv[i + 1];
      i++;
    }
  }
  return { host, port };
}

function loadWhitelist() {
  return JSON.parse(fs.readFileSync(WHITELIST_PATH, 'utf8'));
}

function resolveStaticFile(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  const normalized = path.posix.normalize(decoded);
  if (normalized.includes('..')) {
    return null;
  }

  const rel = normalized.replace(/^\/+/, '');
  const candidate = path.resolve(DIST_DIR, rel);
  if (candidate !== DIST_DIR && !candidate.startsWith(DIST_DIR + path.sep)) {
    return null;
  }

  if (fs.existsSync(candidate)) {
    const stat = fs.statSync(candidate);
    if (stat.isFile()) return candidate;
    if (stat.isDirectory()) {
      const dirIndex = path.join(candidate, 'index.html');
      if (fs.existsSync(dirIndex) && fs.statSync(dirIndex).isFile()) {
        return dirIndex;
      }
    }
  }

  const htmlFallback = path.join(candidate, 'index.html');
  if (htmlFallback.startsWith(DIST_DIR + path.sep) && fs.existsSync(htmlFallback) && fs.statSync(htmlFallback).isFile()) {
    return htmlFallback;
  }

  return null;
}

const { host, port } = parseArgs(process.argv.slice(2));

const server = http.createServer((req, res) => {
  const rawUrl = req.url || '/';
  let pathname;
  try {
    pathname = new URL(rawUrl, `http://${host}:${port}`).pathname;
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 Bad Request');
    return;
  }

  if (pathname.startsWith('/go/')) {
    const slug = pathname.slice('/go/'.length).replace(/\/+$/, '');
    const method = (req.method || 'GET').toUpperCase();
    const referer = String(req.headers?.referer || '');
    const userAgent = String(req.headers?.['user-agent'] || '');

    if (method !== 'GET' && method !== 'HEAD') {
      appendLocalGoRedirectLog(
        ROOT,
        buildGoRedirectLog({
          method,
          rawSlug: slug,
          statusOverride: 405,
          outcomeOverride: 'method_not_allowed',
          referer,
          userAgent,
          runtime: 'local-preview',
        })
      );
      res.writeHead(405, {
        Allow: 'GET, HEAD',
        'Cache-Control': 'no-store',
        'Content-Type': 'text/plain; charset=utf-8',
      });
      res.end('405 Method Not Allowed');
      return;
    }

    const whitelist = loadWhitelist();
    const result = resolveGoRedirect(slug, whitelist);
    appendLocalGoRedirectLog(
      ROOT,
      buildGoRedirectLog({
        method,
        rawSlug: slug,
        result,
        referer,
        userAgent,
        runtime: 'local-preview',
      })
    );

    if (!result.ok) {
      res.writeHead(404, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(method === 'HEAD' ? '' : '404 Not Found: Invalid redirect target');
      return;
    }
    res.writeHead(302, 'Found', { ...result.headers, 'Content-Length': '0' });
    res.end();
    return;
  }

  const filePath = resolveStaticFile(pathname);
  if (!filePath) {
    const notFoundPage = path.join(DIST_DIR, '404.html');
    if (fs.existsSync(notFoundPage)) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(notFoundPage).pipe(res);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, host, () => {
  console.log(`Local preview ready at http://${host}:${port}`);
});
