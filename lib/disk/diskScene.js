// Pure canvas drawing for Experiment 1's glass disk (docs/optics-plan.md),
// seen from above: the glass disk and its graduated ring fixed at the centre
// of the bench, the laser on a vertical translation stage to their left, the
// spots each encounter with the rim makes, and the beam that leaves on the
// Nth encounter running straight out to the canvas edge. No animation and no
// beam that needs one: the whole drawing is a function of the bench's state
// and is redrawn only when that changes.
//
// World space is centimetres with the origin at the disk's centre, +x to the
// right along the beam and +y up. The disk does not move: the laser's stage
// carries it up and down at x < -R, and its aperture sits at y = offsetCm.
// The beam is therefore always horizontal, and the offset — the beam's height
// above the centre — is what sets the angle of incidence, sin(alpha) =
// offsetCm / R. Everything about the disk follows from lib/disk/model.mjs —
// the refraction, the rim positions, the deviation, the internal reflectance
// — and nothing here invents a number the model does not give.
//
// A rim reading r is drawn at world angle 180° - r about the disk's centre,
// so reading 0 is the leftmost point — where the undeviated beam crosses the
// scale — and the reading increases upward: 90 is the top and 180 the right.
// The entry point, at 180° - alpha, therefore reads alpha for a beam raised
// to +y, the same way lib/disk/model.mjs's impactPositions measures it. The
// ring's printed scale is drawn through the session zero: the tick that
// carries the reading i sits at true reading i - zeroDeg, so the printed 0 is
// zeroDeg off the leftmost point and every position reads zeroDeg high. That
// is how the offset becomes visible at all — the spots are drawn where they
// truly are, against a scale that is rotated (lib/disk/instruments.mjs).
//
// One drawing, two scales: DiskLens is the same scene at a larger pxPerCm
// (`view.detail`), so the rim ticks and the impact spots can be read to the
// half degree the instrument claims. Nothing about the lens is duplicated
// here; it calls this function with a different view, as the pendulum's lens
// does (docs/conventions.md).

import {
  DISK_R,
  deviation,
  impactPositions,
  internalReflectance,
  refraction,
} from './model.mjs';

export const DISK_K_MAX = 6; // seven impact points, k = 0..6
export const DISK_FILL = 0.96; // of the box the extent is fitted into
// The drawing's extent in world cm. Symmetric about the disk's centre, so the
// fixed ring lands at the canvas's centre whatever the canvas's aspect: the
// left side reaches the laser stage and the right side leaves room for the
// exit beam before it meets the canvas edge. The stage's travel sets top and
// bottom (±7 cm, plus the laser body and the ring's band).
export const DISK_EXTENT = { left: -12.1, right: 12.1, top: 12.1, bottom: -12.1 };

const RAD = Math.PI / 180;
const RING_IN = 1.04 * DISK_R; // the tick band's inner edge
const RING_OUT = 1.36 * DISK_R;
const BAND_MID = (RING_IN + RING_OUT) / 2;

// The laser's vertical stage, left of the ring, and the laser on it. The
// rail is fixed; the body and the carriage ride at the beam's height.
const RAIL_X = -11.35;
const RAIL_W = 0.42;
const RAIL_TOP = 7.0;
const RAIL_BOTTOM = -7.0;
const LASER_BODY_L = -11.0;
const LASER_BODY_R = -8.9;
const LASER_APERTURE_X = -8.52;
const LASER_APERTURE_R = 0.42; // half the barrel's height

const LIGHT = '#4EC5FF';
const LIGHT_RGB = '78,197,255';
const CORE = '#E8F7FF';
const STEEL = '#DCE4EC';
const STEEL_DEEP = '#5E6B78';
const INK = 'rgb(6,10,15)';
const FONT = '"IBM Plex Mono", monospace';

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

// A point on the ring at a rim reading, in world cm, about the fixed centre.
// Reading 0 is the left horizontal and the reading increases upward (90 at the
// top, 180 at the right), so the entry point of a beam raised to +y reads
// +alpha and the same scale runs the right way for a positive incidence.
function rimPoint(readingDeg, radius = DISK_R) {
  const a = (180 - readingDeg) * RAD;
  return { x: radius * Math.cos(a), y: radius * Math.sin(a) };
}

// Where the beam that leaves on the k-th encounter with the rim is going, in
// world radians. The IPhO convention's deviation has a constant 180° in it
// (lib/disk/model.mjs); with the rim numbered upward from the left, the
// direction is 180 - deviation. The k-th encounter is the impact with index
// k, so the beam leaving there has had k turns since the entry:
// deviation(alpha, k + 1).
function exitDirection(alphaDeg, k) {
  return (180 - deviation(alphaDeg, k + 1)) * RAD;
}

// The scene. state: { offsetCm, zeroDeg, order, diskRemoved }. view.detail is
// set by the lens, which draws the same scene at a larger scale and with
// finer spots and lines (the caliper's one-function-two-scales pattern).
export function drawDiskScene(ctx, view, state) {
  const { width, height, pxPerCm: s, detail = false } = view;
  ctx.clearRect(0, 0, width, height);

  const { offsetCm, zeroDeg, order, diskRemoved } = state;
  const X = (x) => view.cx + x * s;
  const Y = (y) => view.cy - y * s;

  drawTable(ctx, view);

  const alpha = Math.asin(clamp(offsetCm / DISK_R, -1, 1)) / RAD;
  const beta = refraction(alpha);
  const rho = internalReflectance(beta);
  const readings = impactPositions(alpha, order, DISK_K_MAX);

  drawLaserStage(ctx, view, offsetCm);
  if (!diskRemoved) drawGlass(ctx, view);
  drawRing(ctx, view, zeroDeg);
  drawCentreMark(ctx, view);

  if (diskRemoved) {
    drawUndeviated(ctx, offsetCm, X, Y, s, detail);
  } else {
    drawChords(ctx, readings, rho, X, Y, s, detail);
    drawIncidentBeam(ctx, alpha, offsetCm, X, Y, s, detail);
    drawExitBeam(ctx, view, alpha, order, readings, X, Y, s, detail);
    drawStubs(ctx, alpha, order, readings, rho, X, Y, s, detail);
  }

  drawLaser(ctx, view, offsetCm, diskRemoved);
}

// ---------------------------------------------------------------------------
// The bench itself: an optical breadboard's tapped holes, so the space the
// stage's travel leaves is the table, not a void.
// ---------------------------------------------------------------------------
function drawTable(ctx, view) {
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

// The vertical dovetail slide the laser rides, and the carriage that holds it
// at the beam's height. Both are left of the ring, so nothing cuts across the
// glass; the graduations are the slide's own, not a readout (the beam's height
// is the bench's state, never an angle on display).
function drawLaserStage(ctx, view, offsetCm) {
  const { pxPerCm: s } = view;
  const X = (x) => view.cx + x * s;
  const Y = (y) => view.cy - y * s;
  ctx.save();
  ctx.fillStyle = '#1A2430';
  ctx.strokeStyle = 'rgba(78,197,255,.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(X(RAIL_X - RAIL_W / 2), Y(RAIL_TOP), RAIL_W * s, (RAIL_TOP - RAIL_BOTTOM) * s);
  ctx.fill();
  ctx.stroke();

  // One-centimetre divisions along the rail's inner edge, longer every fifth.
  for (let y = Math.ceil(RAIL_BOTTOM); y <= RAIL_TOP; y++) {
    const long = y % 5 === 0;
    const len = long ? 0.28 : 0.15;
    ctx.beginPath();
    ctx.moveTo(X(RAIL_X + RAIL_W / 2), Y(y));
    ctx.lineTo(X(RAIL_X + RAIL_W / 2 - len), Y(y));
    ctx.strokeStyle = long ? 'rgba(78,197,255,.55)' : 'rgba(78,197,255,.28)';
    ctx.lineWidth = long ? 1 : 0.7;
    ctx.stroke();
  }

  // The carriage, from the rail to the laser body's left face.
  ctx.beginPath();
  ctx.rect(X(RAIL_X - RAIL_W / 2 - 0.18), Y(offsetCm + 1.1), (LASER_BODY_L - RAIL_X + RAIL_W / 2 + 0.18) * s, 2.2 * s);
  ctx.fillStyle = '#2B3947';
  ctx.fill();
  ctx.strokeStyle = 'rgba(78,197,255,.35)';
  ctx.stroke();

  // A micrometer thimble at the foot of the slide.
  ctx.beginPath();
  ctx.arc(X(RAIL_X), Y(RAIL_BOTTOM - 0.55), 0.5 * s, 0, 2 * Math.PI);
  ctx.fillStyle = STEEL_DEEP;
  ctx.fill();
  ctx.strokeStyle = 'rgba(78,197,255,.5)';
  ctx.stroke();
  ctx.restore();
}

// The glass: a smoked disc, brightest at its upper-left edge, its own rim
// drawn just inside the scale. Translucent enough that the table and the
// centre mark read through it.
function drawGlass(ctx, view) {
  const { pxPerCm: s } = view;
  const cx = view.cx;
  const cy = view.cy;
  const r = DISK_R * s;
  ctx.save();
  const g = ctx.createRadialGradient(cx - r * 0.45, cy - r * 0.5, r * 0.08, cx, cy, r);
  g.addColorStop(0, 'rgba(78,197,255,.18)');
  g.addColorStop(0.55, 'rgba(26,48,64,.62)');
  g.addColorStop(1, 'rgba(6,12,18,.86)');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 2 * Math.PI);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.55)`;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // A specular arc at the upper-left, so it reads as glass rather than a disc.
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.83, (208 * Math.PI) / 180, (252 * Math.PI) / 180);
  ctx.strokeStyle = 'rgba(233,238,243,.30)';
  ctx.lineWidth = Math.max(1.5, 0.05 * s);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

// The printed ring: a steel annulus, 1° divisions (longer every 5, longest
// and numbered every 10), each numeral at true angle i - zeroDeg so the
// printed 0 is the session's offset off the beam's axis. The lens draws the
// same ring at its own scale through the same call.
function drawRing(ctx, view, zeroDeg) {
  const { pxPerCm: s } = view;
  const cx = view.cx;
  const cy = view.cy;
  const rIn = RING_IN * s;
  const rOut = RING_OUT * s;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rOut, 0, 2 * Math.PI);
  ctx.arc(cx, cy, rIn, 0, 2 * Math.PI, true);
  ctx.fillStyle = STEEL;
  ctx.fill('evenodd');
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.72)`;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, rIn, 0, 2 * Math.PI);
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.35)`;
  ctx.lineWidth = 0.8;
  ctx.stroke();

  const bandCm = RING_OUT - RING_IN;
  const fontPx = clamp(0.52 * bandCm * s, 8, 11);
  const labelR = RING_OUT - 0.61;
  const spacing = (10 * RAD) * labelR * s;
  const labelEvery = spacing >= fontPx * 2.4 ? 10 : spacing >= fontPx * 1.25 ? 20 : 30;
  const tickBase = RING_IN + 0.04;
  const lens = { 10: 0.55, 5: 0.38, 1: 0.22 };
  const widths = { 10: Math.max(0.75, 0.055 * s), 5: Math.max(0.6, 0.04 * s), 1: Math.max(0.5, 0.03 * s) };

  for (let i = 0; i < 360; i++) {
    const a = (180 - i + zeroDeg) * RAD;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const heavy = i % 10 === 0;
    const middle = !heavy && i % 5 === 0;
    const len = heavy ? lens[10] : middle ? lens[5] : lens[1];
    ctx.beginPath();
    ctx.moveTo(cx + ca * tickBase * s, cy - sa * tickBase * s);
    ctx.lineTo(cx + ca * (tickBase + len) * s, cy - sa * (tickBase + len) * s);
    ctx.strokeStyle = heavy ? 'rgba(6,10,15,.92)' : middle ? 'rgba(6,10,15,.72)' : 'rgba(6,10,15,.52)';
    ctx.lineWidth = widths[heavy ? 10 : middle ? 5 : 1];
    ctx.stroke();
    if (i % labelEvery !== 0) continue;
    const lr = labelR * s;
    ctx.save();
    ctx.translate(cx + ca * lr, cy - sa * lr);
    // Each numeral's foot points at the centre, as the goniometer's do, so it
    // is upright at the top of the ring and radial wherever it is printed.
    ctx.rotate(Math.PI / 2 - a);
    ctx.font = `600 ${fontPx}px ${FONT}`;
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i), 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

// A faint cross at the ring's centre: the mark a stage carries, so the disk
// can be brought square to the beam (the beam passes over it) without the
// bench ever showing an angle.
function drawCentreMark(ctx, view) {
  const { pxPerCm: s } = view;
  const cx = view.cx;
  const cy = view.cy;
  const r = 0.45 * s;
  ctx.save();
  ctx.strokeStyle = 'rgba(233,238,243,.38)';
  ctx.lineWidth = Math.max(0.8, 0.03 * s);
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.stroke();
  ctx.restore();
}

// The internal chords and the impact points. Each chord is fainter than the
// one before it by the reflected fraction; the fifth root keeps all seven
// spots findable without a common floor (docs/optics-plan.md's Spot
// brightness, check 10 — indicative only, and nothing measures it). In the
// lens the spots and chords are drawn finer, so the ticks beside them stay
// visible.
function drawChords(ctx, readings, rho, X, Y, s, detail) {
  const lineW = detail ? Math.max(1.0, 0.045 * s) : Math.max(1.1, 0.09 * s);
  const dotR = detail ? Math.max(1.3, 0.045 * s) : Math.max(1.6, 0.13 * s);
  const halo = detail ? 2.1 : 2.7;
  for (let k = 0; k < DISK_K_MAX; k++) {
    const a = { x: X(rimPoint(readings[k]).x), y: Y(rimPoint(readings[k]).y) };
    const b = { x: X(rimPoint(readings[k + 1]).x), y: Y(rimPoint(readings[k + 1]).y) };
    const lit = 0.9 * Math.pow(rho, k / 5);
    glowLine(ctx, a, b, lit, lineW);
  }
  for (let k = 0; k <= DISK_K_MAX; k++) {
    const p = rimPoint(readings[k]);
    const lit = Math.pow(rho, k / 5);
    spot(ctx, { x: X(p.x), y: Y(p.y) }, dotR, lit, halo);
  }
}

// The laser, its body riding the carriage at the beam's height and its
// aperture one small gap clear of the ring.
function drawLaser(ctx, view, offsetCm, diskRemoved) {
  const { pxPerCm: s } = view;
  const X = (x) => view.cx + x * s;
  const Y = (y) => view.cy - y * s;
  ctx.save();
  const t = offsetCm + 1.05;
  const b = offsetCm - 1.05;
  ctx.beginPath();
  ctx.rect(X(LASER_BODY_L), Y(t), (LASER_BODY_R - LASER_BODY_L) * s, (t - b) * s);
  ctx.fillStyle = '#16212C';
  ctx.fill();
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.45)`;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  // The barrel and its aperture.
  ctx.beginPath();
  ctx.rect(X(LASER_BODY_R), Y(offsetCm + LASER_APERTURE_R), (LASER_APERTURE_X - LASER_BODY_R) * s, 2 * LASER_APERTURE_R * s);
  ctx.fillStyle = STEEL_DEEP;
  ctx.fill();
  ctx.strokeStyle = `rgba(${LIGHT_RGB},.6)`;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(X(LASER_APERTURE_X), Y(offsetCm), Math.max(1.6, 0.11 * s), 0, 2 * Math.PI);
  ctx.fillStyle = diskRemoved ? CORE : LIGHT;
  ctx.fill();
  // The nameplate, on the case.
  ctx.font = `600 ${clamp(0.28 * s, 7, 10)}px ${FONT}`;
  ctx.fillStyle = `rgba(${LIGHT_RGB},.9)`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LASER', X((LASER_BODY_L + LASER_BODY_R) / 2), Y(offsetCm));
  ctx.restore();
}

// The beam from the aperture to the entry point — the rim spot the scale is
// read at, which is also the spot at k = 0. Both sit at the same height, so
// this is the horizontal incident beam.
function drawIncidentBeam(ctx, alpha, offsetCm, X, Y, s, detail) {
  const entry = rimPoint(alpha);
  glowLine(
    ctx,
    { x: X(LASER_APERTURE_X), y: Y(offsetCm) },
    { x: X(entry.x), y: Y(entry.y) },
    1,
    detail ? Math.max(1.0, 0.045 * s) : Math.max(1.3, 0.09 * s)
  );
}

// The beam that leaves on the Nth encounter, straight on at that encounter's
// deviation angle until it reaches the edge of the canvas. It fades over its
// last centimetre or so: the bench has no screen drawn in it, so the beam has
// to end at the frame rather than look cut off by it.
function drawExitBeam(ctx, view, alpha, order, readings, X, Y, s, detail) {
  const exit = rimPoint(readings[order - 1]);
  const phi = exitDirection(alpha, order - 1);
  const a = { x: X(exit.x), y: Y(exit.y) };
  const dir = { x: Math.cos(phi), y: -Math.sin(phi) };
  let t = Infinity;
  if (dir.x > 1e-9) t = Math.min(t, (view.width - a.x) / dir.x);
  else if (dir.x < -1e-9) t = Math.min(t, -a.x / dir.x);
  if (dir.y > 1e-9) t = Math.min(t, (view.height - a.y) / dir.y);
  else if (dir.y < -1e-9) t = Math.min(t, -a.y / dir.y);
  if (!Number.isFinite(t) || t <= 0) return;
  const b = { x: a.x + dir.x * t, y: a.y + dir.y * t };
  const fadePx = Math.min(1.4 * s, t * 0.4);
  glowLineFade(
    ctx,
    a,
    b,
    1,
    detail ? Math.max(1.0, 0.045 * s) : Math.max(1.2, 0.085 * s),
    fadePx
  );
}

// The light that leaves at the encounters the bench is not following: a short
// faint stub along the direction that encounter's beam would take, so the row
// of spots reads as a row of beams and the selected N can be picked out.
function drawStubs(ctx, alpha, order, readings, rho, X, Y, s, detail) {
  const len = 0.9;
  for (let k = 1; k <= DISK_K_MAX; k++) {
    if (k === order - 1) continue;
    const p = rimPoint(readings[k]);
    const phi = exitDirection(alpha, k);
    const lit = 0.45 * Math.pow(rho, k / 5);
    glowLine(
      ctx,
      { x: X(p.x), y: Y(p.y) },
      { x: X(p.x + len * Math.cos(phi)), y: Y(p.y + len * Math.sin(phi)) },
      lit,
      detail ? Math.max(0.8, 0.035 * s) : Math.max(0.9, 0.05 * s)
    );
  }
}

// The undeviated beam, with the disk lifted out of its ring: it crosses the
// scale band on both sides and runs on past the far side, since with nothing
// in its way it is no longer caught at the rim. The near crossing is what the
// scale is read at.
function drawUndeviated(ctx, offsetCm, X, Y, s, detail) {
  // The beam is the line y = offsetCm; the band's crossings are at
  // x = ±sqrt(BAND_MID² - offset²).
  const half = Math.sqrt(Math.max(0, BAND_MID * BAND_MID - offsetCm * offsetCm));
  glowLine(
    ctx,
    { x: X(LASER_APERTURE_X), y: Y(offsetCm) },
    { x: X(DISK_EXTENT.right - 0.2), y: Y(offsetCm) },
    1,
    detail ? Math.max(1.0, 0.045 * s) : Math.max(1.3, 0.09 * s)
  );
  spot(
    ctx,
    { x: X(-half), y: Y(offsetCm) },
    detail ? Math.max(1.3, 0.05 * s) : Math.max(1.7, 0.14 * s),
    1,
    detail ? 2.1 : 2.7
  );
  spot(
    ctx,
    { x: X(half), y: Y(offsetCm) },
    detail ? Math.max(1.1, 0.04 * s) : Math.max(1.4, 0.11 * s),
    0.55,
    detail ? 1.9 : 2.5
  );
}

// A line of light: a wide soft pass, then a brighter core, added to what is
// under it so crossings read as light rather than paint.
function glowLine(ctx, a, b, alpha, width) {
  if (!(alpha > 0)) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(${LIGHT_RGB},${(alpha * 0.18).toFixed(3)})`;
  ctx.lineWidth = width * 4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = `rgba(${LIGHT_RGB},${(alpha * 0.55).toFixed(3)})`;
  ctx.lineWidth = width * 1.8;
  ctx.stroke();
  ctx.strokeStyle = `rgba(232,247,255,${(alpha * 0.9).toFixed(3)})`;
  ctx.lineWidth = width * 0.7;
  ctx.stroke();
  ctx.restore();
}

// The same three-pass line, but its last `fadePx` pixels fade to nothing, so
// a beam that runs to the frame ends there instead of stopping at a hard edge.
function glowLineFade(ctx, a, b, alpha, width, fadePx) {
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
  ctx.strokeStyle = paint(78, 197, 255, alpha * 0.18);
  ctx.lineWidth = width * 4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = paint(78, 197, 255, alpha * 0.55);
  ctx.lineWidth = width * 1.8;
  ctx.stroke();
  ctx.strokeStyle = paint(232, 247, 255, alpha * 0.9);
  ctx.lineWidth = width * 0.7;
  ctx.stroke();
  ctx.restore();
}

// A spot of light, its whole glow scaled by `lit`; no common floor, so the
// order that falls faster stays visibly fainter (docs/optics-plan.md).
function spot(ctx, at, r, lit, halo = 2.7) {
  const a = clamp(lit, 0, 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, r * halo);
  g.addColorStop(0, `rgba(232,247,255,${(0.9 * a).toFixed(3)})`);
  g.addColorStop(0.32, `rgba(${LIGHT_RGB},${(0.55 * a).toFixed(3)})`);
  g.addColorStop(1, `rgba(${LIGHT_RGB},0)`);
  ctx.beginPath();
  ctx.arc(at.x, at.y, r * halo, 0, 2 * Math.PI);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(at.x, at.y, r, 0, 2 * Math.PI);
  ctx.fillStyle = `rgba(244,252,255,${(0.9 * a).toFixed(3)})`;
  ctx.fill();
  ctx.restore();
}
