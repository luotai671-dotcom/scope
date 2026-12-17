import fs from 'node:fs';
import path from 'node:path';

/**
 * Append a sanitized `/go/<slug>` audit record as one JSON line inside
 * `server/private/logs/go-redirects.jsonl`. Never blocks a 302 response on I/O error.
 */
export function appendLocalGoRedirectLog(rootDir, entry) {
  try {
    const logDir = path.join(rootDir, 'server', 'private', 'logs');
    fs.mkdirSync(logDir, { recursive: true });
    const logFile = path.join(logDir, 'go-redirects.jsonl');
    fs.appendFileSync(logFile, JSON.stringify(entry) + '\n', 'utf8');
  } catch {
    // Logging failures must never block redirect responses
  }
}
