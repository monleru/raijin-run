// Films RAIJIN RUN on the graphics card of this Mac. The game runs in a browser window of its own that nobody sees,
// film jobs (scripts for the page of the game) come from jobs/, pictures and video go to out/.
//   node server.mjs      ends by itself after three idle hours, or as soon as the file jobs/stop appears
import { spawn } from 'node:child_process'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url)), jobs = path.join(dir, 'jobs'), out = path.join(dir, 'out'), IDLE = 3 * 3600e3; for (const d of [jobs, out]) fs.mkdirSync(d, { recursive: true });
const CHROME = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(p => fs.existsSync(p)); if (!CHROME) throw new Error('Google Chrome not found');
const log = (...a) => { const s = `${new Date().toISOString().slice(11, 19)} ${a.join(' ')}`; console.log(s); fs.appendFileSync(path.join(dir, 'log.txt'), s + '\n'); };
const safe = f => path.join(out, String(f).replace(/[^\w.-]+/g, '_')), sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- the game and a place to put what it draws
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), f = u.searchParams.get('f');
  if (q.method === 'GET') { if (u.pathname !== '/') { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return fs.createReadStream(path.join(dir, 'RAIJIN-RUN.html')).pipe(r); }
  if (u.pathname === '/put') { const w = fs.createWriteStream(safe(f), { flags: u.searchParams.get('add') ? 'a' : 'w' }); q.pipe(w); w.on('finish', () => r.end('ok')); w.on('error', e => { r.writeHead(500); r.end(String(e)); }); return; }
  if (u.pathname === '/shot') return page('Page.captureScreenshot', { format: 'jpeg', quality: +(u.searchParams.get('q') || 95), optimizeForSpeed: true }).then(d => { fs.writeFileSync(safe(f), Buffer.from(d.data, 'base64')); r.end('ok'); }, e => { r.writeHead(500); r.end(String(e)); });
  r.writeHead(404); r.end();
}).listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r)); const url = `http://127.0.0.1:${srv.address().port}/?q=ultra`;

// ---- the browser, spoken to through a pipe
const linux = process.platform === 'linux', gpu = linux ? ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--use-angle=metal', '--enable-gpu-rasterization'];
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${path.join(dir, '.chrome')}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--window-size=1920,1080', ...gpu, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let n = 0, rest = Buffer.alloc(0), session; const wait = new Map(), lines = [];
const cdp = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no, method }); chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); }), page = (m, p) => cdp(m, p, session);
chrome.stdio[4].on('data', b => {
  rest = Buffer.concat([rest, b]); for (let i; (i = rest.indexOf(0)) >= 0;) { const m = JSON.parse(rest.subarray(0, i).toString()); rest = rest.subarray(i + 1); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.no(new Error(`${w.method}: ${m.error.message}`)) : w.ok(m.result); } else event(m); }
});
function event({ method, params: p }) {
  if (method === 'Runtime.consoleAPICalled') lines.push(`${p.type}: ${p.args.map(a => a.value ?? a.description ?? a.type).join(' ')}`.slice(0, 600));
  else if (method === 'Runtime.exceptionThrown') lines.push('error: ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text).slice(0, 800)); else if (method === 'Inspector.targetCrashed') { log('the page crashed'); quit(1); }
}
const quit = code => { log('end'); try { chrome.kill(); } catch {} srv.close(); process.exit(code); };
chrome.on('exit', c => { log('browser gone', c); process.exit(1); }); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => quit(0));
const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' }); session = (await cdp('Target.attachToTarget', { targetId, flatten: true })).sessionId; await page('Page.enable'); await page('Runtime.enable'); await page('Inspector.enable');
const run = async code => { const r = await page('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
async function load(w = 1920, h = 1080, dpr = 2) {
  const t = Date.now(); await page('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false }); await page('Page.navigate', { url }); await sleep(500);
  for (;;) { const s = await run('({ ready: !!window.__ready, error: window.__error || null, text: document.getElementById("ui")?.innerText.slice(0, 80) })').catch(e => ({ text: String(e) })); if (s.error) throw new Error(s.error); if (s.ready) break; if (Date.now() - t > 600e3) throw new Error('not ready: ' + s.text); await sleep(250); }
  tools = 0; log('game ready after', ((Date.now() - t) / 1000).toFixed(1), 's'); return Date.now() - t;
}
let tools = 0; const film = path.join(dir, 'film.js'); async function kit() { const m = fs.statSync(film).mtimeMs; if (m !== tools) { await run(fs.readFileSync(film, 'utf8') + '\n;1'); tools = m; } }
await load(linux ? 960 : 1920, linux ? 540 : 1080, linux ? 1 : 2); await kit(); fs.writeFileSync(path.join(dir, 'ready'), new Date().toISOString()); log('waiting for jobs,', await run('__film.card()'));

// ---- jobs, one after the other
for (let last = Date.now(); ;) {
  if (fs.existsSync(path.join(jobs, 'stop'))) { fs.rmSync(path.join(jobs, 'stop')); quit(0); } if (Date.now() - last > IDLE) quit(0);
  const next = fs.readdirSync(jobs).filter(f => f.endsWith('.js') && !fs.existsSync(path.join(jobs, f.slice(0, -3) + '.done'))).sort()[0]; if (!next) { await sleep(150); continue; } await sleep(120); // the file may still be on its way
  const id = next.slice(0, -3), code = fs.readFileSync(path.join(jobs, next), 'utf8'), t = Date.now(); lines.length = 0; let res;
  try { if (/^\/\/ fresh/.test(code)) await load(); await kit(); res = { ok: true, value: await run(`(async () => { const F = window.__film, g = window.__game, E = window.__engine;\n${code}\n})()`) }; } catch (e) { res = { ok: false, error: String(e.message).slice(0, 2000) }; }
  res.seconds = +((Date.now() - t) / 1000).toFixed(1); if (lines.length) res.console = lines.slice(-30); fs.writeFileSync(path.join(jobs, id + '.part'), JSON.stringify(res, null, 1)); fs.renameSync(path.join(jobs, id + '.part'), path.join(jobs, id + '.done')); log(id, res.ok ? 'done' : 'FAILED', res.seconds, 's'); last = Date.now();
}
