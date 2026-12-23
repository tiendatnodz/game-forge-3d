// PLAY-TESTER. Opens the built game in Chromium and plays it with real keyboard, mouse and touch events.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { sourceHash } from './build.mjs';

export const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
/** Detects accidental or lazy edits of a report. It is not a security signature. */
export const seal = (r) => { const { seal: _, ...rest } = r; return sha('forge-report-v1' + JSON.stringify(rest)); };
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];
const NOISE = /GPU stall|ReadPixels|GL Driver Message|swiftshader|fullscreen|AudioContext/i;

export async function play(root = '.', { quick = false, minutes = 14, headed = false, log = console.log } = {}) {
  const req = createRequire(path.resolve(root, 'package.json')), { chromium } = req('playwright');
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'forge.config.json'), 'utf8')), hash = sourceHash(root), html = fs.readFileSync(path.join(root, 'dist/index.html'));
  const D = await import(pathToFileURL(path.resolve(root, 'forge/driver.mjs')).href + '?' + Date.now());
  const shots = path.join(root, 'forge/shots'); fs.rmSync(shots, { recursive: true, force: true }); fs.mkdirSync(shots, { recursive: true });
  const report = { hash, quick, date: new Date().toISOString(), checks: [], shots: [], run: null };
  const check = (id, ok, detail = '') => { report.checks.push({ id, ok: !!ok, detail: String(detail).slice(0, 900) }); log(`${ok ? '  ok  ' : ' FAIL '} ${id}${detail ? '  ' + String(detail).slice(0, 260) : ''}`); return !!ok; };
  // Served over HTTP so storage behaves as it does for players.
  const server = http.createServer((_, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(html); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = (q = '') => `http://127.0.0.1:${server.address().port}/?test&q=0${q}`;
  const browser = await chromium.launch({ args: ARGS, headless: !headed }), salt = crypto.randomBytes(8).toString('hex');
  report.salt = salt;
  const taken = new Set();
  const stampPage = await browser.newPage();

  async function open(viewport, { mobile = false, query = '', storage } = {}) {
    const ctx = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: 1, storageState: storage, locale: cfg.locale || 'en-US' });
    const page = await ctx.newPage(), problems = [];
    const add = (s) => { if (!NOISE.test(s) && problems.length < 12 && !problems.includes(s)) problems.push(s); };
    page.on('pageerror', (e) => add('Exception: ' + (e.stack || e).toString().slice(0, 500)));
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && add(`Console ${m.type()}: ${m.text().slice(0, 500)}`));
    page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1') && !/^(data|blob):/.test(r.url())) add('Loads from the network: ' + r.url().slice(0, 120)); });
    await page.goto(url(query));
    await page.waitForFunction(() => window.__GAME__?.state().frames > 3, null, { timeout: 60000 }).catch(() => add('The game did not render within 60 s, or window.__GAME__ is missing.'));
    const held = new Set();
    const g = {
      page, ctx, problems, log,
      state: () => page.evaluate(() => window.__GAME__.state()),
      wait: (s) => page.waitForTimeout(s * 1000),
      async press(k, s = 0.07) { await page.keyboard.down(k); await page.waitForTimeout(s * 1000); await page.keyboard.up(k); },
      async hold(...keys) { for (const k of held) if (!keys.includes(k)) { held.delete(k); await page.keyboard.up(k); } for (const k of keys) if (!held.has(k)) { held.add(k); await page.keyboard.down(k); } },
      stop: () => g.hold(),
      /** Walk toward a world direction with WASD, whatever way the camera faces. */
      steer(s, dx, dz) { const b = s.basis, l = Math.hypot(dx, dz) || 1, r = (dx * b.rx + dz * b.rz) / l, f = (dx * b.fx + dz * b.fz) / l, k = []; if (r > 0.38) k.push('KeyD'); if (r < -0.38) k.push('KeyA'); if (f > 0.38) k.push('KeyW'); if (f < -0.38) k.push('KeyS'); return g.hold(...k); },
      visible: (sel) => page.locator(sel).first().isVisible().catch(() => false),
      click: (sel) => page.locator(sel).first().click({ timeout: 8000 }),
      async until(fn, s = 10) { const end = Date.now() + s * 1000; let v; while (Date.now() < end) { v = await g.state(); if (fn(v)) return v; await page.waitForTimeout(60); } return null; },
      async shotOnce(name) { if (!taken.has(name)) { taken.add(name); await g.shot(name); } },
      /** The code printed under the picture proves that a reviewer opened it. Only its hash is stored. */
      async shot(name) {
        const q = await page.evaluate(() => window.__GAME__.view?.(2, true)), f = (await g.state()).frames; // pictures are judged at full quality
        await page.waitForFunction((n) => window.__GAME__.state().frames > n + 1, f, { timeout: 15000 }).catch(() => {});
        const png = await page.screenshot(), code = Array.from(crypto.randomBytes(6), (b) => 'ACDEFHJKLMNPRTUVWXY34679'[b % 24]).join(''), v = page.viewportSize(); if (q !== undefined) await page.evaluate((n) => window.__GAME__.view(n), q);
        await stampPage.setViewportSize({ width: v.width, height: v.height + 34 });
        await stampPage.setContent(`<body style="margin:0;background:#fff;font:700 20px/34px monospace"><img width="${v.width}" height="${v.height}" style="display:block" src="data:image/png;base64,${png.toString('base64')}"><div style="padding:0 10px;letter-spacing:3px">${code}</div>`);
        const file = `${String(report.shots.length + 1).padStart(2, '0')}-${name}.png`, out = await stampPage.screenshot({ path: path.join(shots, file) });
        report.shots.push({ file, sha: sha(out), code: sha(salt + code) });
      },
    };
    return g;
  }
  const colours = async (g) => { // a blank or single-colour frame means the scene is broken
    const b64 = (await g.page.screenshot()).toString('base64');
    return stampPage.evaluate(async (d) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = 64; c.height = 36; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 64, 36); const p = x.getImageData(0, 0, 64, 36).data, s = new Set(); for (let k = 0; k < p.length; k += 4) s.add((p[k] >> 4) * 256 + (p[k + 1] >> 4) * 16 + (p[k + 2] >> 4)); return s.size; }, b64);
  };
  const layout = (g, sels) => g.page.evaluate((sels) => {
    const W = innerWidth, H = innerHeight, bad = [], all = sels.flatMap((s) => [...document.querySelectorAll(s)]).filter((e) => e.offsetParent !== null || e.getClientRects().length);
    if (!all.length) bad.push('no touch targets are visible');
    const R = all.map((e) => ({ n: e.getAttribute('aria-label') || e.textContent.trim().slice(0, 16) || e.tagName, r: e.getBoundingClientRect(), round: parseFloat(getComputedStyle(e).borderRadius) >= 40 || getComputedStyle(e).borderRadius === '50%' }));
    for (const { n, r } of R) { if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`"${n}" is off screen`); if (Math.min(r.width, r.height) < 43) bad.push(`"${n}" is smaller than 44 px`); }
    R.forEach((a, i) => R.slice(i + 1).forEach((b) => { const dx = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), dy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top), hit = a.round && b.round ? Math.hypot(a.r.x + a.r.width / 2 - b.r.x - b.r.width / 2, a.r.y + a.r.height / 2 - b.r.y - b.r.height / 2) < (a.r.width + b.r.width) / 2 - 2 : dx > 2 && dy > 2; if (hit) bad.push(`"${a.n}" overlaps "${b.n}"`); }));
    return bad;
  }, sels);
  const guard = async (id, fn) => { try { await fn(); } catch (e) { check(id, false, 'The tester could not finish: ' + (e.message || e).split('\n')[0]); } };
  const DESK = { width: 1280, height: 720 };

  let mid = null; // the save as it was right after the first real progress
  try {
    log('1. Start and controls');
    await guard('boot', async () => {
      const g = await open(DESK), s0 = await g.state();
      for (const k of ['mode', 't', 'frames', 'cheats', 'gpu']) if (s0[k] === undefined) check('contract', false, `state().${k} is missing`);
      check('build-matches-source', (await g.page.evaluate(() => window.__GAME__.build)) === hash, 'Run "forge build" before "forge play".');
      check('screen-not-blank', (await colours(g)) > 24, `${await colours(g)} distinct colours`);
      await g.shot('title'); await D.start(g);
      if ((await g.state()).player && D.steers !== false) for (const [k, ax, sg] of [['KeyD', 'r', 1], ['KeyA', 'r', -1], ['KeyW', 'f', 1], ['KeyS', 'f', -1]]) {
        const a = await g.state(); await g.press(k, 0.55); const b = await g.state(), dx = b.player.x - a.player.x, dz = b.player.z - a.player.z, v = (dx * a.basis[ax + 'x'] + dz * a.basis[ax + 'z']) * sg;
        check('move-' + k, v > 0.4, `moved ${v.toFixed(2)} in the expected screen direction`);
      }
      for (const c of D.controls) {
        let ok = false; await g.wait(0.6); const a = await g.state(); await g.page.keyboard.down(c.key); for (const e = Date.now() + 2500; Date.now() < e && !ok; ) { ok = c.works(a, await g.state()); await g.wait(0.02); } await g.page.keyboard.up(c.key);
        check('control-' + c.name, ok, c.key);
      }
      if (D.pause) { await g.press(D.pause.key); const s = await g.until(D.pause.is, 3); check('pause-opens', s); if (s) { await g.wait(0.4); await g.shot('pause'); const a = await g.state(); await g.wait(0.7); check('pause-stops-time', (await g.state()).t === a.t); await g.press(D.pause.key); check('pause-closes', await g.until((v) => !D.pause.is(v), 3)); } }
      check('no-errors-start', !g.problems.length, g.problems.join('\n')); await g.ctx.close();
    });

    log('2. Full play-through with real keys');
    await guard('play-through', async () => {
      const g = await open(quick ? { width: 960, height: 540 } : DESK), t0 = Date.now(), end = t0 + (quick ? 4 : minutes) * 60000, mem = {}; let s = await g.state(), deaths = 0, was = false, last = '', since = Date.now(), nan = false, peak = { calls: 0, triangles: 0 }; const trail = [];
      await D.start(g);
      while (Date.now() < end) {
        s = await g.state(); if (D.isWin(s)) break;
        const L = D.isLose(s); if (L && !was) { deaths++; log(`     lost at step ${D.progress(s)}`); } was = L;
        if (/null/.test(JSON.stringify([s.player, s.foes ?? []]))) nan = true; // NaN and Infinity turn into null
        peak = { calls: Math.max(peak.calls, s.gpu.calls), triangles: Math.max(peak.triangles, s.gpu.triangles) };
        const key = [D.progress(s), s.mode, Math.round((s.player?.x || 0) / 2), Math.round((s.player?.z || 0) / 2), (s.foes || []).map((f) => Math.round(f.hp)).join()].join('|');
        if (key !== last) { last = key; since = Date.now(); } else if (Date.now() - since > 25000) { await g.shot('stuck'); break; }
        if (trail.at(-1)?.step !== D.progress(s)) { trail.push({ step: D.progress(s), at: Math.round((Date.now() - t0) / 1000), t: Math.round(s.t), hp: s.player?.hp }); log(`     step ${D.progress(s)} after ${trail.at(-1).at} s`); if (trail.length === 2) mid = { step: D.progress(s), storage: await g.ctx.storageState() }; }
        await D.think(g, s, mem);
      }
      await g.stop(); s = await g.state(); const won = D.isWin(s);
      if (won) { await g.wait(0.6); await g.shot('victory'); }
      report.run = { won, seconds: Math.round((Date.now() - t0) / 1000), gameSeconds: Math.round(s.t), deaths, cheats: s.cheats, trail, peak };
      check('game-can-be-finished', won, won ? `${report.run.seconds} s, ${deaths} defeats` : `Stopped at step ${D.progress(s)}, mode ${s.mode}. Player ${JSON.stringify(s.player)}, foes ${JSON.stringify(s.foes)}`);
      check('no-cheats', s.cheats === 0, `${s.cheats} debug calls`); check('no-invalid-numbers', !nan);
      check('draw-calls', peak.calls <= cfg.budgets.maxDrawCalls, `${peak.calls} of ${cfg.budgets.maxDrawCalls}`); check('triangles', peak.triangles <= cfg.budgets.maxTriangles, `${peak.triangles} of ${cfg.budgets.maxTriangles}`);
      check('no-errors-play', !g.problems.length, g.problems.join('\n')); await g.ctx.close();
    });
    if (!quick) {
      log('3. Losing, retrying, saving, leaks');
      await guard('lose-and-retry', async () => {
        const g = await open({ width: 960, height: 540 }); await D.start(g); const until = Date.now() + 240000; let s = await g.state();
        while (Date.now() < until && !D.isLose(s)) { await D.lose(g, s); await g.wait(0.05); s = await g.state(); }
        if (check('can-lose', D.isLose(s), 'An unattended player must eventually lose. If your game has no defeat, export noDefeat = true.' ) ) {
          await g.wait(0.3); await g.shotOnce('defeat'); const at = D.progress(s), mem0 = s.gpu.geometries; await D.think(g, s, {}); s = await g.until((v) => !D.isLose(v), 6); check('retry-works', s, s && `returns to step ${D.progress(s)}`); check('retry-keeps-progress', s && D.progress(s) >= at);
          await g.wait(1); const g1 = (await g.state()).gpu.geometries; check('no-geometry-leak', g1 - mem0 <= cfg.budgets.maxGeometryGrowth, `${mem0} then ${g1}`);
        }
        check('no-errors-retry', !g.problems.length, g.problems.join('\n')); await g.ctx.close();
      });
      if (D.resume) await guard('save-and-reload', async () => {
        if (!mid) return check('save-and-reload', false, 'The play-through never reached a second step, so saving could not be tested. For a game without saving, do not export resume.');
        const g = await open({ width: 960, height: 540 }, { storage: mid.storage }); await D.resume(g); const s = await g.state(); check('save-and-reload', D.progress(s) === mid.step, `saved at step ${mid.step}, a fresh browser continues at step ${D.progress(s)}`); check('no-errors-reload', !g.problems.length, g.problems.join('\n')); await g.ctx.close();
      });
      log('4. Random input');
      await guard('random-input', async () => {
        const g = await open({ width: 960, height: 540 }); await D.start(g); const keys = [...D.controls.map((c) => c.key), 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'Escape', 'Tab', 'Enter'], f0 = (await g.state()).frames; let bad = false, seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 150; i++) { const k = keys[(R() * keys.length) | 0]; if (R() < 0.2) await g.page.mouse.click(60 + R() * 840, 60 + R() * 420, { button: R() < 0.3 ? 'right' : 'left' }); else await g.press(k, 0.02 + R() * 0.16); if (i % 15 === 0) bad ||= /null/.test(JSON.stringify((await g.state()).player)); }
        const s = await g.state(); check('survives-random-input', !bad && s.frames > f0 && !g.problems.length, g.problems.join('\n') || `${s.frames - f0} frames drawn, no errors`); await g.ctx.close();
      });
    }
    log('5. Phones');
    for (const [n, w, h] of quick ? [['phone', 844, 390]] : [['phone', 844, 390], ['small-phone', 667, 375], ['phone-upright', 390, 844]]) await guard(n, async () => {
      const g = await open({ width: w, height: h }, { mobile: true }), s0 = await g.state();
      if (h > w && cfg.forceLandscape !== false) check(n + '-forced-landscape', s0.rotated);
      await D.start(g); await g.wait(0.5); await g.shot(n); const bad = await layout(g, D.touch.targets); check(n + '-layout', !bad.length, bad.join('; '));
      const box = async (sel) => { const b = await g.page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
      const cdp = await g.ctx.newCDPSession(g.page), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
      if (D.touch.stick) { const c = await box(D.touch.stick), a = await g.state(); await touch('touchStart', [{ ...c, id: 1 }]); await touch('touchMove', [{ x: c.x + 50, y: c.y + (h > w ? 0 : 1), id: 1 }]); await g.wait(0.7); await touch('touchEnd', []); const b = await g.state(); check(n + '-stick', Math.hypot(b.player.x - a.player.x, b.player.z - a.player.z) > 0.6); }
      const a = await g.state(), c = await box(D.touch.button); let ok = false; await touch('touchStart', [{ ...c, id: 2 }]); for (const e = Date.now() + 2500; Date.now() < e && !ok; ) { ok = D.touch.works(a, await g.state()); await g.wait(0.02); } await touch('touchEnd', []); check(n + '-button', ok); check(n + '-no-errors', !g.problems.length, g.problems.join('\n')); await g.ctx.close();
    });
    check('file-size', html.length / 1024 <= cfg.budgets.maxKB, `${Math.round(html.length / 1024)} KB of ${cfg.budgets.maxKB} KB`);
  } finally { await browser.close(); server.close(); }
  if (D.noDefeat) report.checks = report.checks.filter((c) => c.id !== 'can-lose');
  report.passed = report.checks.every((c) => c.ok);
  report.seal = seal(report);
  fs.writeFileSync(path.join(root, 'forge/report.json'), JSON.stringify(report, null, 1));
  return report;
}
