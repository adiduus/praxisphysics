// Pure canvas drawing for Experiment 2's dispersion bench (docs/optics-plan.md):
// the mercury lamp and collimator at the left, the 60-degree prism on an
// unmarked rotating table at the centre, and the ruled screen at the right.
// Nothing here animates: the whole drawing is a function of the bench's state
// (the table's rotation, the selected line, whether the prism is in, the
// screen's session datum and the prism-to-screen distance) and is redrawn only
// when that changes.
//
// World space is centimetres with the origin at the prism's centre, +x to the
// right along the collimator's beam and +y up. The incident beam is the line
// y = 0. The table is rotated by `tableDeg`; over the bench's usable range the
// first face's inward normal is at 30 - tableDeg, so the incidence is
// `incidenceFromTable(tableDeg) = 30 - tableDeg`. That mapping is a property
// of a prism centred on its rotation axis with the beam through the axis, not a
// scale the student reads: no angle is drawn or displayed anywhere.
//
// The screen's printed zero is offset from the undeviated beam by a session
// `h0` (lib/prism/instruments.mjs). A spot whose true displacement is h above
// the beam is drawn at world y = -h, so the printed reading q = h0 + h runs
// down the page and the undeviated spot reads h0 (at y = 0). The screen's rule
// is drawn from q = 0 to 140 cm in millimetres; at bench scale a millimetre is
// sub-pixel, so the drawing adapts which ticks it draws (the lens, with
// view.detail, draws all of them).
//
// The rays themselves are traced through the polygon: the entry point, the
// internal path, the exit point and the total internal reflection are all
// geometry, not a formula pasted on top. The spot on the screen is placed from
// the model's h = L tan(delta) (lib/prism/model.mjs), which is exact at the
// minimum-deviation turn-back and differs from the traced exit point only by
// the finite prism's shift off it - less than a millimetre at the setting the
// student reads. Drawing the traced emergent ray to that spot keeps the beam
// and the rule in agreement.

import {
  APEX_DEG,
  LINES_NM,
  cauchyIndex,
  deviation,
  screenDisplacement,
} from './model.mjs';

export const PRISM_CIRCUM_R = 3.4; // cm, centre to a vertex
export const TABLE_R = 7.6; // cm, the rotating table's radius
export const SCREEN_WIDTH = 5.6; // cm, the drawn face of the screen
export const RULER_LENGTH = 140; // cm, the screen's printed rule
export const SCREEN_PAD_TOP = 2.2; // cm of screen above the printed zero
export const SCREEN_PAD_BOTTOM = 2.0; // cm below 140
export const PRISM_FILL = 0.96; // of the box the fixed extent is fitted into

// The fixed drawing extent (cm). The screen actually stands at the session's
// length (85-112 cm); the extent reaches past the longest so the apparatus
// does not change scale from session to session.
export const PRISM_EXTENT = { left: -31, right: 132, top: 9.5, bottom: -143 };

// The table's rotation. `start` is a working angle on load, just outside the
// four lines' minimum-deviation turn-backs (incidence 55.5 degrees), not an
// answer: turning the table one way sweeps each image through its turn-back,
// the other way moves them away. The stops keep the beam on the entry face:
// at -30 it meets the bottom-left vertex, so the limit is just inside it.
export const TABLE_START = -25.5;
export const TABLE_MIN = -29.5;
export const TABLE_MAX = 30;
export const TABLE_STEP = 0.25; // degrees, the arrow keys
export const TABLE_FINE = 0.05; // with Shift

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const EPS = 1e-6;

const LIGHT = '#4EC5FF';
const LIGHT_RGB = '78,197,255';
const CORE = '#E8F7FF';
const STEEL = '#DCE4EC';
const STEEL_DEEP = '#5E6B78';
const INK = 'rgb(6,10,15)';
const WARN = '#FF7A6B';
const WARN_RGB = '255,122,107';
const FONT = '"IBM Plex Mono", monospace';

// The four mercury lines get their own colours because separating them is the
// experiment; the rest of the bench stays in the site's light-on-dark palette.
const SPECTRAL = {
  404.7: { color: '#A47BFF', rgb: '164,123,255' },
  435.8: { color: '#5B86FF', rgb: '91,134,255' },
  546.1: { color: '#5BF0A0', rgb: '91,240,160' },
  579.1: { color: '#FFD166', rgb: '255,209,102' },
};

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const spectralFor = (lambdaNm) => SPECTRAL[lambdaNm] ?? { color: LIGHT, rgb: LIGHT_RGB };

// The table's rotation and the beam's incidence. Degrees, and only the scene
// and the bench use the number: nothing displays it.
export function incidenceFromTable(tableDeg) {
  return 30 - tableDeg;
}
export function tableFromIncidence(incidenceDeg) {
  return 30 - incidenceDeg;
}

// The prism's three vertices, centred on the table's axis, at a given table
// rotation. Nominal apex up; the table turns the whole triangle.
export function prismVertices(tableDeg, rc = PRISM_CIRCUM_R) {
  return [90, 210, 330].map((a) => {
    const t = (a + tableDeg) * RAD;
    return { x: rc * Math.cos(t), y: rc * Math.sin(t) };
  });
}

// ---------------------------------------------------------------------------
// Vectors, for the traced ray.
// ---------------------------------------------------------------------------
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a, s) => ({ x: a.x * s, y: a.y * s });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const norm = (a) => mul(a, 1 / Math.hypot(a.x, a.y));

// The first polygon edge a ray meets. Each edge's outward normal is the
// direction of its midpoint, which is outward for a convex polygon centred on
// the origin.
function firstHit(vertices, origin, dir) {
  let best = null;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const edge = sub(b, a);
    const den = cross(dir, edge);
    if (Math.abs(den) < 1e-12) continue;
    const t = cross(sub(a, origin), edge) / den;
    const u = cross(sub(a, origin), dir) / den;
    if (t <= EPS || u < -EPS || u > 1 + EPS) continue;
    if (!best || t < best.t) {
      best = {
        t,
        point: add(origin, mul(dir, t)),
        normal: norm(add(a, b)),
        edge: i,
      };
    }
  }
  return best;
}

// Trace one wavelength through the prism. Returns the entry point, the
// polyline's vertices inside the glass, the exit point and direction when the
// ray leaves, and whether any face totally reflected it. The incident ray is
// the bench's y = 0 line from the collimator; only the refractive index
// changes between lines.
export function tracePrism(vertices, n) {
  let origin = { x: -50, y: 0 };
  let dir = { x: 1, y: 0 };
  let inside = false;
  const points = [];
  let entry = null;
  let tir = false;
  for (let step = 0; step < 10; step++) {
    const hit = firstHit(vertices, origin, dir);
    if (!hit) return { entry, points, exit: null, exitDir: null, tir };
    if (!entry) entry = hit.point;
    points.push(hit.point);
    // A ray inside meets the boundary from the glass side, so Snell's normal
    // points back into the glass; from outside it is the outward normal.
    const normal = inside ? mul(hit.normal, -1) : hit.normal;
    const cosi = -dot(normal, dir);
    const eta = inside ? n : 1 / n;
    const k = 1 - eta * eta * (1 - cosi * cosi);
    if (k < 0) {
      // Total internal reflection: the ray stays in the glass, mirrored about
      // the face it met.
      tir = true;
      dir = add(dir, mul(normal, 2 * cosi));
      origin = add(hit.point, mul(dir, EPS));
      continue;
    }
    dir = add(mul(dir, eta), mul(normal, eta * cosi - Math.sqrt(k)));
    if (inside) return { entry, points, exit: hit.point, exitDir: dir, tir };
    inside = true;
    origin = add(hit.point, mul(dir, EPS));
  }
  return { entry, points, exit: null, exitDir: null, tir };
}

// One row per mercury line: its index, deviation at this setting, true
// displacement, and the reading the rule shows. `screen` is
// lib/prism/instruments.mjs's createScreen(), whose read() adds the session
// datum and quantizes to 0.1 cm. A null deviation is total internal
// reflection: no line reaches the screen.
export function prismLineStates({ tableDeg, length, screen = null }) {
  const incidence = incidenceFromTable(tableDeg);
  return LINES_NM.map((lambdaNm) => {
    const n = cauchyIndex(lambdaNm);
    const delta = deviation(incidence, n);
    const tir = delta == null;
    const h = tir ? null : screenDisplacement(delta, length);
    const q = tir ? null : screen ? screen.read(h) : h;
    return { lambdaNm, n, delta, h, q, tir };
  });
}

// The scene. state: { tableDeg, length, h0, screen, lineNm, prismRemoved,
// showTape }. view.detail is set by the lens, which draws the same scene at a
// larger scale with every millimetre tick and a finer rule.
export function drawPrismScene(ctx, view, state) {
  const { width, height, pxPerCm: s, detail = false } = view;
  ctx.clearRect(0, 0, width, height);

  const { tableDeg, length: L, h0, screen, lineNm, prismRemoved, showTape } = state;
  const lines = prismLineStates({ tableDeg, length: L, screen });
  const active = lines.find((l) => l.lambdaNm === lineNm) ?? lines[0];
  const zeroQ = screen ? screen.read(0) : 0;
  const vertices = prismVertices(tableDeg);

  drawBenchGrid(ctx, view);
  drawScreenFace(ctx, view, L, h0);
  drawTable(ctx, view, tableDeg);
  if (!prismRemoved) drawPrism(ctx, view, vertices);
  drawLamp(ctx, view);

  if (prismRemoved) {
    drawUndeviated(ctx, view, L, h0, zeroQ, detail);
  } else {
    drawDispersedBeams(ctx, view, L, h0, vertices, lines, active, detail);
    if (active.tir) drawTirBadge(ctx, view);
  }

  drawScreenRule(ctx, view, L, h0, detail);
  if (showTape) drawTape(ctx, view, L, detail);
  if (prismRemoved) {
    drawSpotBar(ctx, view, L, h0, zeroQ, { color: CORE, rgb: '232,247,255' }, true, true, detail);
  } else {
    for (const line of lines) {
      if (line.q == null) continue;
      const style = spectralFor(line.lambdaNm);
      drawSpotBar(ctx, view, L, h0, line.q, style, line.lambdaNm === active.lambdaNm, false, detail);
    }
  }
}

// ---------------------------------------------------------------------------
// The bench itself: a tapped optical breadboard, as the disk's.
// ---------------------------------------------------------------------------
function drawBenchGrid(ctx, view) {
  const { width, height, pxPerCm: s } = view;
  ctx.save();
  ctx.fillStyle = 'rgba(78,197,255,.055)';
  const step = 2 * s;
  const x0 = view.cx % step;
  const y0 = view.cy % step;
  for (let x = x0; x < width; x += step) {
    for (let y = y0; y < height; y += step) {
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  ctx.restore();
}

// The rotating table: a plain, ungraduated circular stage with a knurled edge
// and a handle, so it reads as the thing to turn without carrying a scale.
function drawTable(ctx, view, tableDeg) {
  const { pxPerCm: s } = view;
  const cx = view.cx;
  const cy = view.cy;
  const r = TABLE_R * s;
  ctx.save();
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.1, cx, cy, r);
  g.addColorStop(0, 'rgba(40,58,74,.72)');
  g.addColorStop(0.7, 'rgba(18,28,38,.94)');
  g.addColorStop(1, 'rgba(8,13,19,.98)');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 2 * Math.PI);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.38)`;
  ctx.lineWidth = Math.max(1, 0.035 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.9, 0, 2 * Math.PI);
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.14)`;
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // A handle on the rim, turning with the table; not a graduation.
  const a = (tableDeg + 145) * RAD;
  const hx = cx + Math.cos(a) * r * 0.96;
  const hy = cy - Math.sin(a) * r * 0.96;
  ctx.beginPath();
  ctx.arc(hx, hy, Math.max(2.2, 0.4 * s), 0, 2 * Math.PI);
  ctx.fillStyle = STEEL_DEEP;
  ctx.fill();
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.65)`;
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // The rotation axis: the mark the prism is centred on.
  const c = Math.max(2.5, 0.35 * s);
  ctx.strokeStyle = 'rgba(233,238,243,.34)';
  ctx.lineWidth = Math.max(0.8, 0.03 * s);
  ctx.beginPath();
  ctx.moveTo(cx - c, cy);
  ctx.lineTo(cx + c, cy);
  ctx.moveTo(cx, cy - c);
  ctx.lineTo(cx, cy + c);
  ctx.stroke();
  ctx.restore();
}

// The glass: a translucent equilateral triangle, brightest at its upper left,
// with a thin bright edge so its orientation reads at bench scale.
function drawPrism(ctx, view, vertices) {
  const { pxPerCm: s } = view;
  const X = (p) => view.cx + p.x * s;
  const Y = (p) => view.cy - p.y * s;
  ctx.save();
  const g = ctx.createLinearGradient(X(vertices[1]), Y(vertices[1]), X(vertices[0]), Y(vertices[0]));
  g.addColorStop(0, 'rgba(78,197,255,.08)');
  g.addColorStop(0.55, 'rgba(78,197,255,.18)');
  g.addColorStop(1, 'rgba(232,247,255,.32)');
  ctx.beginPath();
  vertices.forEach((p, i) => (i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))));
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,247,255,.72)';
  ctx.lineWidth = Math.max(1.1, 0.05 * s);
  ctx.stroke();
  // A specular edge on the incident face.
  const a = vertices[1];
  const b = vertices[0];
  ctx.beginPath();
  ctx.moveTo(X(a) + (X(b) - X(a)) * 0.18, Y(a) + (Y(b) - Y(a)) * 0.18);
  ctx.lineTo(X(a) + (X(b) - X(a)) * 0.82, Y(a) + (Y(b) - Y(a)) * 0.82);
  ctx.strokeStyle = 'rgba(244,252,255,.55)';
  ctx.lineWidth = Math.max(1.2, 0.045 * s);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

// The mercury lamp and its collimator: a warm source, a long tube, a slit at
// the aperture, and a parallel beam leaving along y = 0.
function drawLamp(ctx, view) {
  const { pxPerCm: s } = view;
  const X = (x) => view.cx + x * s;
  const Y = (y) => view.cy - y * s;
  ctx.save();

  // The lamp body.
  const body = { l: -29.5, r: -24.0, t: 3.2, b: -3.2 };
  ctx.beginPath();
  roundRect(ctx, X(body.l), Y(body.t), (body.r - body.l) * s, (body.t - body.b) * s, 0.5 * s);
  ctx.fillStyle = '#1A2430';
  ctx.fill();
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.32)`;
  ctx.lineWidth = 1;
  ctx.stroke();

  // The envelope, and the mercury glow inside it.
  const bx = X(-23.5);
  const by = Y(0);
  const br = 1.25 * s;
  const bulb = ctx.createRadialGradient(bx, by, 0, bx, by, br * 1.8);
  bulb.addColorStop(0, 'rgba(255,248,222,.95)');
  bulb.addColorStop(0.35, 'rgba(255,201,122,.72)');
  bulb.addColorStop(1, 'rgba(255,138,60,0)');
  ctx.beginPath();
  ctx.arc(bx, by, br * 1.8, 0, 2 * Math.PI);
  ctx.fillStyle = bulb;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx, by, br * 0.52, 0, 2 * Math.PI);
  ctx.fillStyle = '#FFE4B8';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,213,160,.7)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // The collimator tube and its slit plate.
  const tube = { l: -24.0, r: -13.8, t: 1.5, b: -1.5 };
  ctx.beginPath();
  roundRect(ctx, X(tube.l), Y(tube.t), (tube.r - tube.l) * s, (tube.t - tube.b) * s, 0.35 * s);
  ctx.fillStyle = '#16212C';
  ctx.fill();
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.42)`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(X(tube.r - 0.35), Y(tube.t + 0.25), 0.35 * s, (tube.t - tube.b - 0.5) * s);
  ctx.fillStyle = STEEL_DEEP;
  ctx.fill();
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.6)`;
  ctx.stroke();
  // The slit, a bright vertical line on the plate.
  ctx.beginPath();
  ctx.moveTo(X(tube.r), Y(0.5));
  ctx.lineTo(X(tube.r), Y(-0.5));
  ctx.strokeStyle = CORE;
  ctx.lineWidth = Math.max(1.2, 0.08 * s);
  ctx.stroke();

  // One line, anchored at the lamp's left edge so it cannot run off the
  // canvas on a phone; two stacked labels collide once the font hits its
  // 7 px floor.
  ctx.font = `600 ${clamp(0.26 * s, 7, 10)}px ${FONT}`;
  ctx.fillStyle = `rgba(${LIGHT_RGB},.82)`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MERCURY LAMP · COLLIMATOR', X(body.l), Y(4.6));
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The screen at the right. Its printed zero is h0 above the undeviated beam;
// q runs down the page from 0 at the top to 140 at the bottom.
// ---------------------------------------------------------------------------
function screenY(h0, q) {
  return h0 - q;
}

function drawScreenFace(ctx, view, L, h0) {
  const { pxPerCm: s } = view;
  const X = (x) => view.cx + x * s;
  const Y = (y) => view.cy - y * s;
  const top = h0 + SCREEN_PAD_TOP;
  const bottom = h0 - RULER_LENGTH - SCREEN_PAD_BOTTOM;
  const left = L - SCREEN_WIDTH / 2;
  ctx.save();
  const g = ctx.createLinearGradient(X(left), 0, X(left + SCREEN_WIDTH), 0);
  g.addColorStop(0, 'rgba(24,34,44,.98)');
  g.addColorStop(0.55, 'rgba(14,21,29,.98)');
  g.addColorStop(1, 'rgba(26,37,48,.98)');
  ctx.beginPath();
  roundRect(ctx, X(left), Y(top), SCREEN_WIDTH * s, (top - bottom) * s, 0.45 * s);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.38)`;
  ctx.lineWidth = Math.max(1, 0.035 * s);
  ctx.stroke();
  // A faint centre groove, where the beams land.
  ctx.beginPath();
  ctx.moveTo(X(L), Y(top - 0.25));
  ctx.lineTo(X(L), Y(bottom + 0.25));
  ctx.strokeStyle = 'rgba(232,247,255,.06)';
  ctx.lineWidth = Math.max(1, 0.05 * s);
  ctx.stroke();
  // A cap and its name.
  ctx.font = `600 ${clamp(0.34 * s, 8, 11)}px ${FONT}`;
  ctx.fillStyle = `rgba(${LIGHT_RGB},.85)`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SCREEN', X(L), Y(top + 1.15));
  ctx.restore();
}

function drawScreenRule(ctx, view, L, h0, detail) {
  const { pxPerCm: s } = view;
  const X = (x) => view.cx + x * s;
  const Y = (y) => view.cy - y * s;
  const left = L - SCREEN_WIDTH / 2;
  // Millimetre ticks merge below about half a pixel; step up until they don't.
  const tickCm = 0.1 * s >= 0.55 ? 0.1 : 0.5 * s >= 0.55 ? 0.5 : 1;
  const fontPx = detail ? clamp(0.28 * s, 10, 13) : clamp(0.24 * s, 8, 11);
  const labelEvery = detail ? 1 : 10;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${fontPx}px ${FONT}`;
  for (let q = 0; q <= RULER_LENGTH + 1e-9; q += tickCm) {
    const rq = Math.round(q * 10) / 10;
    const y = Y(screenY(h0, rq));
    const heavy = Math.abs(rq / 10 - Math.round(rq / 10)) < 1e-9;
    const middle = !heavy && Math.abs(rq / 0.5 - Math.round(rq / 0.5)) < 1e-9;
    const len = heavy ? 1.05 : middle ? 0.66 : 0.34;
    ctx.beginPath();
    ctx.moveTo(X(left + 0.12), y);
    ctx.lineTo(X(left + 0.12 + len), y);
    ctx.strokeStyle = heavy
      ? 'rgba(232,247,255,.82)'
      : middle
        ? 'rgba(232,247,255,.52)'
        : 'rgba(232,247,255,.28)';
    ctx.lineWidth = heavy ? Math.max(0.9, 0.045 * s) : Math.max(0.5, 0.022 * s);
    ctx.stroke();
    if (Math.abs(rq % labelEvery) > 1e-9) continue;
    const label = rq === 0 || rq === RULER_LENGTH ? rq.toFixed(1) : String(rq);
    ctx.fillStyle = 'rgba(232,247,255,.86)';
    // Inside the face, clear of the slit at the centre, so the magnifier's
    // 4 cm window still holds both the ticks and the numeral being read.
    ctx.fillText(label, X(L + 0.95), y);
  }
  // The unit, once, at the top of the rule.
  ctx.font = `600 ${fontPx}px ${FONT}`;
  ctx.fillStyle = `rgba(${LIGHT_RGB},.72)`;
  ctx.fillText('cm', X(L + 0.95), Y(screenY(h0, -1.55)));
  ctx.restore();
}

// The measuring tape, drawn when its panel is out: a printed strip under the
// bench from the table's centre axis (x = 0) to the screen's plane (x = L).
// Its graduations are the distance the panel's READ quantizes, so the student
// can see what is being measured; a millimetre is sub-pixel on the bench, so
// the bench steps to half-centimetres and the lens (view.detail) draws every
// millimetre. The screen-plane index at x = L is the reading position.
const TAPE_Y = -139.4; // cm, the tape's graduated edge
const TAPE_H = 2.6; // cm, the strip's depth below that edge

function drawTape(ctx, view, L, detail) {
  const { width, pxPerCm: s } = view;
  const X = (x) => view.cx + x * s;
  const Y = (y) => view.cy - y * s;
  const yTop = Y(TAPE_Y);
  const yBottom = Y(TAPE_Y - TAPE_H);
  const fontPx = detail ? clamp(0.28 * s, 10, 13) : clamp(0.24 * s, 8, 11);
  const tickCm = 0.1 * s >= 0.55 ? 0.1 : 0.5 * s >= 0.55 ? 0.5 : 1;
  const labelEvery = detail ? 1 : s >= 2.2 ? 10 : 20;
  ctx.save();

  // The strip, so the graduations read against the bench grid.
  ctx.beginPath();
  roundRect(ctx, X(0), yTop, L * s, TAPE_H * s, Math.min(3, 0.3 * s));
  ctx.fillStyle = 'rgba(10,17,24,.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,247,255,.26)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // The zero is on the table's axis: a faint plumb down from the table's edge
  // makes that plain, and the screen plane gets a bright end index.
  ctx.beginPath();
  ctx.setLineDash([4, 4]);
  ctx.moveTo(X(0), Y(-TABLE_R));
  ctx.lineTo(X(0), yTop);
  ctx.strokeStyle = 'rgba(232,247,255,.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = `600 ${fontPx}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(232,247,255,.88)';
  for (let d = 0; d <= L + 1e-9; d += tickCm) {
    const rd = Math.round(d * 10) / 10;
    const x = X(rd);
    if (x < -12 || x > width + 12) continue;
    const heavy = Math.abs(rd / 10 - Math.round(rd / 10)) < 1e-9;
    const middle = !heavy && Math.abs(rd - Math.round(rd)) < 1e-9;
    const len = heavy ? 1.45 : middle ? 0.95 : 0.5;
    ctx.beginPath();
    ctx.moveTo(x, yTop);
    ctx.lineTo(x, Y(TAPE_Y - len));
    ctx.strokeStyle = heavy
      ? 'rgba(232,247,255,.9)'
      : middle
        ? 'rgba(232,247,255,.55)'
        : 'rgba(232,247,255,.3)';
    ctx.lineWidth = heavy ? Math.max(1, 0.04 * s) : 1;
    ctx.stroke();
    if (Math.abs(rd % labelEvery) > 1e-9) continue;
    ctx.fillText(String(Math.round(rd)), x, yTop - 3);
  }

  // The unit at the zero end, then the screen-plane index at x = L.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(232,247,255,.6)';
  ctx.fillText('cm', X(0) - 5, yTop - 3);
  ctx.beginPath();
  ctx.moveTo(X(L), yTop - 3);
  ctx.lineTo(X(L), yBottom);
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.95)`;
  ctx.lineWidth = Math.max(1.2, 0.05 * s);
  ctx.stroke();
  ctx.restore();
}

// A spot as a slit image: a short vertical bar in the line's colour, with a
// thin index line across the rule at its centre. The active line is sharp and
// bright; the others are soft. With the prism removed the bar is the white
// undeviated reference at the printed h0. Under the magnifier (`detail`) the
// bar is drawn at the width a slit image really is, so it marks the rule
// without covering the millimetre ticks that are being read.
function drawSpotBar(ctx, view, L, h0, q, style, active, reference, detail) {
  const { pxPerCm: s } = view;
  const X = (x) => view.cx + x * s;
  const Y = (y) => view.cy - y * s;
  const y = Y(screenY(h0, q));
  const bright = active || reference;
  const wCm = detail ? (bright ? 0.16 : 0.11) : bright ? 0.62 : 0.5;
  const wPx = wCm * s;
  const hPx = detail ? (bright ? 0.62 : 0.42) * s : (reference ? 2.8 : 2.35) * s;
  const a = bright ? 1 : detail ? 0.6 : 0.38;
  const glowCm = wCm * (detail ? 1.7 : 1.9);
  const glowPx = hPx * (detail ? 1.8 : 1.24);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // The slit's glow.
  const g = ctx.createLinearGradient(X(L - glowCm), 0, X(L + glowCm), 0);
  g.addColorStop(0, `rgba(${style.rgb},0)`);
  g.addColorStop(0.5, `rgba(${style.rgb},${(0.55 * a).toFixed(3)})`);
  g.addColorStop(1, `rgba(${style.rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(X(L - glowCm), y - glowPx / 2, glowCm * 2 * s, glowPx);
  // The sharp image.
  ctx.fillStyle = style.color;
  ctx.globalAlpha = a;
  roundRect(ctx, X(L - wCm / 2), y - hPx / 2, wPx, hPx, Math.min(2, wPx * 0.4));
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = `rgba(255,255,255,${(0.9 * a).toFixed(3)})`;
  ctx.fillRect(X(L - wCm * 0.16), y - hPx * 0.36, wCm * 0.32 * s, hPx * 0.72);
  // The index across the rule, so the reading is unambiguous.
  ctx.beginPath();
  ctx.moveTo(X(L - SCREEN_WIDTH / 2 + 0.05), y);
  ctx.lineTo(X(L + SCREEN_WIDTH / 2 - 0.05), y);
  ctx.strokeStyle = `rgba(${style.rgb},${(0.95 * a).toFixed(3)})`;
  ctx.lineWidth = detail ? 1 : bright ? Math.max(1, 0.05 * s) : Math.max(0.7, 0.03 * s);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Beams.
// ---------------------------------------------------------------------------
function drawDispersedBeams(ctx, view, L, h0, vertices, lines, active, detail) {
  const { pxPerCm: s } = view;
  const X = (x) => view.cx + x * s;
  const Y = (y) => view.cy - y * s;
  const traced = lines.map((line) => ({ line, trace: tracePrism(vertices, line.n) }));
  const entry = traced[0]?.trace.entry;
  if (entry) {
    glowLine(
      ctx,
      { x: X(-13.8), y: Y(0) },
      { x: X(entry.x), y: Y(entry.y) },
      '232,247,255',
      0.95,
      detail ? Math.max(1, 0.04 * s) : Math.max(1.2, 0.08 * s)
    );
    spot(ctx, { x: X(entry.x), y: Y(entry.y) }, detail ? 1.3 : 1.8, 0.9, detail ? 2.1 : 2.7);
  }

  for (const { line, trace } of traced) {
    const style = spectralFor(line.lambdaNm);
    const isActive = line.lambdaNm === active.lambdaNm;
    const lit = line.tir && isActive ? 0.9 : isActive ? 1 : 0.34;
    const width = detail ? Math.max(0.9, 0.04 * s) : isActive ? Math.max(1.3, 0.085 * s) : Math.max(0.9, 0.05 * s);

    // The internal path: entry to every face it meets.
    for (let i = 0; i + 1 < trace.points.length; i++) {
      const a = trace.points[i];
      const b = trace.points[i + 1];
      glowLine(
        ctx,
        { x: X(a.x), y: Y(a.y) },
        { x: X(b.x), y: Y(b.y) },
        line.tir && isActive ? WARN_RGB : style.rgb,
        lit * (line.tir && isActive ? 0.9 : 0.85),
        width
      );
    }

    if (!line.tir && trace.exit) {
      const end = { x: X(L), y: Y(screenY(h0, line.q)) };
      glowLineFade(
        ctx,
        { x: X(trace.exit.x), y: Y(trace.exit.y) },
        end,
        style.rgb,
        lit,
        width,
        Math.min(1.2 * s, Math.hypot(end.x - X(trace.exit.x), end.y - Y(trace.exit.y)) * 0.35)
      );
      spot(
        ctx,
        { x: X(trace.exit.x), y: Y(trace.exit.y) },
        detail ? 1.2 : isActive ? 1.8 : 1.4,
        isActive ? 0.95 : 0.45,
        detail ? 2 : 2.6
      );
    } else if (line.tir && isActive) {
      // The face that turned the beam back: a small warning glow at the last
      // point before the reflection.
      const p = trace.points[1];
      if (p) spot(ctx, { x: X(p.x), y: Y(p.y) }, detail ? 1.5 : 2.2, 0.85, 3.1, WARN_RGB);
    }
  }
}

// With the prism off the table: the undeviated beam runs straight from the
// collimator to the screen, where it reads the session datum h0.
function drawUndeviated(ctx, view, L, h0, zeroQ, detail) {
  const { pxPerCm: s } = view;
  const X = (x) => view.cx + x * s;
  const Y = (y) => view.cy - y * s;
  glowLine(
    ctx,
    { x: X(-13.8), y: Y(0) },
    { x: X(L), y: Y(0) },
    '232,247,255',
    1,
    detail ? Math.max(1, 0.04 * s) : Math.max(1.3, 0.09 * s)
  );
  const y = Y(screenY(h0, zeroQ));
  ctx.save();
  const fontPx = clamp(0.24 * s, 7, 10);
  ctx.font = `600 ${fontPx}px ${FONT}`;
  ctx.fillStyle = 'rgba(232,247,255,.72)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  // Left of the screen and clear below the beam: a world-unit offset shrinks
  // with the canvas but the font hits a floor, so offset by the font itself.
  ctx.fillText('UNDEVIATED', X(L - SCREEN_WIDTH / 2 - 0.55), y + fontPx * 0.9 + 2);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Light primitives.
// ---------------------------------------------------------------------------
function glowLine(ctx, a, b, rgb, alpha, width) {
  if (!(alpha > 0)) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(${rgb},${(alpha * 0.16).toFixed(3)})`;
  ctx.lineWidth = width * 4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = `rgba(${rgb},${(alpha * 0.52).toFixed(3)})`;
  ctx.lineWidth = width * 1.8;
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${(alpha * 0.72).toFixed(3)})`;
  ctx.lineWidth = width * 0.7;
  ctx.stroke();
  ctx.restore();
}

function glowLineFade(ctx, a, b, rgb, alpha, width, fadePx) {
  if (!(alpha > 0)) return;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 1) return;
  const stop = clamp(1 - fadePx / len, 0, 1);
  const paint = (r, g, bl, a2) => {
    const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    grad.addColorStop(0, `rgba(${r},${g},${bl},${a2})`);
    grad.addColorStop(stop, `rgba(${r},${g},${bl},${a2})`);
    grad.addColorStop(1, `rgba(${r},${g},${bl},0)`);
    return grad;
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  // The gradient helper needs the three channels separately; the same three
  // passes as glowLine.
  const [r, g, bl] = rgb.split(',').map(Number);
  ctx.strokeStyle = paint(r, g, bl, alpha * 0.16);
  ctx.lineWidth = width * 4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = paint(r, g, bl, alpha * 0.52);
  ctx.lineWidth = width * 1.8;
  ctx.stroke();
  ctx.strokeStyle = paint(255, 255, 255, alpha * 0.72);
  ctx.lineWidth = width * 0.7;
  ctx.stroke();
  ctx.restore();
}

function spot(ctx, at, r, lit, halo = 2.6, rgb = LIGHT_RGB) {
  const a = clamp(lit, 0, 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, r * halo);
  g.addColorStop(0, `rgba(255,255,255,${(0.9 * a).toFixed(3)})`);
  g.addColorStop(0.32, `rgba(${rgb},${(0.55 * a).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.beginPath();
  ctx.arc(at.x, at.y, r * halo, 0, 2 * Math.PI);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(at.x, at.y, r, 0, 2 * Math.PI);
  ctx.fillStyle = `rgba(255,255,255,${(0.9 * a).toFixed(3)})`;
  ctx.fill();
  ctx.restore();
}

function drawTirBadge(ctx, view) {
  const { pxPerCm: s } = view;
  const X = (x) => view.cx + x * s;
  const Y = (y) => view.cy - y * s;
  const fontPx = clamp(0.27 * s, 7, 10);
  const w = 22 * s;
  const h = 3.1 * s;
  const cx = X(0);
  const cy = Y(-11.4);
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 0.5 * s);
  ctx.fillStyle = 'rgba(38,16,15,.9)';
  ctx.fill();
  ctx.strokeStyle = `rgba(${WARN_RGB},.75)`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `600 ${fontPx}px ${FONT}`;
  ctx.fillStyle = WARN;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TOTAL INTERNAL', cx, cy - fontPx * 0.58);
  ctx.fillText('REFLECTION', cx, cy + fontPx * 0.58);
  ctx.restore();
}

// A rounded rectangle path, independent of Canvas's roundRect support.
function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

// Re-exported so the bench and its audit can name the given apex angle without
// importing the model separately.
export { APEX_DEG, LINES_NM };
