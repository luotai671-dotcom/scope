import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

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

async function cdpSession(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let idCounter = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  });
  function send(method, params = {}) {
    const id = ++idCounter;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  return { send, close: () => ws.close() };
}

function killTree(pid) {
  if (!pid) return;
  try {
    execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  } catch {}
}

async function main() {
  assert.ok(fs.existsSync(EDGE_PATH), `Edge not found at ${EDGE_PATH}`);
  const port = 4337;
  const baseUrl = `http://127.0.0.1:${port}`;
  const previewProc = spawn(
    process.execPath,
    [path.join(ROOT, 'scripts', 'local-preview.mjs'), '--host', '127.0.0.1', '--port', String(port)],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scope-edge-'));
  const debugPort = 9235;
  const edgeProc = spawn(
    EDGE_PATH,
    [
      '--headless=new',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userDataDir}`,
      '--no-first-run',
      '--disable-gpu',
      '--disable-extensions',
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let session = null;
  try {
    await waitForHttp(`${baseUrl}/`);
    await waitForHttp(`http://127.0.0.1:${debugPort}/json/list`, 15000);
    const listRes = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
    const targets = await listRes.json();
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    assert.ok(pageTarget && pageTarget.webSocketDebuggerUrl, 'No CDP page target available');

    session = await cdpSession(pageTarget.webSocketDebuggerUrl);
    await session.send('Page.enable');
    await session.send('Runtime.enable');

    const viewports = [
      { name: '1920px', width: 1920, height: 1080 },
      { name: '1440px', width: 1440, height: 900 },
      { name: '1366px', width: 1366, height: 768 },
      { name: '1024px', width: 1024, height: 768 },
      { name: '768px', width: 768, height: 1024 },
      { name: '390px', width: 390, height: 844 },
    ];
    const testRoutes = [
      '/',
      '/services/shandianshu',
      '/pricing',
      '/tech/articles/iepl-dedicated-line',
      '/tutorials/clients/clash-verge-rev-windows',
      '/nonexistent-404',
    ];

    const summary = [];
    for (const vp of viewports) {
      await session.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.width <= 768,
      });

      for (const route of testRoutes) {
        await session.send('Page.navigate', { url: `${baseUrl}${route}` });
        await new Promise((r) => setTimeout(r, 320));

        const evalRes = await session.send('Runtime.evaluate', {
          returnByValue: true,
          expression: `(() => {
            const docEl = document.documentElement;
            const body = document.body;
            const leftRail = document.querySelector('.left-rail');
            const mainStage = document.querySelector('.main-stage');
            const rightRail = document.querySelector('.right-rail');
            const mobileBar = document.querySelector('.mobile-topbar');
            const tableWrap = document.querySelector('.scope-table-wrap');
            const bodyBg = getComputedStyle(body).backgroundColor;
            const railBg = leftRail ? getComputedStyle(leftRail).backgroundColor : '';
            const mobileDisplay = mobileBar ? getComputedStyle(mobileBar).display : '';
            const mainRect = mainStage ? mainStage.getBoundingClientRect() : null;
            const rightRect = rightRail ? rightRail.getBoundingClientRect() : null;
            return {
              innerWidth: window.innerWidth,
              scrollWidth: docEl.scrollWidth,
              overflowPx: docEl.scrollWidth - window.innerWidth,
              bodyBg,
              railBg,
              mobileDisplay,
              mainWidth: mainRect ? Math.round(mainRect.width) : 0,
              mainBottom: mainRect ? Math.round(mainRect.bottom) : 0,
              rightTop: rightRect ? Math.round(rightRect.top) : 0,
              tableFits: tableWrap ? tableWrap.getBoundingClientRect().width <= window.innerWidth + 1 : true,
            };
          })()`,
        });

        const m = evalRes.result.value;
        assert.ok(m.overflowPx <= 0, `Overflow ${m.overflowPx}px at ${vp.name} on ${route}`);
        assert.equal(m.bodyBg, 'rgb(241, 239, 231)', `Wrong bodyBg ${m.bodyBg} at ${vp.name} on ${route}`);
        assert.equal(m.railBg, 'rgb(32, 43, 39)', `Wrong railBg ${m.railBg} at ${vp.name} on ${route}`);
        assert.ok(m.tableFits, `Table overflows viewport at ${vp.name} on ${route}`);

        if (vp.width <= 960) {
          assert.equal(m.mobileDisplay, 'flex', `Mobile topbar must show at ${vp.name}`);
          assert.ok(m.rightTop >= m.mainBottom - 6, `Right rail must stack below main at ${vp.name}`);
        } else if (vp.width <= 1280) {
          assert.equal(m.mobileDisplay, 'none', `Mobile topbar must hide at ${vp.name}`);
          assert.ok(m.rightTop >= m.mainBottom - 6, `Right rail must stack below main at ${vp.name}`);
        } else {
          assert.equal(m.mobileDisplay, 'none', `Mobile topbar must hide at ${vp.name}`);
        }

        if (route === '/') {
          summary.push({
            viewport: vp.name,
            innerWidth: m.innerWidth,
            scrollWidth: m.scrollWidth,
            overflowPx: m.overflowPx,
            mainWidth: m.mainWidth,
            mobileNav: m.mobileDisplay === 'flex',
            rightStacked: m.rightTop >= m.mainBottom - 6,
          });
        }
      }
    }

    console.log('[verify:browser] 6-viewport x 6-page Edge CDP results (0px overflow across all 36 checks):');
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    if (session) session.close();
    killTree(edgeProc.pid);
    killTree(previewProc.pid);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('[verify:browser] FAILED:', err);
  process.exit(1);
});
