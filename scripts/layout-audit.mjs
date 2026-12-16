// Layout audit: renders the pendulum (Part A, stopwatch running, pendulum
// swinging; and its panels placed from a fresh load against the pinned
// region) and circuits problem 2 (Part A thermistor divider, voltmeter
// placed, heater on) at five viewport sizes. `--pages caliper` instead
// audits the vernier caliper on its own page (jaws closed, magnifier open,
// jaws opened under it), against its own baseline,
// scripts/layout-audit.caliper.baseline.json; `--pages goniometer` audits
// the microwave goniometer on its own page (table and arm dragged, keys,
// the table's stops), against scripts/layout-audit.goniometer.baseline.json;
// `--pages microwave` takes the microwave bench through Part A and Part B
// (specimens, meter, beam block, caliper on the slab and in the gap, the
// metre rule against the slab),
// against scripts/layout-audit.microwave.baseline.json; `--pages disk` takes
// the glass disk through its panel, a reading at each order, the stage's drag
// and keys, and the zero check with the disk lifted out, against
// scripts/layout-audit.disk.baseline.json; `--pages prism` takes the
// dispersion bench through its line selector, the table's drag and keys, the
// turn-back, the TIR state, the prism lifted out, the tape's READ and its
// printed bench scale, and the magnifier anywhere (over the rule, the tape and
// the prism), against scripts/layout-audit.prism.baseline.json. Saves a viewport
// screenshot (the fold) and a full-page screenshot of each, and prints
// element geometry so "what's above the fold" and "can the apparatus and
// the instrument be seen together" are measured, not eyeballed.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';

// Usage (against a running server — `npm run build && npm run start`, or
// `npm run dev`):
//   node scripts/layout-audit.mjs [--base http://localhost:3000] [--sizes 1920x1080,1440x900,1280x800,390x844,375x667]
//        [--out scripts/audit-output/layout] [--json scripts/audit-output/layout-audit.json]
//        [--edge <path to msedge/chrome>] [--pages pendulum,circuits,builder | caliper | goniometer | microwave | disk | prism]
// Drives a headless Chromium (Edge by default on Windows; --edge or
// $AUDIT_BROWSER for anything else) over the DevTools protocol — no
// Playwright dependency. Screenshots go to --out, which is gitignored;
// compare the JSON with scripts/layout-audit.baseline.json, and copy a new run
// over the baseline once a layout change is deliberate.
const { values: opt } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://localhost:3000' },
    sizes: { type: 'string', default: '1920x1080,1440x900,1280x800,390x844,375x667' },
    out: { type: 'string', default: 'scripts/audit-output/layout' },
    json: { type: 'string', default: 'scripts/audit-output/layout-audit.json' },
    edge: { type: 'string', default: process.env.AUDIT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' },
    pages: { type: 'string', default: 'pendulum,circuits,builder' },
  },
});
const PAGES = opt.pages.split(',');
const edge = opt.edge;
const profile = mkdtempSync(join(tmpdir(), 'praxis-audit-'));
const base = opt.base;
const outDir = opt.out;
const outJson = opt.json;
const ONLY = opt.sizes.split(',');
mkdirSync(dirname(outJson), { recursive: true });

mkdirSync(outDir, { recursive: true });
const proc = spawn(edge, ['--headless=new', '--disable-gpu', '--remote-debugging-port=9339', `--user-data-dir=${profile}`, '--window-size=1920,1080', 'about:blank']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 50; i++) { try { t = await (await fetch('http://127.0.0.1:9339/json')).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(t.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error((r.result.exceptionDetails.exception?.description || e) + " | PAGE ERRS: " +JSON.stringify(errs).slice(0, 3000)); return r.result.result.value; };
const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
const hover = (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 });

const SIZES = [
  { w: 1920, h: 1080, mobile: false },
  { w: 1440, h: 900, mobile: false },
  { w: 1280, h: 800, mobile: false },
  { w: 390, h: 844, mobile: true },
  { w: 375, h: 667, mobile: true }, // the commonest small phone
].filter((s) => ONLY.includes(`${s.w}x${s.h}`));

// Page-coordinate rect of every element we care about, plus viewport size.
const GEOM = (sels) => `(() => {
  const out = { vw: innerWidth, vh: innerHeight, docH: document.documentElement.scrollHeight };
  for (const [k, s] of Object.entries(${JSON.stringify(sels)})) {
    const e = document.querySelector(s);
    if (!e) { out[k] = null; continue; }
    const r = e.getBoundingClientRect();
    out[k] = r.width === 0 && r.height === 0 ? 'hidden' : { top: Math.round(r.top + scrollY), bottom: Math.round(r.bottom + scrollY), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width) };
  }
  return out;
})()`;

async function setSize(s) {
  await send('Emulation.setDeviceMetricsOverride', { width: s.w, height: s.h, deviceScaleFactor: s.mobile ? 2 : 1, mobile: s.mobile });
}
async function open(path) {
  await send('Page.navigate', { url: base + path });
  await sleep(2500);
  await ev(`Object.keys(localStorage).filter(k => k.startsWith('praxis:')).forEach(k => localStorage.removeItem(k))`);
  await send('Page.reload');
  await sleep(3500);
}
async function shots(name) {
  await ev(`window.scrollTo({ top: 0, behavior: 'instant' })`);
  await sleep(400);
  let r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, `${name}.png`), Buffer.from(r.result.data, 'base64'));
  r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: await ev(`({ x: 0, y: 0, width: innerWidth, height: document.documentElement.scrollHeight, scale: 1 })`) });
  writeFileSync(join(outDir, `${name}-full.png`), Buffer.from(r.result.data, 'base64'));
  await setSizeAgain();
}
let current;
async function setSizeAgain() { await setSize(current); } // full-page capture can disturb the override
const clickText = (sel, txt) => ev(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find(b => b.textContent.trim() === ${JSON.stringify(txt)}); if (!b) throw new Error('no ' + ${JSON.stringify(txt)}); b.click(); })()`);

const results = {};

// The caliper's drawing extent (lib/instruments/caliperScene.js's
// CALIPER_EXTENT), to find its slider on the canvas, and the session seed
// its audit runs at.
const CALIPER_LEFT_CM = -1.7;
const CALIPER_WIDTH_CM = 15 + 5.5 - CALIPER_LEFT_CM;
const CALIPER_SEED = 2006;
// The goniometer's drawing extent and fill (lib/microwave/goniometerScene.js's
// GONIOMETER_EXTENT, components/Goniometer.js's FILL), to find its table
// and arm on the canvas.
const GON_EXTENT = { left: -1.55, right: 1.55, top: -1.55, bottom: 1.06 };
const GON_FILL = 0.96;
// The disk's drawing extent half-width (lib/disk/diskScene.js's DISK_EXTENT
// is symmetric) and fill (components/DiskBench.js), to find the laser and the
// entry spot on its canvas from world cm.
const DISK_HALF_CM = 12.1;
const DISK_FILL = 0.96;
// The dispersion bench's fixed drawing extent and fill (lib/prism/prismScene.js's
// PRISM_EXTENT, components/PrismBench.js), to find the table and the screen's
// slit line on its canvas from world cm.
const PRISM_EXTENT = { left: -31, right: 132, top: 9.5, bottom: -143 };
const PRISM_FILL = 0.96;
// An AnchoredPopover's placement: which side, wholly on screen below the
// header, and whether it covers the panel (the caliper's by default). `dismiss` presses its
// first button (a note's GOT IT).
const popoverAt = (sel, dismiss, panelSel = '.instrument.caliper') => `(() => {
  const pop = document.querySelector(${JSON.stringify(sel)});
  if (!pop) return { present: false };
  const r = pop.getBoundingClientRect();
  const head = document.querySelector('header').getBoundingClientRect().bottom;
  const panel = document.querySelector(${JSON.stringify(panelSel)}).getBoundingClientRect();
  const out = {
    present: true, side: pop.dataset.side, visible: getComputedStyle(pop).visibility,
    rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)],
    onScreen: r.left >= 0 && r.right <= document.documentElement.clientWidth && r.top >= head && r.bottom <= innerHeight,
    overlapsPanel: r.left < panel.right && r.right > panel.left && r.top < panel.bottom && r.bottom > panel.top,
    scrollY: Math.round(scrollY),
  };
  if (${dismiss}) pop.querySelector('button').click();
  return out;
})()`;
// A screenshot of one element, as it sits in the viewport (a fixed
// popover moves if the capture is taken beyond the viewport).
async function clip(sel, name) {
  await ev(`window.scrollTo({ top: 0, behavior: 'instant' })`);
  await sleep(200);
  const b = await ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height, scale: 1 }; })()`);
  const r = await send('Page.captureScreenshot', { format: 'png', clip: b });
  writeFileSync(join(outDir, `${name}.png`), Buffer.from(r.result.data, 'base64'));
}

const PENDULUM_SELS = {
  header: 'header',
  workspace: '.pendulum-workspace',
  problem: '[data-pane="problem"]',
  task: '.pendulum-task',
  answer: '.answer-box',
  table: '[data-pane="data"] .pendulum-table-box',
  canvas: '#pendulum-canvas',
  controls: '.pendulum-controls',
  hint: '.bench-hint, .pendulum-frame .hint',
  pinned: '.bench-pinned',
  menu: '.instrument-menu',
  stopwatch: '.instrument-panels .instrument',
  stopwatchRead: '.instrument-panels .instrument .instrument-read',
  photogate: '.instrument-panels .instrument:nth-child(2)',
  plot: '.pendulum-plot',
  plotCanvas: '.plot-canvas',
};

const CIRCUIT_SELS = {
  header: 'header',
  workspace: '.pendulum-workspace',
  problem: '[data-pane="problem"]',
  table: '[data-pane="data"] .pendulum-table-box',
  canvas: '#circuit-canvas',
  hint: '.bench-hint, .circuit-frame .hint',
  pinned: '.bench-pinned',
  toolbar: '.circuit-toolbar',
  inventory: '.circuit-inventory',
  heater: '.circuit-heater',
  heaterTemp: '.circuit-heater-temp',
  meters: '.circuit-meters',
  plot: '.pendulum-plot',
  plotCanvas: '.plot-canvas',
};

// The student's own move: from the top of the page, scroll a reading into
// view (block 'nearest', which is what scrolling down until it appears
// amounts to), then check what is *actually* visible — inside the viewport,
// below the sticky header, and not covered by anything (a pinned panel
// included), sampled with elementFromPoint at five points per element.
const RESET_SCROLL = `(() => { document.querySelectorAll('.pendulum-col-right').forEach((e) => (e.scrollTop = 0)); window.scrollTo({ top: 0, behavior: 'instant' }); })()`;
const VISIBLE = (sels) => `(() => {
  const head = document.querySelector('header').getBoundingClientRect().bottom;
  const out = {};
  for (const [k, s] of Object.entries(${JSON.stringify(sels)})) {
    const e = document.querySelector(s);
    if (!e) { out[k] = null; continue; }
    const r = e.getBoundingClientRect();
    if (r.height === 0) { out[k] = 'hidden'; continue; }
    const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    const pts = [[cx, r.top + 2], [cx, r.bottom - 2], [r.left + 2, cy], [r.right - 2, cy], [cx, cy]];
    const clear = pts.every(([x, y]) => { const h = document.elementFromPoint(x, y); return !!h && (h === e || e.contains(h)); });
    // 1.5px of slack: scrollIntoView rounds scrollTop to whole pixels, which
    // can leave a fractional edge just past the viewport.
    out[k] = r.top >= head - 1.5 && r.bottom <= innerHeight + 1.5 && clear;
    out[k + '@'] = [Math.round(r.top), Math.round(r.bottom)];
  }
  // Where the pinned region ends, and the window left beneath it.
  const pin = [...document.querySelectorAll('.bench-pinned, .scope-pinned')].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0).pop();
  out['pinned@'] = pin ? [Math.round(pin.top), Math.round(pin.bottom)] : null;
  out['view@'] = [Math.round(head), innerHeight];
  const col = document.querySelector('.pendulum-col-right');
  out.scroll = { page: Math.round(scrollY), max: document.documentElement.scrollHeight - innerHeight, col: col ? Math.round(col.scrollTop) : null, colMax: col ? col.scrollHeight - col.clientHeight : null };
  return out;
})()`;
// The student scrolls the page down to the bench first (so a sticky bench
// column, if there is one, is pinned), then scrolls on until the reading
// appears. The dev server's floating badge is removed so it can't count as
// covering a panel near the bottom-left corner.
// The same reading straight from page load, with no deliberate scroll to the
// bench first: scrollIntoView scrolls whatever ancestors it must (the bench
// column, then the page). This is what the title/lede height decides.
async function fromLoad(target, sels) {
  await ev(RESET_SCROLL);
  await ev(`document.querySelectorAll('nextjs-portal').forEach((e) => e.remove())`);
  await sleep(150);
  await ev(`document.querySelector(${JSON.stringify(target)}).scrollIntoView({ block: 'nearest', behavior: 'instant' })`);
  await sleep(250);
  return ev(VISIBLE(sels));
}
// A student who has read the bench's how-to strip dismisses it; measure
// the bench as they then use it. No-op where there's no dismissible strip.
const dismissHint = () => ev(`(() => { const b = document.querySelector('.bench-hint button'); if (!b) return false; b.click(); return true; })()`);
// Dismiss whichever instrument note card is showing (the one just placed).
// Records the open popover first: which side, whether it's wholly on screen
// below the header, and whether it touches the pinned apparatus.
const dismissNote = () => ev(`(() => {
  const pop = document.querySelector('.instrument-popover');
  if (!pop) return { present: false };
  const r = pop.getBoundingClientRect();
  const head = document.querySelector('header').getBoundingClientRect().bottom;
  const pin = document.querySelector('.bench-pinned').getBoundingClientRect();
  const out = {
    present: true, side: pop.dataset.side, visible: getComputedStyle(pop).visibility,
    rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)],
    pinned: [Math.round(pin.left), Math.round(pin.top), Math.round(pin.right), Math.round(pin.bottom)],
    onScreen: r.left >= 0 && r.right <= document.documentElement.clientWidth && r.top >= head && r.bottom <= innerHeight,
    overlapsApparatus: r.left < pin.right && r.right > pin.left && r.top < pin.bottom && r.bottom > pin.top,
    scrollY: Math.round(scrollY),
  };
  pop.querySelector('button').click();
  return out;
})()`);
async function reach(target, sels) {
  await ev(RESET_SCROLL);
  await ev(`document.querySelectorAll('nextjs-portal').forEach((e) => e.remove())`);
  await ev(`(() => { const w = document.querySelector('.pendulum-workspace') || document.querySelector('.circuit-bench'); const head = document.querySelector('header').getBoundingClientRect().bottom; window.scrollTo({ top: w.getBoundingClientRect().top + scrollY - head, behavior: 'instant' }); })()`);
  await sleep(150);
  await ev(`document.querySelector(${JSON.stringify(target)}).scrollIntoView({ block: 'nearest', behavior: 'instant' })`);
  await sleep(150);
  // scrollIntoView can leave the page a few px short of pinning a
  // scrolling bench column; finish the page scroll as a student would.
  await ev(`(() => { const c = document.querySelector('.pendulum-col-right'); if (!c || getComputedStyle(c).overflowY !== 'auto') return; const head = document.querySelector('header').getBoundingClientRect().bottom; const want = document.querySelector('.pendulum-workspace').getBoundingClientRect().top + scrollY - head; if (scrollY < want) window.scrollTo({ top: want, behavior: 'instant' }); })()`);
  await sleep(250);
  return ev(VISIBLE(sels));
}

for (const s of SIZES) {
  current = s;
  const tag = `${s.w}x${s.h}`;
  await setSize(s);

  if (PAGES.includes('pendulum')) {
  // ---------- pendulum ----------
  await open('/simulations/pendulum');
  if (s.mobile) await clickText('.pendulum-tabs button', 'SIMULATION');
  await sleep(300);
  const pBefore = await ev(GEOM(PENDULUM_SELS));
  const pHintDismissed = await dismissHint();
  await sleep(200);
  await clickText('.instrument-menu button', 'STOPWATCH');
  await sleep(300);
  // First placement shows the instrument's note card; measure that, then
  // dismiss it as a student who has read it would.
  const pStopwatchFirstUse = await ev(GEOM(PENDULUM_SELS));
  const pStopwatchCard = await dismissNote();
  await sleep(200);
  const pWithStopwatch = await ev(GEOM(PENDULUM_SELS));
  // Pull the bob out to ~15° and release, then start the stopwatch.
  await ev(`document.getElementById('pendulum-canvas').scrollIntoView({ block: 'center', behavior: 'instant' })`);
  await sleep(300);
  const g = await ev(`(() => { const r = document.getElementById('pendulum-canvas').getBoundingClientRect(); const pxPerM = Math.min(r.height * 0.86 / 0.55, r.width * 0.86 / 0.5); return { x: r.left + r.width / 2, y: r.top + r.height * 0.1, pxPerM }; })()`);
  const L = 0.37;
  const at = (deg) => ({ x: g.x + L * g.pxPerM * Math.sin((deg * Math.PI) / 180), y: g.y + L * g.pxPerM * Math.cos((deg * Math.PI) / 180) });
  let p = at(0);
  await mouse('mouseMoved', p.x, p.y); await mouse('mousePressed', p.x, p.y);
  for (let d = 2; d <= 16; d += 2) { p = at(d); await mouse('mouseMoved', p.x, p.y); await sleep(20); }
  await mouse('mouseReleased', p.x, p.y);
  await clickText('.pendulum-controls button', 'RELEASE');
  await clickText('.instrument-panels button', 'START');
  await sleep(1200);
  const pActive = await ev(GEOM(PENDULUM_SELS));
  const pAtFold = await ev(VISIBLE({ canvas: '#pendulum-canvas', stopwatchRead: '.instrument-panels .instrument .instrument-read', stopwatch: '.instrument-panels .instrument' }));
  const pReach = {
    toStopwatchRead: await reach('.instrument-panels .instrument .instrument-read', { canvas: '#pendulum-canvas', stopwatchRead: '.instrument-panels .instrument .instrument-read' }),
    toStopwatch: await reach('.instrument-panels .instrument', { canvas: '#pendulum-canvas', stopwatch: '.instrument-panels .instrument' }),
    toPlot: await reach('.plot-canvas', { canvas: '#pendulum-canvas', plotCanvas: '.plot-canvas' }),
    // The plot as the thing in use: is the whole block (selectors, canvas,
    // line buttons) on screen once it's scrolled to?
    toPlotWhole: await reach('.pendulum-plot', { plot: '.pendulum-plot', plotCanvas: '.plot-canvas' }),
    fromLoadToStopwatch: await fromLoad('.instrument-panels .instrument', { canvas: '#pendulum-canvas', stopwatch: '.instrument-panels .instrument' }),
  };
  // Phone: the table and plot now live in the DATA tab, not under the bench.
  if (s.mobile) {
    await clickText('.pendulum-tabs button', 'DATA'); await sleep(300);
    pReach.dataTab = { geom: await ev(GEOM(PENDULUM_SELS)), toTable: await reach('.pendulum-table-box', { table: '.pendulum-table-box' }), toPlotWhole: await reach('.pendulum-plot', { plot: '.pendulum-plot', plotCanvas: '.plot-canvas' }) };
    await clickText('.pendulum-tabs button', 'SIMULATION'); await sleep(300);
  }
  await ev(RESET_SCROLL);
  await shots(`pendulum-${tag}`);
  // A second instrument with its own panel.
  await clickText('.instrument-menu button', 'PHOTOGATE');
  await sleep(300);
  const pPhotogateFirstUse = await ev(GEOM(PENDULUM_SELS));
  const pPhotogateCard = await dismissNote();
  await sleep(200);
  const pTwo = await ev(GEOM(PENDULUM_SELS));
  const pReachTwo = await reach('.instrument-panels .instrument:nth-child(2)', { canvas: '#pendulum-canvas', stopwatch: '.instrument-panels .instrument', photogate: '.instrument-panels .instrument:nth-child(2)' });
  results[`pendulum-${tag}`] = { hintDismissed: pHintDismissed, before: pBefore, withStopwatch: pWithStopwatch, active: pActive, withPhotogateToo: pTwo, firstUse: { stopwatchCard: pStopwatchCard, stopwatch: pStopwatchFirstUse.stopwatch, photogateCard: pPhotogateCard, photogate: pPhotogateFirstUse.photogate }, atFold: pAtFold, reach: { ...pReach, toPhotogateWithStopwatch: pReachTwo } };
  }

  if (PAGES.includes('pendulum')) {
  // ---------- pendulum: instrument panels against the pinned region ----------
  // From a fresh load with the how-to strip still up, as a first-time
  // student finds it: place the stopwatch, then the photogate, and after
  // each check the new panel (and the menu row above it, and the panel
  // placed before) is wholly on screen, below the header and clear of the
  // pinned apparatus, without the student scrolling. Then how far a
  // student can scroll the bench, from where placing left it, before the
  // first panel passes under (scrollWhileClear). Also the walkthrough's
  // GUIDED / SELF toggle above the apparatus (modeToggle).
  await open('/simulations/pendulum');
  if (s.mobile) await clickText('.pendulum-tabs button', 'SIMULATION');
  await sleep(300);
  const panelSel = (name) => `[...document.querySelectorAll('.instrument-panels .instrument')].find((e) => e.querySelector('.instrument-head b')?.textContent === '${name}')`;
  const CLEAR = (sel) => `(() => {
    const e = ${sel}; if (!e) return null;
    const r = e.getBoundingClientRect();
    const head = document.querySelector('header').getBoundingClientRect().bottom;
    const pin = document.querySelector('.bench-pinned').getBoundingClientRect();
    return { at: [Math.round(r.top), Math.round(r.bottom)], pinned: [Math.round(pin.top), Math.round(pin.bottom)], clear: r.top >= pin.bottom - 0.5 && r.top >= head - 0.5 && r.bottom <= innerHeight + 0.5 };
  })()`;
  const HINT = `document.querySelector('.bench-hint') ? 'strip' : document.querySelector('.bench-hint-reopen') ? 'collapsed to ?' : 'none'`;
  const panels = { hintBefore: await ev(HINT) };
  // The walkthrough's GUIDED / SELF toggle above the apparatus: where it
  // is at load, and once a student scrolls to it (nearest), on screen,
  // painted on top and not overlapping the pinned region; then, after
  // the panels are placed, driving the stored mode (and the coach marks)
  // both ways.
  const TOGGLE = `(() => {
    const e = document.querySelector('.mode-switch'); if (!e) return { present: false };
    const r = e.getBoundingClientRect();
    const head = document.querySelector('header').getBoundingClientRect().bottom;
    const pin = document.querySelector('.bench-pinned').getBoundingClientRect();
    const h = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    return { present: true, at: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], clear: !(r.top < pin.bottom - 0.5 && r.bottom > pin.top + 0.5) && r.top >= head - 0.5 && r.bottom <= innerHeight + 0.5 && r.right <= document.documentElement.clientWidth, painted: !!h && e.contains(h), pressed: [...e.querySelectorAll('button')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent.trim()) };
  })()`;
  const MODE = `(() => { try { return JSON.parse(localStorage.getItem('praxis:pendulum-mode'))?.mode ?? null; } catch { return null; } })()`;
  const MARK_UP = `!!document.querySelector('.coach-mark')`;
  panels.modeToggleReach = { atLoad: await ev(TOGGLE) };
  await ev(`document.querySelector('.mode-switch').scrollIntoView({ block: 'nearest', behavior: 'instant' })`);
  await sleep(300);
  panels.modeToggleReach.scrolledTo = await ev(TOGGLE);
  await ev(RESET_SCROLL);
  await sleep(300);
  await clickText('.instrument-menu button', 'STOPWATCH');
  await sleep(700);
  panels.stopwatch = { panel: await ev(CLEAR(panelSel('STOPWATCH'))), menu: await ev(CLEAR(`document.querySelector('.instrument-menu')`)), hint: await ev(HINT) };
  await ev(`document.querySelector('.instrument-popover button')?.click()`);
  await sleep(200);
  await clickText('.instrument-menu button', 'PHOTOGATE');
  await sleep(700);
  panels.photogate = { panel: await ev(CLEAR(panelSel('PHOTOGATE'))), stopwatchStill: await ev(CLEAR(panelSel('STOPWATCH'))), menu: await ev(CLEAR(`document.querySelector('.instrument-menu')`)) };
  await ev(`document.querySelector('.instrument-popover button')?.click()`);
  await sleep(200);
  // Where placing left the page, put back afterwards: a coach mark may
  // scroll to its target, and scrollWhileClear below starts from here.
  const SCROLLS = `(() => { const c = document.querySelector('.pendulum-col-right'); return { page: scrollY, col: c ? c.scrollTop : 0 }; })()`;
  const savedScroll = await ev(SCROLLS);
  panels.modeToggle = { afterPanels: await ev(TOGGLE), stored: await ev(MODE) };
  await clickText('.mode-switch button', 'GUIDED');
  await sleep(600);
  panels.modeToggle.guided = { stored: await ev(MODE), coachMark: await ev(MARK_UP), toggle: await ev(TOGGLE) };
  if (s.mobile) await clickText('.pendulum-tabs button', 'SIMULATION');
  await sleep(300);
  await ev(`document.querySelector('.mode-switch').scrollIntoView({ block: 'nearest', behavior: 'instant' })`);
  await sleep(200);
  await clickText('.mode-switch button', 'SELF');
  await sleep(400);
  panels.modeToggle.self = { stored: await ev(MODE), coachMark: await ev(MARK_UP), toggle: await ev(TOGGLE) };
  await ev(`(() => { const c = document.querySelector('.pendulum-col-right'); if (c) c.scrollTop = ${savedScroll.col}; window.scrollTo({ top: ${savedScroll.page}, behavior: 'instant' }); })()`);
  await sleep(200);
  // Scroll on from there, 4 px at a time, until the stopwatch passes under.
  panels.scrollWhileClear = await ev(`(async () => {
    const col = document.querySelector('.pendulum-col-right');
    const sc = col && getComputedStyle(col).overflowY === 'auto' ? col : null;
    const e = ${panelSel('STOPWATCH')};
    const head = document.querySelector('header').getBoundingClientRect().bottom;
    let n = 0;
    for (; n < 2000; n += 4) {
      const r = e.getBoundingClientRect(), pin = document.querySelector('.bench-pinned').getBoundingClientRect();
      if (!(r.top >= pin.bottom - 0.5 && r.top >= head - 0.5 && r.bottom <= innerHeight + 0.5)) break;
      const before = sc ? sc.scrollTop : scrollY;
      if (sc) sc.scrollTop += 4; else window.scrollBy(0, 4);
      await new Promise((r) => requestAnimationFrame(r));
      if ((sc ? sc.scrollTop : scrollY) === before) return { px: n, end: 'scroll ended first' };
    }
    return { px: n };
  })()`);
  results[`pendulum-panels-${tag}`] = panels;
  }

  if (PAGES.includes('circuits')) {
  // ---------- circuits problem 2, Part A ----------
  await open('/simulations/circuits-nonlinear');
  if (s.mobile) await clickText('.pendulum-tabs button', 'SIMULATION');
  await sleep(300);
  const cBefore = await ev(GEOM(CIRCUIT_SELS));
  const cHintDismissed = await dismissHint();
  await sleep(200);
  // Divider: battery left, 10k top-left, thermistor top-right, wires back
  // along the bottom; voltmeter across the thermistor via a row above.
  const ROWS = 6, COLS = 9;
  const place = async (label, ra, ca, rb, cb) => {
    await ev(`(() => { const l = [...document.querySelectorAll('.circuit-card-label')].find(e => e.textContent.trim() === ${JSON.stringify(label)}); if (!l) throw new Error('no card ${label}'); const b = l.closest('button'); if (!b.classList.contains('armed')) b.click(); })()`);
    await ev(`document.getElementById('circuit-canvas').scrollIntoView({ block: 'center', behavior: 'instant' })`);
    await sleep(150);
    const c = await ev(`(() => { const r = document.getElementById('circuit-canvas').getBoundingClientRect(); const cell = Math.min(r.width * 0.82 / ${COLS - 1}, r.height * 0.82 / ${ROWS - 1}); return { x0: r.left + (r.width - cell * ${COLS - 1}) / 2, y0: r.top + (r.height - cell * ${ROWS - 1}) / 2, cell }; })()`);
    const x = c.x0 + ((ca + cb) / 2) * c.cell;
    const y = c.y0 + ((ra + rb) / 2) * c.cell;
    await hover(x - 3, y - 3); await sleep(40);
    await hover(x, y); await sleep(60);
    await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y);
    await sleep(120);
  };
  await place('+9V', 2, 1, 3, 1);
  await place('10kΩ', 2, 1, 2, 2);
  await place('THERMISTOR', 2, 2, 2, 3);
  await place('WIRE', 2, 3, 3, 3);
  await place('WIRE', 3, 3, 3, 2);
  await place('WIRE', 3, 2, 3, 1);
  await place('WIRE', 1, 2, 2, 2);
  await place('WIRE', 1, 3, 2, 3);
  await place('V', 1, 2, 1, 3);
  const placedCount = await ev(`document.querySelectorAll('.circuit-meters li').length`);
  await clickText('.circuit-heater button', 'ON');
  await sleep(2500);
  const cActive = await ev(GEOM(CIRCUIT_SELS));
  cActive.metersListed = placedCount;
  cActive.heaterReading = await ev(`document.querySelector('.circuit-heater-temp')?.textContent`);
  const C_SELS = { canvas: '#circuit-canvas', heaterTemp: '.circuit-heater-temp', heater: '.circuit-heater', meters: '.circuit-meters' };
  const cAtFold = await ev(VISIBLE(C_SELS));
  const cReach = {
    toHeaterTemp: await reach('.circuit-heater-temp', C_SELS),
    toHeater: await reach('.circuit-heater', C_SELS),
    toMeters: await reach('.circuit-meters', C_SELS),
    toPlot: await reach('.plot-canvas', { canvas: '#circuit-canvas', plotCanvas: '.plot-canvas' }),
    toPlotWhole: await reach('.pendulum-plot', { plot: '.pendulum-plot', plotCanvas: '.plot-canvas' }),
    fromLoadToHeater: await fromLoad('.circuit-heater', C_SELS),
  };
  if (s.mobile) {
    await clickText('.pendulum-tabs button', 'DATA'); await sleep(300);
    cReach.dataTab = { geom: await ev(GEOM(CIRCUIT_SELS)), toTable: await reach('.pendulum-table-box', { table: '.pendulum-table-box' }), toPlotWhole: await reach('.pendulum-plot', { plot: '.pendulum-plot', plotCanvas: '.plot-canvas' }) };
    await clickText('.pendulum-tabs button', 'SIMULATION'); await sleep(300);
  }
  await ev(RESET_SCROLL);
  await shots(`circuits-thermistor-${tag}`);
  // A second voltmeter, across the 10k.
  await place('WIRE', 1, 1, 2, 1);
  await place('V', 1, 1, 1, 2);
  const cTwo = await ev(GEOM(CIRCUIT_SELS));
  cTwo.metersListed = await ev(`document.querySelectorAll('.circuit-meters li').length`);
  results[`circuits-thermistor-${tag}`] = { hintDismissed: cHintDismissed, before: cBefore, active: cActive, withSecondVoltmeter: cTwo, atFold: cAtFold, reach: cReach };
  }

  if (PAGES.includes('builder')) {
  // ---------- circuit builder: oscilloscope expanded ----------
  await open('/simulations/circuit-builder');
  await dismissHint();
  await clickText('.circuit-presets button', 'SERIES RLC');
  await sleep(400);
  const bCollapsed = await ev(GEOM({ canvas: '#circuit-canvas', scope: '.circuit-scope', generators: '.circuit-generators' }));
  await clickText('.circuit-scope button', 'OPEN SCOPE');
  await sleep(800);
  const B_SELS = { canvas: '#circuit-canvas', inventory: '.circuit-inventory', scopeScreen: '.scope-canvas', scopeClose: '.circuit-scope-header button', scopeControls: '.circuit-scope-controls', generators: '.circuit-generators' };
  const bExpanded = await ev(GEOM(B_SELS));
  const bAtFold = await ev(VISIBLE(B_SELS));
  const bReach = {
    toScopeControls: await reach('.circuit-scope-controls', B_SELS),
    toGenerators: await reach('.circuit-generators', B_SELS),
  };
  bExpanded.scopeDrawn = await ev(`(() => { const c = document.querySelector('.scope-canvas'); if (!c) return null; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lit = 0; for (let i = 1; i < d.length; i += 4) if (d[i] > 120) lit++; return { w: c.width, h: c.height, litPx: lit }; })()`);
  await ev(RESET_SCROLL);
  await shots(`builder-scope-${tag}`);
  await clickText('.circuit-scope-header button', 'CLOSE');
  await sleep(400);
  const bClosed = await ev(GEOM({ canvas: '#circuit-canvas', inventory: '.circuit-inventory', scope: '.circuit-scope' }));
  results[`builder-scope-${tag}`] = { collapsed: bCollapsed, expanded: bExpanded, atFold: bAtFold, reach: bReach, closedAgain: bClosed };
  }

  if (PAGES.includes('caliper')) {
  // ---------- vernier caliper, on its own page ----------
  // A fixed session seed, so the jaw zero (and so every reading) is the
  // same on every run and the baseline can carry it.
  await send('Page.navigate', { url: base + '/instruments/caliper' });
  await sleep(2500);
  await ev(`(() => { Object.keys(localStorage).filter(k => k.startsWith('praxis:')).forEach(k => localStorage.removeItem(k)); sessionStorage.setItem('praxis:session-seed', '${CALIPER_SEED}'); })()`);
  await send('Page.reload');
  await sleep(3500);
  const K_SELS = { header: 'header', panel: '.instrument.caliper', canvas: '.caliper-canvas', controls: '.instrument.caliper .instrument-controls' };
  const kFirst = await ev(GEOM(K_SELS));
  // The note opens on first use (there's no bench strip here to wait for).
  const kNote = await ev(popoverAt('.instrument-popover', true));
  await sleep(200);
  const kNoNote = await ev(GEOM(K_SELS));
  // Grab the slider just right of the moving jaw's face and drag it.
  const jawX = (cm) => ev(`(() => { const r = document.querySelector('.caliper-canvas').getBoundingClientRect(); const ppc = r.width / ${CALIPER_WIDTH_CM}; return { x: r.left + (${cm} - ${CALIPER_LEFT_CM}) * ppc, y: r.top + r.height * 0.55 }; })()`);
  const dragJaw = async (fromCm, toCm) => {
    await ev(`document.querySelector('.caliper-canvas').scrollIntoView({ block: 'center', behavior: 'instant' })`);
    await sleep(200);
    const a = await jawX(fromCm + 0.7);
    const b = await jawX(toCm + 0.7);
    await mouse('mouseMoved', a.x, a.y); await mouse('mousePressed', a.x, a.y);
    for (let i = 1; i <= 12; i++) { await mouse('mouseMoved', a.x + ((b.x - a.x) * i) / 12, a.y); await sleep(15); }
    await mouse('mouseReleased', b.x, b.y);
    await sleep(200);
  };
  await dragJaw(3, -1); // from 3 cm open to past zero: the jaws stop shut
  await clickText('.instrument.caliper .instrument-controls button', 'MAGNIFIER');
  await sleep(500);
  const kMag = await ev(popoverAt('.caliper-magnifier', false));
  const kWithMag = await ev(GEOM(K_SELS));
  await shots(`caliper-closed-${tag}`);
  await clip('.caliper-magnifier canvas', `caliper-closed-mag-${tag}`);
  // Look along the scales, then open the jaws to 10 cm with it still open.
  const m = await ev(`(() => { const r = document.querySelector('.caliper-magnifier canvas').getBoundingClientRect(); return { x: r.left + r.width * 0.7, y: r.top + r.height / 2 }; })()`);
  await mouse('mouseMoved', m.x, m.y); await mouse('mousePressed', m.x, m.y);
  for (let i = 1; i <= 8; i++) { await mouse('mouseMoved', m.x - 15 * i, m.y); await sleep(15); }
  await mouse('mouseReleased', m.x - 120, m.y);
  await sleep(200);
  await dragJaw(0, 10);
  const kMagOpen = await ev(popoverAt('.caliper-magnifier', false));
  await clip('.caliper-magnifier canvas', `caliper-open-mag-${tag}`);
  await clip('.instrument.caliper', `caliper-open-panel-${tag}`);
  await clickText('.caliper-magnifier button', 'CLOSE');
  await sleep(300);
  const kClosed = await ev(GEOM(K_SELS));
  results[`caliper-${tag}`] = { first: kFirst, noteCard: kNote, afterNote: kNoNote, magnifier: kMag, withMagnifier: kWithMag, magnifierAfterOpening: kMagOpen, magnifierClosed: kClosed };
  }

  if (PAGES.includes('goniometer')) {
  // ---------- microwave goniometer, on its own page ----------
  // The same fixed seed as the caliper's (the goniometer itself has no
  // session values). data-table is the table pointer's reading.
  await send('Page.navigate', { url: base + '/instruments/goniometer' });
  await sleep(2500);
  await ev(`(() => { Object.keys(localStorage).filter(k => k.startsWith('praxis:')).forEach(k => localStorage.removeItem(k)); sessionStorage.setItem('praxis:session-seed', '${CALIPER_SEED}'); })()`);
  await send('Page.reload');
  await sleep(3500);
  const G_SELS = { header: 'header', frame: '.goniometer-frame', canvas: '.goniometer-canvas', controls: '.goniometer-controls' };
  const gFirst = await ev(GEOM(G_SELS));
  const gNote = await ev(popoverAt('.instrument-popover', true, '.goniometer-frame'));
  await sleep(200);
  const gNoNote = await ev(GEOM(G_SELS));
  const tableAt = () => ev(`Number(document.querySelector('.goniometer-canvas').dataset.table)`);
  // A viewport point at radius r (in circle radii) and true angle deg, as
  // drawn: 0 points left, 90 up.
  const gonPoint = (r, deg) => ev(`(() => { const c = document.querySelector('.goniometer-canvas').getBoundingClientRect(); const E = ${JSON.stringify(GON_EXTENT)}; const R = Math.min(c.width * ${GON_FILL} / (E.right - E.left), c.height * ${GON_FILL} / (E.bottom - E.top)); const cx = c.left + c.width / 2 - (E.left + E.right) / 2 * R, cy = c.top + c.height / 2 - (E.top + E.bottom) / 2 * R; const a = ${deg} * Math.PI / 180; return { x: cx - Math.cos(a) * ${r} * R, y: cy - Math.sin(a) * ${r} * R }; })()`);
  // Drag round an arc about the centre, from one true angle to another.
  const dragArc = async (r, fromDeg, toDeg) => {
    await ev(`window.scrollTo({ top: 0, behavior: 'instant' })`);
    await sleep(200);
    const a = await gonPoint(r, fromDeg);
    await mouse('mouseMoved', a.x, a.y); await mouse('mousePressed', a.x, a.y);
    let p = a;
    for (let i = 1; i <= 16; i++) { p = await gonPoint(r, fromDeg + ((toDeg - fromDeg) * i) / 16); await mouse('mouseMoved', p.x, p.y); await sleep(15); }
    await mouse('mouseReleased', p.x, p.y);
    await sleep(200);
  };
  const gStart = await tableAt();
  await shots(`goniometer-start-${tag}`);
  // The table by its disc, 15 degrees back; then the detector arm by its
  // far end, 60 degrees on, which turns the table through half that.
  await dragArc(0.25, 135, 120);
  const gAfterTable = await tableAt();
  await clip('.goniometer-frame', `goniometer-table-${tag}`);
  const gArm = 2 * gAfterTable; // near enough to grab: the offset is at most a degree
  await dragArc(1.15, gArm, gArm + 60);
  const gAfterArm = await tableAt();
  await clip('.goniometer-frame', `goniometer-arm-${tag}`);
  await ev(`document.querySelector('.goniometer-canvas').focus()`);
  for (let i = 0; i < 3; i++) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 });
  }
  await sleep(200);
  const gAfterKeys = await tableAt();
  // Past either stop: the table holds at 90 and at 15.
  await dragArc(0.25, 100, 175);
  const gAtMax = await tableAt();
  await clip('.goniometer-frame', `goniometer-max-${tag}`);
  await dragArc(0.25, 100, 10);
  const gAtMin = await tableAt();
  await clip('.goniometer-frame', `goniometer-min-${tag}`);
  const gLast = await ev(GEOM(G_SELS));
  results[`goniometer-${tag}`] = { first: gFirst, noteCard: gNote, afterNote: gNoNote, last: gLast, table: { start: gStart, afterTableDrag: gAfterTable, afterArmDrag: gAfterArm, afterKeys: gAfterKeys, atMax: gAtMax, atMin: gAtMin } };
  }

  if (PAGES.includes('microwave')) {
  // ---------- microwave bench, Part A then Part B ----------
  // At the caliper's seed, so the dark current and the jaw zero are the
  // same every run; the meter's noise is not seeded,
  // so its readings are recorded but only their range is meant to hold.
  await send('Page.navigate', { url: base + '/simulations/microwave' });
  await sleep(2500);
  await ev(`(() => { Object.keys(localStorage).filter(k => k.startsWith('praxis:')).forEach(k => localStorage.removeItem(k)); sessionStorage.setItem('praxis:session-seed', '${CALIPER_SEED}'); })()`);
  await send('Page.reload');
  await sleep(3500);
  if (s.mobile) await clickText('.pendulum-tabs button', 'SIMULATION');
  await sleep(300);
  const M_SELS = { header: 'header', workspace: '.pendulum-workspace', pinned: '.bench-pinned', canvas: '.goniometer-canvas', controls: '.goniometer-controls', hint: '.bench-hint', menu: '.instrument-menu', meter: '.instrument.multimeter', meterRead: '.instrument.multimeter .instrument-read', caliper: '.instrument.caliper', rule: '.instrument.rule' };
  const mFirst = await ev(GEOM(M_SELS));
  const mHint = await dismissHint();
  await sleep(300);
  const notes = { goniometer: await dismissNote() };
  const place = async (label, noteKey) => {
    await clickText('.instrument-menu button', label);
    await sleep(400);
    if (noteKey) notes[noteKey] = await dismissNote();
    await sleep(200);
  };
  const meterAt = () => ev(`(() => { const e = document.querySelector('.instrument.multimeter .instrument-read'); return e ? Number(e.firstChild.textContent) : null; })()`);
  const key = async (k, n) => {
    await ev(`document.querySelector('.goniometer-canvas').focus({ preventScroll: true })`);
    const code = k === 'up' ? ['ArrowUp', 38] : ['ArrowDown', 40];
    for (let i = 0; i < n; i++) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: code[0], code: code[0], windowsVirtualKeyCode: code[1] });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: code[0], code: code[0], windowsVirtualKeyCode: code[1] });
    }
    await sleep(150);
  };
  const tableNow = () => ev(`Number(document.querySelector('.goniometer-canvas').dataset.table)`);
  const setTableTo = async (p) => { const now = await tableNow(); const n = Math.round((p - now) / 0.5); await key(n > 0 ? 'up' : 'down', Math.abs(n)); return tableNow(); };
  const pressRead = () => clickText('.instrument.multimeter button', 'READ');
  // Whether the caliper's canvas is still in view, clear of the pinned
  // apparatus, with its magnifier open: the jaws are dragged there.
  const panelClear = () => ev(`(() => { const c = document.querySelector('.caliper-canvas').getBoundingClientRect(); const pin = document.querySelector('.bench-pinned').getBoundingClientRect(); return c.top >= pin.bottom - 1 && c.bottom <= innerHeight + 1; })()`);
  // Scroll a panel up to just under the pinned apparatus, where a student
  // reading it would bring it, before a popover is opened from it.
  const underPinned = async (sel) => {
    await ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); const pin = document.querySelector('.bench-pinned').getBoundingClientRect(); const col = document.querySelector('.pendulum-col-right'); const by = e.top - pin.bottom - 12; if (col && getComputedStyle(col).overflowY === 'auto') col.scrollTop += by; else window.scrollBy({ top: by, behavior: 'instant' }); })()`);
    await sleep(250);
  };

  // Part A: nothing mounted, then the slab; a reading at each of a few
  // printed angles, three READs at one, and the beam block.
  await place('MULTIMETER', 'multimeter');
  const aEmpty = await meterAt();
  await place('SLAB');
  const scan = {};
  for (const p of [30, 36.5, 37, 45, 59, 60, 70]) { await setTableTo(p); scan[p] = await meterAt(); }
  await setTableTo(50);
  const threeReads = [];
  for (let i = 0; i < 3; i++) { await pressRead(); await sleep(100); threeReads.push(await meterAt()); }
  await place('BEAM BLOCK');
  const blocked = await meterAt();
  await place('BEAM BLOCK');
  await place('CALIPER', 'caliper');
  await clickText('.instrument.caliper .instrument-controls button', 'ON THE SLAB');
  await sleep(200);
  // The jaws dragged shut onto the slab, then the magnifier on the reading.
  const jawAt = (cm) => ev(`(() => { const r = document.querySelector('.caliper-canvas').getBoundingClientRect(); const ppc = r.width / ${CALIPER_WIDTH_CM}; return { x: r.left + (${cm} - ${CALIPER_LEFT_CM}) * ppc, y: r.top + r.height * 0.55 }; })()`);
  // Dragged with the panel just under the pinned goniometer: centred, it
  // would sit behind it.
  const dragJawM = async (fromCm, toCm) => {
    await underPinned('.instrument.caliper');
    const a = await jawAt(fromCm + 0.7);
    const b = await jawAt(toCm + 0.7);
    await mouse('mouseMoved', a.x, a.y); await mouse('mousePressed', a.x, a.y);
    for (let i = 1; i <= 12; i++) { await mouse('mouseMoved', a.x + ((b.x - a.x) * i) / 12, a.y); await sleep(15); }
    await mouse('mouseReleased', b.x, b.y);
    await sleep(200);
  };
  await dragJawM(11.03, 2);
  await underPinned('.instrument.caliper');
  await clickText('.instrument.caliper .instrument-controls button', 'MAGNIFIER');
  await sleep(500);
  const aMag = { ...(await ev(popoverAt('.caliper-magnifier', false))), panelClear: await panelClear() };
  await clip('.caliper-magnifier canvas', `microwave-slab-mag-${tag}`);
  await clickText('.caliper-magnifier button', 'CLOSE');
  await sleep(200);
  // The metre rule laid against the slab, and its magnifier on the far face.
  await place('METRE RULE', 'rule');
  await clickText('.instrument.rule .instrument-controls button', 'ON THE SLAB');
  await sleep(200);
  await underPinned('.instrument.rule');
  await clickText('.instrument.rule .instrument-controls button', 'MAGNIFIER');
  await sleep(500);
  const ruleClear = await ev(`(() => { const c = document.querySelector('.rule-canvas').getBoundingClientRect(); const pin = document.querySelector('.bench-pinned').getBoundingClientRect(); return c.top >= pin.bottom - 1 && c.bottom <= innerHeight + 1; })()`);
  const aRuleMag = { ...(await ev(popoverAt('.rule-magnifier', false, '.instrument.rule'))), panelClear: ruleClear };
  await clip('.rule-magnifier canvas', `microwave-rule-mag-${tag}`);
  await clickText('.rule-magnifier button', 'CLOSE');
  await sleep(200);
  const aGeom = await ev(GEOM(M_SELS));
  const aReach = await reach('.instrument.multimeter .instrument-read', { meterRead: '.instrument.multimeter .instrument-read' });
  await shots(`microwave-a-${tag}`);
  await clip('.goniometer-frame', `microwave-a-frame-${tag}`);

  // Part B: the arms in line; nothing mounted, then the prisms, the
  // reading at a few gaps set on the bare slider, and the caliper in the gap.
  await ev(RESET_SCROLL);
  await clickText('.pendulum-part-switch button', 'PART B');
  await sleep(400);
  if (s.mobile) await clickText('.pendulum-tabs button', 'SIMULATION');
  await place('MULTIMETER');
  const bEmpty = await meterAt();
  await place('PRISMS');
  const gapShown = await ev(`(() => { const g = document.querySelector('.gap-control'); return g ? { text: g.textContent.trim(), valuetext: g.querySelector('input').getAttribute('aria-valuetext') } : null; })()`);
  const setGap = (v) => ev(`(() => { const i = document.querySelector('.gap-control input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '${v}'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const gaps = {};
  for (const d of [0, 0.6, 1.0, 1.4, 2.0]) { await setGap(d); await sleep(150); gaps[d] = await meterAt(); }
  await place('CALIPER');
  await clickText('.instrument.caliper .instrument-controls button', 'IN THE GAP');
  await sleep(200);
  await dragJawM(0, 5); // opened past the 2.0 cm gap: the jaws stop on its faces
  await underPinned('.instrument.caliper');
  await clickText('.instrument.caliper .instrument-controls button', 'MAGNIFIER');
  await sleep(500);
  const bMag = { ...(await ev(popoverAt('.caliper-magnifier', false))), panelClear: await panelClear() };
  // The viewport as it stands, panel under the apparatus and magnifier open
  // (clip() would scroll the page to the top first).
  { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(outDir, `microwave-gap-view-${tag}.png`), Buffer.from(r.result.data, 'base64')); }
  await clip('.caliper-magnifier canvas', `microwave-gap-mag-${tag}`);
  await clickText('.caliper-magnifier button', 'CLOSE');
  await sleep(200);
  const bGeom = await ev(GEOM(M_SELS));
  await shots(`microwave-b-${tag}`);
  await clip('.goniometer-frame', `microwave-b-frame-${tag}`);

  // The answer boxes: Part A's order takes a whole number, no ±.
  await clickText('.pendulum-part-switch button', 'PART A');
  await sleep(300);
  if (s.mobile) await clickText('.pendulum-tabs button', 'PROBLEM');
  const answers = await ev(`[...document.querySelectorAll('.answer-box')].map((b) => b.querySelectorAll('input').length)`);
  const equipment = await ev(`document.querySelector('.pendulum-equipment')?.textContent ?? null`);
  if (s.mobile) await clickText('.pendulum-tabs button', 'DATA');
  const quick = await ev(`!!document.querySelector('.quick-strip, .quick-empty')`);
  results[`microwave-${tag}`] = { first: mFirst, hintDismissed: mHint, notes, partA: { empty: aEmpty, scan, threeReads, blocked, magnifier: aMag, ruleMagnifier: aRuleMag, geom: aGeom, reach: aReach }, partB: { empty: bEmpty, gapControl: gapShown, gaps, magnifier: bMag, geom: bGeom }, answers, equipment, quickEntry: quick };
  }

  if (PAGES.includes('disk')) {
  // ---------- glass disk, both parts' instruments and the zero check ----------
  // At the Part B example's seed (24002), so the rim's session zero is the
  // same on every run and the baseline can carry it; the spots, the screen's
  // reading and the stage's position are deterministic functions of the
  // order and the offset.
  await send('Page.navigate', { url: base + '/simulations/disk' });
  await sleep(2500);
  await ev(`(() => { Object.keys(localStorage).filter(k => k.startsWith('praxis:')).forEach(k => localStorage.removeItem(k)); sessionStorage.setItem('praxis:session-seed', '24002'); })()`);
  await send('Page.reload');
  await sleep(3500);
  if (s.mobile) await clickText('.pendulum-tabs button', 'SIMULATION');
  await sleep(300);
  const D_SELS = {
    header: 'header', workspace: '.pendulum-workspace', pinned: '.disk-frame',
    canvas: '.disk-canvas', controls: '.disk-controls', hint: '.bench-hint',
    menu: '.instrument-menu', screen: '.instrument.disk-screen',
    screenRead: '.instrument.disk-screen .instrument-read',
  };
  const HINT = `document.querySelector('.bench-hint') ? 'strip' : document.querySelector('.bench-hint-reopen') ? 'collapsed to ?' : 'none'`;
  const dFirst = await ev(GEOM(D_SELS));
  const diskHintBefore = await ev(HINT);
  const dHint = await dismissHint();
  await sleep(400);
  const dNote = await dismissNote(); // the disk's own note, waiting for the strip
  await sleep(200);
  const dNoNote = await ev(GEOM(D_SELS));
  const CLEAR = (sel) => `(() => {
    const e = ${sel}; if (!e) return null;
    const r = e.getBoundingClientRect();
    const head = document.querySelector('header').getBoundingClientRect().bottom;
    const pin = document.querySelector('.disk-frame').getBoundingClientRect();
    return { at: [Math.round(r.top), Math.round(r.bottom)], pinned: [Math.round(pin.top), Math.round(pin.bottom)], clear: r.top >= pin.bottom - 0.5 && r.top >= head - 0.5 && r.bottom <= innerHeight + 0.5 };
  })()`;
  // `|| 0` because Chrome reports -0 (the stage's zero after a drag) as an
  // unserializable value, which arrives as undefined rather than a number.
  const offsetNow = () => ev(`Number(document.querySelector('.disk-canvas').dataset.offset) || 0`);
  const readNow = () => ev(`(() => {
    const e = document.querySelector('.instrument.disk-screen .instrument-read');
    if (!e) return null;
    const head = e.firstChild && e.firstChild.textContent ? e.firstChild.textContent.trim() : '';
    return head === '—' ? '—' : e.textContent.trim();
  })()`);
  const readDisabled = () => ev(`[...document.querySelectorAll('.instrument.disk-screen button')].find((b) => b.textContent.trim() === 'READ')?.disabled`);
  const orderNow = () => ev(`Number(document.querySelector('.disk-canvas').dataset.order)`);
  const canvasDrawn = () => ev(`(() => {
    const c = document.querySelector('.disk-canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let lit = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 8) lit++;
    return { w: c.width, h: c.height, litPx: lit };
  })()`);
  // A world point on the disk canvas, through the same symmetric extent and
  // fill the bench fits: the laser body and the entry spot are fixed world
  // positions, so the gestures can land on them at any canvas size.
  const diskPoint = (wx, wy) => ev(`(() => {
    const c = document.querySelector('.disk-canvas');
    const r = c.getBoundingClientRect();
    const s = Math.min(r.width * ${DISK_FILL} / (2 * ${DISK_HALF_CM}), r.height * ${DISK_FILL} / (2 * ${DISK_HALF_CM}));
    return { x: r.left + r.width / 2 + ${wx} * s, y: r.top + r.height / 2 - ${wy} * s, s: +s.toFixed(3) };
  })()`);
  // The stage has no panel now: the audit sets it the way a student does,
  // by dragging the laser and then nudging it with the arrow keys (0.005 cm
  // a press). The drag is done in one-pixel steps so it also exercises the
  // gesture; the keys finish on the exact 0.005 cm grid.
  const keyStep = async (key, count) => {
    const code = key === 'ArrowUp' ? 38 : 40;
    for (let i = 0; i < count; i++) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
      await sleep(12);
    }
  };
  const setOffset = async (target) => {
    await ev(`document.querySelector('.disk-canvas').focus({ preventScroll: true })`);
    const from = await offsetNow();
    const grip = await diskPoint(-9.9, from);
    const dy = (target - from) * grip.s;
    if (Math.abs(dy) >= 7) {
      await mouse('mouseMoved', grip.x, grip.y);
      await mouse('mousePressed', grip.x, grip.y);
      const steps = Math.max(1, Math.ceil(Math.abs(dy)));
      for (let i = 1; i <= steps; i++) {
        await mouse('mouseMoved', grip.x, grip.y - (dy * i) / steps);
        await sleep(8);
      }
      await mouse('mouseReleased', grip.x, grip.y - dy);
      await sleep(150);
    }
    const now = await offsetNow();
    const n = Math.round((target - now) / 0.005);
    await keyStep(n > 0 ? 'ArrowUp' : 'ArrowDown', Math.abs(n));
    await sleep(120);
    return { from, to: await offsetNow() };
  };
  const lensState = () => ev(`(() => {
    const l = document.querySelector('.disk-lens');
    if (!l) return { present: false };
    const cs = getComputedStyle(l);
    const r = l.getBoundingClientRect();
    return {
      present: true, display: cs.display,
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      onScreen: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
    };
  })()`);
  const disk = { hintBefore: diskHintBefore, noteCard: dNote };

  // The remote screen: its note, a READ at the load position (45° on N = 3),
  // and the panel and menu under the pinned apparatus without a scroll.
  await clickText('.instrument-menu button', 'REMOTE SCREEN');
  await sleep(700);
  disk.screenNote = await dismissNote();
  await sleep(200);
  disk.screenOnly = {
    screen: await ev(CLEAR(`document.querySelector('.instrument.disk-screen')`)),
    menu: await ev(CLEAR(`document.querySelector('.instrument-menu')`)),
    hint: await ev(HINT),
  };
  await clickText('.instrument.disk-screen button', 'READ');
  await sleep(200);
  disk.read45 = await readNow();
  // A frame at the working angle, where the chords and the screen are apart
  // and the magnifier has a numeral to show; the end-of-run frame is at the
  // zero check's near-zero angle and is not representative of the drawing.
  await clip('.disk-frame', `disk-frame-45-${tag}`);

  // The screen is the only instrument panel, and the canvas keeps drawing
  // behind it. Every move of the stage must clear the reading (a stale one is
  // a wrong one) and change data-offset.
  disk.screenStill = {
    screen: await ev(CLEAR(`document.querySelector('.instrument.disk-screen')`)),
    drawn: await canvasDrawn(),
  };

  // Drag the laser up its stage while the panel is placed (the apparatus
  // stays pinned), then READ there; then N = 4 and N = 5 at the same stage,
  // so each reading is the selected encounter's deviation. The stage starts
  // at 0 and the grip is on the laser's body, so the drag measures the
  // gesture and doesn't run into the stop.
  await setOffset(0);
  await sleep(200);
  await ev(`document.querySelector('.disk-canvas').scrollIntoView({ block: 'center', behavior: 'instant' })`);
  await sleep(200);
  const grip = await diskPoint(-9.9, 0);
  const dragFrom = await offsetNow();
  await mouse('mouseMoved', grip.x, grip.y);
  await mouse('mousePressed', grip.x, grip.y);
  for (let i = 1; i <= 10; i++) { await mouse('mouseMoved', grip.x, grip.y - 3 * i); await sleep(15); }
  await mouse('mouseReleased', grip.x, grip.y - 30);
  await sleep(200);
  const dragTo = await offsetNow();
  disk.drag = { from: dragFrom, to: dragTo, moved: +(dragTo - dragFrom).toFixed(3), pxPerCm: grip.s, readCleared: (await readNow()) === '—' };
  // The 30 px drag lands wherever the canvas scale puts it, and at this size
  // that is within 0.0001 cm of a half-degree boundary on the screen. Settle
  // the stage with the keys near 3.000 cm, where all three orders are clear
  // of a boundary, so the recorded readings don't flip between runs.
  await setOffset(3.0);
  await sleep(200);
  await clickText('.instrument.disk-screen button', 'READ');
  await sleep(200);
  disk.readAfterDrag = await readNow();
  const orders = {};
  for (const n of [4, 5]) {
    await clickText('.disk-order button', String(n));
    await sleep(200);
    await clickText('.instrument.disk-screen button', 'READ');
    await sleep(200);
    orders[n] = { order: await orderNow(), read: await readNow() };
  }
  disk.orders = orders;

  // The zero check: the stage back to 0.000 with the drag and keys, then the
  // disk lifted out. The undeviated beam crosses the scale; the screen has no
  // beam to read.
  await setOffset(0);
  await sleep(250);
  const zeroOffset = await offsetNow();
  await clickText('.disk-controls .disk-mount', 'DISK: IN');
  await sleep(250);
  disk.removed = {
    offset: zeroOffset,
    disk: await ev(`document.querySelector('.disk-canvas').dataset.disk`),
    readDisabled: await readDisabled(),
    drawn: await canvasDrawn(),
  };
  await ev(RESET_SCROLL);
  await shots(`disk-removed-${tag}`);
  await clip('.disk-frame', `disk-removed-frame-${tag}`);
  await clickText('.disk-controls .disk-mount', 'DISK: REMOVED');
  await sleep(250);

  // Back to N = 3 and the disk in; arrow keys step the stage and the canvas
  // keeps its focus and its drawing.
  await clickText('.disk-order button', '3');
  await ev(`document.querySelector('.disk-canvas').focus({ preventScroll: true })`);
  const keyFrom = await offsetNow();
  for (let i = 0; i < 4; i++) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 });
  }
  await sleep(200);
  const keyTo = await offsetNow();
  disk.keys = { from: keyFrom, to: keyTo, step: +(keyTo - keyFrom).toFixed(3) };
  // Leave the run at the working angle with a reading on screen, so the
  // viewport and full-page captures show the bench in use rather than the
  // zero check's near-normal state.
  await setOffset(4.245);
  await sleep(200);
  await clickText('.instrument.disk-screen button', 'READ');
  await sleep(150);
  disk.finalRead = await readNow();

  // The reading lens: a press and hold on the entry rim (no drag) raises it;
  // it is on screen and wholly visible, and a small drag moves it. Capture
  // the viewport with it open, then release and check it is gone. The press
  // point is the entry spot at the working angle, through the canvas's
  // extent-and-fill transform.
  const entry = await diskPoint(-4.241, 4.245);
  await mouse('mouseMoved', entry.x, entry.y);
  await mouse('mousePressed', entry.x, entry.y);
  await sleep(520);
  const lensOpened = await lensState();
  await mouse('mouseMoved', entry.x + 12, entry.y + 12);
  await sleep(200);
  const lensMoved = await lensState();
  const lensShot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, `disk-lens-${tag}.png`), Buffer.from(lensShot.result.data, 'base64'));
  await mouse('mouseReleased', entry.x + 12, entry.y + 12);
  await sleep(200);
  const lensClosed = await lensState();
  disk.lens = { opened: lensOpened, moved: lensMoved, closed: lensClosed, at: [Math.round(entry.x), Math.round(entry.y)] };
  disk.atFold = await ev(VISIBLE({ canvas: '.disk-canvas', screen: '.instrument.disk-screen' }));
  disk.reach = {
    toScreenRead: await reach('.instrument.disk-screen .instrument-read', { canvas: '.disk-canvas', screenRead: '.instrument.disk-screen .instrument-read' }),
    toScreenWhole: await reach('.instrument.disk-screen', { canvas: '.disk-canvas', screen: '.instrument.disk-screen' }),
  };
  await ev(RESET_SCROLL);
  await shots(`disk-${tag}`);
  await clip('.disk-frame', `disk-frame-${tag}`);
  results[`disk-${tag}`] = { first: dFirst, hintDismissed: dHint, afterNote: dNoNote, ...disk };
  }

  if (PAGES.includes('prism')) {
  // ---------- dispersion bench ----------
  // At a fixed session seed, so the screen's printed zero and the tape's
  // length are the same on every run and the baseline can carry them; each
  // line's reading is then a deterministic function of the table's angle.
  await send('Page.navigate', { url: base + '/simulations/prism' });
  await sleep(2500);
  await ev(`(() => { Object.keys(localStorage).filter(k => k.startsWith('praxis:')).forEach(k => localStorage.removeItem(k)); sessionStorage.setItem('praxis:session-seed', '27001'); })()`);
  await send('Page.reload');
  await sleep(3500);
  if (s.mobile) await clickText('.pendulum-tabs button', 'SIMULATION');
  await sleep(300);
  const P_SELS = {
    header: 'header', workspace: '.pendulum-workspace', pinned: '.prism-frame',
    canvas: '.prism-canvas', controls: '.prism-controls', hint: '.bench-hint',
    menu: '.instrument-menu', tape: '.instrument.measuring-tape',
    tapeRead: '.instrument.measuring-tape .instrument-read',
  };
  const pHint = `document.querySelector('.bench-hint') ? 'strip' : document.querySelector('.bench-hint-reopen') ? 'collapsed to ?' : 'none'`;
  const pFirst = await ev(GEOM(P_SELS));
  const prismHintBefore = await ev(pHint);
  const pHintDismissed = await dismissHint();
  await sleep(400);
  const pNote = await dismissNote(); // the prism's own note, waiting for the strip
  await sleep(200);
  const pNoNote = await ev(GEOM(P_SELS));
  // Panel and menu wholly below the pinned apparatus, and the how-to
  // collapsed, exactly as the disk checks them.
  const P_CLEAR = (sel) => `(() => {
    const e = ${sel}; if (!e) return null;
    const r = e.getBoundingClientRect();
    const head = document.querySelector('header').getBoundingClientRect().bottom;
    const pin = document.querySelector('.prism-frame').getBoundingClientRect();
    return { at: [Math.round(r.top), Math.round(r.bottom)], pinned: [Math.round(pin.top), Math.round(pin.bottom)], clear: r.top >= pin.bottom - 0.5 && r.top >= head - 0.5 && r.bottom <= innerHeight + 0.5 };
  })()`;
  const pDataset = (key) => ev(`document.querySelector('.prism-canvas').dataset[${JSON.stringify(key)}]`);
  const pRotation = async () => Number(await pDataset('rotation'));
  const pLine = () => pDataset('line');
  const pPrism = () => pDataset('prism');
  const pTir = () => pDataset('tir');
  const pQ = async () => { const q = await pDataset('q'); return q === '' ? null : Number(q); };
  const pH0 = async () => Number(await pDataset('h0'));
  const pLength = async () => Number(await pDataset('length'));
  const pReadNow = () => ev(`(() => {
    const e = document.querySelector('.instrument.measuring-tape .instrument-read');
    if (!e) return null;
    const head = e.firstChild && e.firstChild.textContent ? e.firstChild.textContent.trim() : '';
    return head === '—' ? '—' : e.textContent.trim();
  })()`);
  const pDrawn = () => ev(`(() => {
    const c = document.querySelector('.prism-canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let lit = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 8) lit++;
    return { w: c.width, h: c.height, litPx: lit };
  })()`);
  // The brightest pixel in a small box round a world point, to sample what the
  // scene actually painted there (the tape's index and a graduation).
  const pSample = (wx, wy, r = 4) => ev(`(() => {
    const c = document.querySelector('.prism-canvas');
    const rect = c.getBoundingClientRect();
    const dpr = c.width / rect.width;
    const E = ${JSON.stringify(PRISM_EXTENT)};
    const s = Math.min(rect.width * ${PRISM_FILL} / (E.right - E.left), rect.height * ${PRISM_FILL} / (E.top - E.bottom));
    const mx = (E.left + E.right) / 2, my = (E.top + E.bottom) / 2;
    const x = Math.round((rect.width / 2 + (${wx} - mx) * s) * dpr);
    const y = Math.round((rect.height / 2 - (${wy} - my) * s) * dpr);
    const n = ${2 * r + 1};
    const d = c.getContext('2d').getImageData(Math.max(0, x - ${r}), Math.max(0, y - ${r}), n, n).data;
    let best = [0, 0, 0], lum = -1;
    for (let i = 0; i < d.length; i += 4) {
      const l = d[i] + d[i + 1] + d[i + 2];
      if (l > lum) { lum = l; best = [d[i], d[i + 1], d[i + 2]]; }
    }
    return { x: Math.round(x / dpr), y: Math.round(y / dpr), rgb: best };
  })()`);
  // A world point on the prism canvas, through the same fixed extent and fill
  // the bench fits, so the table and the screen's slit line are reachable at
  // any canvas size.
  const prismPoint = (wx, wy) => ev(`(() => {
    const c = document.querySelector('.prism-canvas');
    const r = c.getBoundingClientRect();
    const E = ${JSON.stringify(PRISM_EXTENT)};
    const s = Math.min(r.width * ${PRISM_FILL} / (E.right - E.left), r.height * ${PRISM_FILL} / (E.top - E.bottom));
    const mx = (E.left + E.right) / 2, my = (E.top + E.bottom) / 2;
    return { x: r.left + r.width / 2 + (${wx} - mx) * s, y: r.top + r.height / 2 - (${wy} - my) * s, s: +s.toFixed(3) };
  })()`);
  const prismKey = async (key, count, shift = false) => {
    const code = key === 'ArrowLeft' ? 37 : 39;
    for (let i = 0; i < count; i++) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code, modifiers: shift ? 8 : 0 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code, modifiers: shift ? 8 : 0 });
      await sleep(10);
    }
  };
  const pSetRotation = async (target) => {
    await ev(`document.querySelector('.prism-canvas').focus({ preventScroll: true })`);
    const from = await pRotation();
    const n = Math.round((target - from) / 0.25); // the arrow key's step
    await prismKey(n > 0 ? 'ArrowRight' : 'ArrowLeft', Math.abs(n));
    await sleep(150);
    return { from, to: await pRotation() };
  };
  const pLensState = () => ev(`(() => {
    const l = document.querySelector('.prism-lens');
    if (!l) return { present: false };
    const cs = getComputedStyle(l);
    const r = l.getBoundingClientRect();
    return {
      present: true, display: cs.display,
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      onScreen: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
    };
  })()`);
  const prism = { hintBefore: prismHintBefore, noteCard: pNote };

  // The tape: its note, a READ, and the panel and menu under the pinned
  // apparatus without a scroll. The reading is L to 0.1 cm.
  await clickText('.instrument-menu button', 'MEASURING TAPE');
  await sleep(700);
  prism.tapeNote = await dismissNote();
  await sleep(200);
  prism.tapeOnly = {
    tape: await ev(P_CLEAR(`document.querySelector('.instrument.measuring-tape')`)),
    menu: await ev(P_CLEAR(`document.querySelector('.instrument-menu')`)),
    hint: await ev(pHint),
  };
  await clickText('.instrument.measuring-tape button', 'READ');
  await sleep(200);
  const tapeL = await pLength();
  prism.tape = { read: await pReadNow(), h0: await pH0(), length: tapeL, drawn: await pDrawn() };
  // The tape panel also prints its scale on the bench: a bright index at the
  // screen plane, and graduations along the strip. The index is the reading.
  prism.tape.benchIndex = await pSample(tapeL, -140.4, 4);
  prism.tape.benchTick = await pSample(20, -139.6, 2);

  // The magnifier reads the printed tape too: hold on the 40 cm graduation and
  // photograph what it shows, then release.
  await ev(`document.querySelector('.prism-canvas').scrollIntoView({ block: 'center', behavior: 'instant' })`);
  await sleep(200);
  const tapeHold = await prismPoint(40, -140);
  await mouse('mouseMoved', tapeHold.x, tapeHold.y);
  await mouse('mousePressed', tapeHold.x, tapeHold.y);
  await sleep(520);
  const tapeLensOpen = await pLensState();
  const tapeLensShot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, `prism-tape-lens-${tag}.png`), Buffer.from(tapeLensShot.result.data, 'base64'));
  await mouse('mouseReleased', tapeHold.x, tapeHold.y);
  await sleep(200);
  prism.tape.lens = { opened: tapeLensOpen, closed: await pLensState(), at: [Math.round(tapeHold.x), Math.round(tapeHold.y)] };

  // Every line, at the load angle: the selector highlights one and its
  // screen reading is the selected line's, while all four images stay drawn.
  const lineReads = {};
  for (const nm of ['404.7', '435.8', '546.1', '579.1']) {
    await clickText('.prism-lines button', nm);
    await sleep(200);
    lineReads[nm] = { line: Number(await pLine()), q: await pQ(), tir: await pTir() };
  }
  prism.lines = lineReads;

  // The table turns with the keys, a quarter degree a press and 0.05 with Shift.
  await ev(`document.querySelector('.prism-canvas').focus({ preventScroll: true })`);
  const keyFrom = await pRotation();
  await prismKey('ArrowLeft', 2);
  await sleep(150);
  const keyTo = await pRotation();
  await prismKey('ArrowRight', 2);
  await sleep(150);
  const fineFrom = await pRotation();
  await prismKey('ArrowRight', 4, true);
  await sleep(150);
  const fineTo = await pRotation();
  prism.keys = { from: keyFrom, to: keyTo, step: +(keyTo - keyFrom).toFixed(2), fine: +(fineTo - fineFrom).toFixed(2) };

  // The table also turns by dragging: a 20 px pull on the left half, 0.12 deg
  // a pixel, and the canvas keeps its focus and its drawing.
  await ev(`document.querySelector('.prism-canvas').scrollIntoView({ block: 'center', behavior: 'instant' })`);
  await sleep(200);
  const grip = await prismPoint(0, 0);
  const dragFrom = await pRotation();
  await mouse('mouseMoved', grip.x, grip.y);
  await mouse('mousePressed', grip.x, grip.y);
  for (let i = 1; i <= 10; i++) { await mouse('mouseMoved', grip.x + 2 * i, grip.y); await sleep(15); }
  await mouse('mouseReleased', grip.x + 20, grip.y);
  await sleep(200);
  const dragTo = await pRotation();
  prism.drag = { from: dragFrom, to: dragTo, moved: +(dragTo - dragFrom).toFixed(2), pxPerCm: grip.s };

  // Turned far enough the ray is totally internally reflected: no line
  // reaches the screen, and the bench says so.
  let tirGuard = 0;
  while ((await pTir()) !== '1' && tirGuard++ < 90) await prismKey('ArrowRight', 2);
  await sleep(200);
  prism.tir = {
    rotation: await pRotation(),
    tir: await pTir(),
    q: await pQ(),
    badge: await ev(`(() => { const e = document.querySelector('.prism-tir'); return e ? e.textContent.trim() : null; })()`),
  };

  // Back to the turn-back of the yellow-green line (i_min = 54.09 deg, so
  // t = 30 - i_min is -24 deg to the nearest half degree), where the four
  // images stand furthest apart. Confirm the spot falls into and rises out
  // of the turning point.
  prism.turnback = await pSetRotation(-24.0);
  await clickText('.prism-lines button', '546.1');
  await sleep(200);
  await ev(`document.querySelector('.prism-canvas').focus({ preventScroll: true })`);
  const qAt = await pQ();
  const qLeft = async () => { await prismKey('ArrowLeft', 1); await sleep(120); return pQ(); };
  const qRight = async () => { await prismKey('ArrowRight', 1); await sleep(120); return pQ(); };
  const qMinus = await qLeft();
  const qBack = await qRight();
  const qPlus = await qRight();
  prism.turnback = { ...prism.turnback, q: qAt, minusStep: qMinus, back: qBack, plusStep: qPlus };
  await pSetRotation(-24.0);

  // The prism lifted out: the beam runs straight to the screen at the
  // undeviated position (the screen's printed zero), and no line reaches it.
  await clickText('.prism-controls .prism-mount', 'PRISM: IN');
  await sleep(250);
  prism.removed = {
    prism: await pPrism(),
    tir: await pTir(),
    q: await pQ(),
    drawn: await pDrawn(),
    label: await ev(`document.querySelector('.prism-controls .prism-mount').textContent.trim()`),
  };
  await ev(RESET_SCROLL);
  await shots(`prism-removed-${tag}`);
  await clip('.prism-frame', `prism-removed-frame-${tag}`);
  await clickText('.prism-controls .prism-mount', 'PRISM: REMOVED');
  await sleep(250);

  // The screen's press-and-hold lens: hold on the active slit line raises it,
  // a small drag moves it, release puts it away.
  await ev(`document.querySelector('.prism-canvas').scrollIntoView({ block: 'center', behavior: 'instant' })`);
  await sleep(200);
  const L = await pLength();
  const h0 = await pH0();
  const q = (await pQ()) ?? 0;
  const spot = await prismPoint(L, h0 - q);
  await mouse('mouseMoved', spot.x, spot.y);
  await mouse('mousePressed', spot.x, spot.y);
  await sleep(520);
  const lensOpened = await pLensState();
  // The magnifier must actually show the bright slit image, not a dark
  // rectangle: the spot is what sits under the crosshair when the lens opens.
  const lensProbe = await ev(`(() => {
    const c = document.querySelector('.prism-lens canvas');
    if (!c) return null;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const dpr = c.width / 256;
    const at = (x, y) => { const i = ((y * dpr) * c.width + x * dpr) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    let core = { lum: -1, x: 0, y: 0 };
    for (let y = 104; y <= 152; y++) for (let x = 104; x <= 152; x++) {
      const [r, g, b] = at(x, y); const lum = r + g + b;
      if (lum > core.lum) core = { lum, x, y };
    }
    const centre = at(128, 128);
    return { w: c.width / dpr, h: c.height / dpr, centre, core };
  })()`);
  const lensShot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, `prism-lens-${tag}.png`), Buffer.from(lensShot.result.data, 'base64'));
  await mouse('mouseMoved', spot.x + 3, spot.y + 3);
  await sleep(200);
  const lensMoved = await pLensState();
  await mouse('mouseReleased', spot.x + 3, spot.y + 3);
  await sleep(200);
  const lensClosed = await pLensState();
  prism.lens = { opened: lensOpened, probe: lensProbe, moved: lensMoved, closed: lensClosed, at: [Math.round(spot.x), Math.round(spot.y)], q };

  // The lens is not restricted to the rule: a hold on the prism raises it too,
  // and release puts it away.
  const tablePt = await prismPoint(0, 0);
  await mouse('mouseMoved', tablePt.x, tablePt.y);
  await mouse('mousePressed', tablePt.x, tablePt.y);
  await sleep(520);
  const lensOnTable = await pLensState();
  await mouse('mouseReleased', tablePt.x, tablePt.y);
  await sleep(200);
  prism.lensAnywhere = { opened: lensOnTable, closed: await pLensState(), at: [Math.round(tablePt.x), Math.round(tablePt.y)] };

  prism.atFold = await ev(VISIBLE({ canvas: '.prism-canvas', tapeRead: '.instrument.measuring-tape .instrument-read' }));
  prism.reach = {
    toTapeRead: await reach('.instrument.measuring-tape .instrument-read', { canvas: '.prism-canvas', tapeRead: '.instrument.measuring-tape .instrument-read' }),
    toTapeWhole: await reach('.instrument.measuring-tape', { canvas: '.prism-canvas', tape: '.instrument.measuring-tape' }),
  };
  await ev(RESET_SCROLL);
  await shots(`prism-${tag}`);
  await clip('.prism-frame', `prism-frame-${tag}`);
  results[`prism-${tag}`] = { first: pFirst, hintDismissed: pHintDismissed, afterNote: pNoNote, ...prism };
  }
}

writeFileSync(outJson, JSON.stringify({ results, errs }, null, 1));
console.log(JSON.stringify({ errs, keys: Object.keys(results) }));
ws.close(); proc.kill();
