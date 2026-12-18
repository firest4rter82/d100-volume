// Minimal Chrome DevTools Protocol driver (local headless Chrome) for phone-emulated tap tests. Node >= 22 (global WebSocket).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function withChrome(fn, { port = 9333 + Math.floor(Math.random() * 500) } = {}) {
  const dir = fs.mkdtempSync('/tmp/cdp-');
  const ch = spawn('/usr/bin/google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=' + port, '--user-data-dir=' + dir, '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
  try {
    let tgt = null;
    for (let i = 0; i < 60 && !tgt; i++) { await sleep(250); try { const l = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json(); tgt = l.find((t) => t.type === 'page'); } catch (e) { } }
    if (!tgt) throw new Error('chrome did not start');
    const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const wait = new Map(); const evs = [];
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { const w = wait.get(d.id); wait.delete(d.id); d.error ? w.j(new Error(JSON.stringify(d.error))) : w.r(d.result); } else if (d.method) evs.push(d); };
    const send = (method, params = {}) => new Promise((r, j) => { const i = ++id; wait.set(i, { r, j }); ws.send(JSON.stringify({ id: i, method, params })); });
    const evalJs = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; };
    const api = { send, evalJs, sleep,
      async open(url, { w, h, mobile }) { await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 3 : 1, mobile: !!mobile }); await send('Emulation.setTouchEmulationEnabled', { enabled: !!mobile, maxTouchPoints: mobile ? 5 : 1 }); if (mobile) await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1' }); await send('Page.navigate', { url }); for (let i = 0; i < 80; i++) { await sleep(200); if (await evalJs('document.readyState') === 'complete') break; } await sleep(800); },
      async tap(x, y) { if (process.env.DBG) console.error('tap', x, y); if (!(x >= 1 && y >= 1)) return false; await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(60); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x, y }] }); await sleep(350); },
      async click(x, y) { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(300); },
      async swipe(x, y, dy) { await send('Input.synthesizeScrollGesture', { x, y, yDistance: -dy, speed: 2400, gestureSourceType: 'touch' }); },
      async shot(path) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path, Buffer.from(r.data, 'base64')); },
    };
    return await fn(api);
  } finally { try { ch.kill('SIGKILL'); } catch (e) { } try { await new Promise((r) => { if (ch.exitCode !== null) r(); else { ch.once('exit', r); setTimeout(r, 3000); } }); } catch (e) { } try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch (e) { } } // Chrome closed and its profile dir removed
}
