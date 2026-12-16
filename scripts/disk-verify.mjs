// Checks the disk model (Experiment 1, docs/optics-plan.md) against the
// conditions the task will rely on, then runs simulated Part A and Part B
// measurements through the modelled instruments (the rim scale's session
// zero and half-degree reading, the screen's ±0.25 deg) and reports what
// comes back. Touches no app code. Run with:
//   node scripts/disk-verify.mjs
//
// The simulated student follows the procedure the task will ask for, not a
// more careful one (docs/conventions.md):
//   Part A  set the incidence at rim readings between 15 and 75 deg, the
//           range the task bounds; the task leaves the step and the number of
//           readings to the student, so check 5 and check 8 use 5 deg (13
//           readings) as the reference and check 9 reports a spread of
//           plausible choices. Read alpha off the rim and the N = 3 spot's
//           deviation off the screen; take beta from the deviation relation;
//           fit sin(alpha) against sin(beta). No zero check is asked for:
//           Part A carries the zero, and the intercept is a consequence, not
//           how it is found.
//   Part B  find roughly where spot N turns back (a 5 deg sweep, lowest
//           screen reading); scan the deviation closely around it in rim
//           divisions - the task leaves the window width to the student, so
//           check 4 reports 10, 15 and 20 deg and the zero checks use 10 as
//           the worked example's choice; fit a parabola, take its vertex; set
//           the disk there to the rim's half degree; read the seven impact
//           points k = 0..6; fit position against k for gamma; n from
//           indexFromBeta. Do that at N = 4 and N = 5 and average (B4).
//   Zero check  not asked for. A student who has been sent back to the rim by
//           the Part A / Part B disagreement (check 7) may read the rim where
//           the undeviated beam crosses it and subtract it from every alpha;
//           check 8 models that student and what the check leaves behind.
// Setting the disk to a rim mark is good to half a reading (the spot sits
// somewhere within the mark the student reads), which is the only
// per-reading randomness: both instruments are otherwise exact quantizers.
import {
  DISK_N,
  refraction,
  deviation,
  alphaAtMinimum,
  indexFromBeta,
  impactPositions,
  internalReflectance,
} from '../lib/disk/model.mjs';
import {
  createRimScale,
  createScreen,
  RIM_RESOLUTION,
  RIM_ZERO_MIN,
  RIM_ZERO_MAX,
  SCREEN_RESOLUTION,
} from '../lib/disk/instruments.mjs';

const RAD = Math.PI / 180;
const ORDERS = [3, 4, 5];
const K_MAX = 6; // seven impact points, k = 0..6
const PART_A_READINGS = Array.from({ length: 13 }, (_, i) => 15 + 5 * i); // rim readings 15..75, deg
const PART_A_N = 3;
// Plausible student choices once the task bounds the range but fixes neither
// the step nor the count. All are half-degree marks the rim can be read to.
const PART_A_STEPS = [12, 10, 7.5, 6, 5, 4, 3, 2.5];
function readingsAtStep(step) {
  const out = [];
  for (let r = 15; r <= 75 + 1e-9; r += step) out.push(Number(r.toFixed(1)));
  return out;
}
const PART_A_CHOICES = PART_A_STEPS.map((step) => ({ step, readings: readingsAtStep(step) }));
const COARSE_STEP = 5; // deg, Part B's rough search for the turning point
const FINE_STEP = 1; // deg, one rim division
const SESSIONS = 2000;

// Seeded noise, so a run is reproducible.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ordinary least squares, y = intercept + slope*x, with standard errors
// from the residual scatter.
function linfit(xs, ys) {
  const n = xs.length;
  const mx = xs.reduce((a, x) => a + x, 0) / n;
  const my = ys.reduce((a, y) => a + y, 0) / n;
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const sxy = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0);
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const ss = xs.reduce((a, x, i) => a + (ys[i] - intercept - slope * x) ** 2, 0);
  const s2 = ss / (n - 2);
  const slopeSE = Math.sqrt(s2 / sxx);
  const interceptSE = Math.sqrt(s2 * (1 / n + (mx * mx) / sxx));
  return { slope, intercept, slopeSE, interceptSE };
}

// Least-squares parabola y = a + b*x + c*x^2, x centred first so the normal
// equations stay well conditioned. Returns the coefficients and the centre.
function parabolaFit(xs, ys) {
  const x0 = xs.reduce((a, x) => a + x, 0) / xs.length;
  const S = [0, 0, 0, 0, 0];
  const T = [0, 0, 0];
  xs.forEach((xRaw, i) => {
    const x = xRaw - x0;
    let p = 1;
    for (let j = 0; j <= 4; j++) {
      S[j] += p;
      if (j <= 2) T[j] += p * ys[i];
      p *= x;
    }
  });
  const M = [
    [S[0], S[1], S[2], T[0]],
    [S[1], S[2], S[3], T[1]],
    [S[2], S[3], S[4], T[2]],
  ];
  for (let c = 0; c < 3; c++) {
    for (let r = c + 1; r < 3; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k];
    }
  }
  const coef = [0, 0, 0];
  for (let r = 2; r >= 0; r--) {
    let v = M[r][3];
    for (let k = r + 1; k < 3; k++) v -= M[r][k] * coef[k];
    coef[r] = v / M[r][r];
  }
  return { a: coef[0], b: coef[1], c: coef[2], x0 };
}

// The parabola's vertex, x = x0 - b/(2c).
function parabolaVertex(xs, ys) {
  const { b, c, x0 } = parabolaFit(xs, ys);
  return x0 - b / (2 * c);
}

// Golden-section minimum of f on [a, b].
function goldenMin(f, a, b, tol = 1e-10) {
  const g = (Math.sqrt(5) - 1) / 2;
  let c = b - g * (b - a);
  let d = a + g * (b - a);
  while (b - a > tol) {
    if (f(c) < f(d)) b = d;
    else a = c;
    c = b - g * (b - a);
    d = a + g * (b - a);
  }
  return (a + b) / 2;
}

const mean = (xs) => xs.reduce((a, x) => a + x, 0) / xs.length;
const sd = (xs) => {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
};
const fmt = (x, d = 4) => x.toFixed(d);
const signed = (x, d = 4) => (x >= 0 ? '+' : '') + x.toFixed(d);

// Circular distance between two rim positions.
const arc = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
};

// Rim readings taken in order around the disk, made monotonic: each spot
// lies further round than the last, as the student sees them follow on.
function unwrap(readings) {
  const out = [readings[0]];
  for (let i = 1; i < readings.length; i++) {
    let r = readings[i];
    while (r <= out[i - 1]) r += 360;
    out.push(r);
  }
  return out;
}

// The session zeros a run can draw, sign random, magnitude uniform.
function drawZero(random) {
  const sign = random() < 0.5 ? -1 : 1;
  return sign * (RIM_ZERO_MIN + random() * (RIM_ZERO_MAX - RIM_ZERO_MIN));
}

let failures = 0;
function check(ok, label) {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
}

// ---------------------------------------------------------------------------
// 1. alphaAtMinimum is the minimum of deviation()
// ---------------------------------------------------------------------------
console.log(`=== Check 1: alphaAtMinimum against a numeric minimisation of deviation(), n = ${DISK_N} ===`);
console.log(' N   closed form   numeric       diff        delta_min   beta');
const minima = {};
for (const N of ORDERS) {
  const closed = alphaAtMinimum(N);
  const numeric = goldenMin((a) => deviation(a, N), 0.01, 89.99);
  minima[N] = closed;
  console.log(
    ` ${N}   ${fmt(closed, 6)}     ${fmt(numeric, 6)}     ${signed(closed - numeric, 7)}   ${fmt(deviation(closed, N), 3)}     ${fmt(refraction(closed), 4)}`
  );
  check(Math.abs(closed - numeric) < 1e-5, `N = ${N}: closed form and numeric minimum agree within 1e-5 deg`);
}
check(alphaAtMinimum(2) === null, 'N = 2: no minimum, since N - 1 < n');

// ---------------------------------------------------------------------------
// 2. indexFromBeta returns DISK_N at each minimum
// ---------------------------------------------------------------------------
console.log('\n=== Check 2: indexFromBeta(beta at the minimum, N) ===');
for (const N of ORDERS) {
  const n = indexFromBeta(refraction(minima[N]), N);
  console.log(` N = ${N}   n = ${n.toFixed(12)}   diff ${(n - DISK_N).toExponential(2)}`);
  check(Math.abs(n - DISK_N) < 1e-12, `N = ${N}: returns DISK_N to 1e-12`);
}

// ---------------------------------------------------------------------------
// 3. The seven impact points stay apart
// ---------------------------------------------------------------------------
console.log(`\n=== Check 3: impact points k = 0..${K_MAX} at the minimum, closest pair ===`);
for (const N of ORDERS) {
  const pos = impactPositions(minima[N], N, K_MAX);
  let closest = { d: Infinity };
  for (let i = 0; i < pos.length; i++)
    for (let j = i + 1; j < pos.length; j++) {
      const d = arc(pos[i], pos[j]);
      if (d < closest.d) closest = { d, i, j };
    }
  const gamma = 180 - 2 * refraction(minima[N]);
  console.log(
    ` N = ${N}   gamma ${fmt(gamma, 3)}   positions ${pos.map((p) => fmt(p, 1)).join(', ')}`
  );
  console.log(`         closest pair k = ${closest.i} and ${closest.j}, ${fmt(closest.d, 2)} deg apart`);
  check(closest.d >= 20.6 && closest.d <= 34, `N = ${N}: closest pair ${fmt(closest.d, 2)} deg, within the expected 20.6-34`);
}

// ---------------------------------------------------------------------------
// Part B's procedure, shared by the simulation and the zero check.
// ---------------------------------------------------------------------------
// The student sets the disk by watching the entry spot against the rim:
// setting it to mark r puts the true incidence at r - zero, to within
// half a reading. `jitter` is that half reading; 0 for the exact check.
function runPartB({ N, window, rim, screen, random, jitter = RIM_RESOLUTION / 2 }) {
  const place = (r) => r - rim.zeroDeg + (2 * random() - 1) * jitter;
  const valid = (a) => a > 0 && a < 90; // past grazing the beam misses the disk

  // Roughly where the spot turns: the lowest screen reading in a coarse
  // sweep, ties shared out to their middle mark.
  const coarse = [];
  for (let r = COARSE_STEP; r < 90; r += COARSE_STEP) {
    const a = place(r);
    if (valid(a)) coarse.push({ r, d: screen.read(deviation(a, N)) });
  }
  const low = Math.min(...coarse.map((p) => p.d));
  const centre = Math.round(mean(coarse.filter((p) => p.d === low).map((p) => p.r)));

  // The fine scan, in whole divisions either side; any marks past grazing
  // are simply unreachable.
  const xs = [];
  const ys = [];
  for (let r = centre - window; r <= centre + window; r += FINE_STEP) {
    const a = place(r);
    if (!valid(a)) continue;
    xs.push(rim.read(a));
    ys.push(screen.read(deviation(a, N)));
  }
  const vertex = parabolaVertex(xs, ys);

  // Set the disk at the vertex, to the rim's half degree, and read the
  // impact points in order round the rim.
  const alphaSet = place(Math.round(vertex / RIM_RESOLUTION) * RIM_RESOLUTION);
  const positions = unwrap(impactPositions(alphaSet, N, K_MAX).map((p) => rim.read(p)));
  const ks = positions.map((_, k) => k);
  const gammaFit = linfit(ks, positions);
  const gamma = gammaFit.slope;
  const beta = (180 - gamma) / 2;
  return {
    n: indexFromBeta(beta, N),
    vertex,
    alphaSet,
    points: xs.length,
    coarse,
    centre,
    fine: { xs, ys },
    fit: parabolaFit(xs, ys),
    positions,
    gamma,
    gammaSE: gammaFit.slopeSE,
    beta,
    betaSE: gammaFit.slopeSE / 2,
  };
}

// n's standard error from beta's, at the minimum: n = (sin^2 b + cos^2 b/m^2)^-1/2,
// so |dn/db| = n^3 sin b cos b (1 - 1/m^2), with b in radians.
function indexSE(betaDeg, betaSE, N) {
  const b = betaDeg * RAD;
  const m = N - 1;
  const dn = (1 / Math.pow(Math.sin(b) ** 2 + Math.cos(b) ** 2 / m ** 2, 1.5)) *
    Math.sin(b) * Math.cos(b) * (1 - 1 / m ** 2);
  return Math.abs(dn) * betaSE * RAD;
}

// Part B with ideal instruments: the scan is the same whole-degree positions
// on the disk, centred on the true minimum, for every zero; only what the
// rim shows for them changes. What is left is the method's own bias, from
// fitting a parabola to a deviation curve that is not one.
const readIdeal = (t, z) => (((t + z) % 360) + 360) % 360;
function partBExact(N, window, z = 0) {
  const centre = Math.round(minima[N]);
  const xs = [];
  const ys = [];
  for (let a = centre - window; a <= centre + window; a += FINE_STEP) {
    if (a <= 0 || a >= 90) continue;
    xs.push(readIdeal(a, z));
    ys.push(deviation(a, N));
  }
  const vertex = parabolaVertex(xs, ys);
  const alphaSet = vertex - z; // the disk set so the rim reads the vertex
  const positions = unwrap(impactPositions(alphaSet, N, K_MAX).map((p) => readIdeal(p, z)));
  const gamma = linfit(positions.map((_, k) => k), positions).slope;
  return indexFromBeta((180 - gamma) / 2, N);
}

// ---------------------------------------------------------------------------
// 4. Simulated Part B: parabola vertex, then the slope of the impact points
// ---------------------------------------------------------------------------
console.log(`\n=== Check 4: simulated Part B, ${SESSIONS} sessions per row ===`);
console.log(` rim read to ${RIM_RESOLUTION} deg, screen to ${SCREEN_RESOLUTION} deg (±${SCREEN_RESOLUTION / 2}), zero ${RIM_ZERO_MIN}-${RIM_ZERO_MAX} deg either sign`);
console.log(' N   window   points   mean n     spread    bias       |bias|/spread   alpha set - true min   exact n (bias)');
const partB = {};
for (const N of [4, 5]) {
  for (const window of [10, 15, 20]) {
    const random = mulberry32(7000 + 100 * N + window);
    const runs = [];
    for (let s = 0; s < SESSIONS; s++) {
      const rim = createRimScale({ zeroDeg: drawZero(random) });
      runs.push(runPartB({ N, window, rim, screen: createScreen(), random }));
    }
    const ns = runs.map((r) => r.n);
    const row = { mean: mean(ns), spread: sd(ns) };
    row.bias = row.mean - DISK_N;
    row.exact = partBExact(N, window);
    partB[`${N}/${window}`] = row;
    const pts = [...new Set(runs.map((r) => r.points))].sort((a, b) => a - b).join('/');
    const setErr = mean(runs.map((r) => r.alphaSet - minima[N]));
    console.log(
      ` ${N}   ±${window}      ${pts.padEnd(6)}   ${fmt(row.mean)}   ${fmt(row.spread)}    ${signed(row.bias)}    ${fmt(Math.abs(row.bias) / row.spread, 2)}            ${signed(setErr, 3)} deg             ${fmt(row.exact)} (${signed(row.exact - DISK_N)})`
    );
  }
}
// A wider window takes in more of the curve's lopsidedness, so the vertex
// sits further from the minimum and the bias grows. The ±15 and ±20 rows are
// reported, not passed: the task leaves the width to the student, and this is
// what a wider choice costs. ±10 is the worked example's choice, not a rule
// the task states.
for (const N of [4, 5]) {
  const [b10, b15, b20] = [10, 15, 20].map((w) => partB[`${N}/${w}`].bias);
  check(b10 < b15 && b15 < b20, `N = ${N}: the bias grows with the window (${signed(b10)}, ${signed(b15)}, ${signed(b20)})`);
  const row = partB[`${N}/10`];
  check(Math.abs(row.bias) < 2 * row.spread, `N = ${N} at the worked example's ±10: bias ${signed(row.bias)} within twice the spread ${fmt(row.spread)}`);
}
const ref = partB['5/10'];
console.log(
  `Expected for N = 5 at the worked example's ±10: (docs/optics-plan.md) 1.6214 ± 0.0017, bias +0.0014. Got ${fmt(ref.mean)} ± ${fmt(ref.spread)}, bias ${signed(ref.bias)}; exact ${fmt(ref.exact)}, bias ${signed(ref.exact - DISK_N)}.`
);
// Each quantity against the plan's figure, so a near-miss is visible
// rather than folded into one verdict. Nothing is adjusted to match.
for (const [label, got, want, tol] of [
  ['mean n', ref.mean, 1.6214, 0.0003],
  ['spread', ref.spread, 0.0017, 0.0003],
  ['bias', ref.bias, 0.0014, 0.0003],
]) {
  const ok = Math.abs(got - want) <= tol;
  console.log(`  ${label.padEnd(7)} got ${fmt(got)}, plan ${fmt(want)}: ${ok ? 'agrees' : 'DOES NOT agree'} within ${tol}`);
}

// B4: the task's answer is the mean of N = 4 and N = 5, each session
// taking both. Sessions are paired so the shared zero is the same for both.
console.log('\n B4, the average of N = 4 and N = 5 in one session:');
const partB4 = {};
for (const window of [10, 15, 20]) {
  const random = mulberry32(8000 + window);
  const ns = [];
  for (let s = 0; s < SESSIONS; s++) {
    const rim = createRimScale({ zeroDeg: drawZero(random) });
    const screen = createScreen();
    const n4 = runPartB({ N: 4, window, rim, screen, random }).n;
    const n5 = runPartB({ N: 5, window, rim, screen, random }).n;
    ns.push((n4 + n5) / 2);
  }
  const row = { mean: mean(ns), spread: sd(ns) };
  row.bias = row.mean - DISK_N;
  partB4[window] = row;
  console.log(`  ±${window}   mean ${fmt(row.mean)}   spread ${fmt(row.spread)}   bias ${signed(row.bias)}`);
}

// ---------------------------------------------------------------------------
// 5. Simulated Part A: the session zero shows in the gradient and intercept
// ---------------------------------------------------------------------------
console.log(`\n=== Check 5: simulated Part A, N = ${PART_A_N}, rim readings ${PART_A_READINGS[0]}-${PART_A_READINGS.at(-1)} deg in 5 deg steps (the reference sampling; check 9 varies it) ===`);

function runPartA({ rim, screen, random, jitter = RIM_RESOLUTION / 2, readings = PART_A_READINGS }) {
  const xs = [];
  const ys = [];
  for (const r of readings) {
    const a = r - rim.zeroDeg + (2 * random() - 1) * jitter;
    const alpha = rim.read(a);
    const delta = screen.read(deviation(a, PART_A_N));
    // delta = 2 alpha + (N - 1)(180 - 2 beta), solved for beta.
    const beta = (2 * alpha + (PART_A_N - 1) * 180 - delta) / (2 * (PART_A_N - 1));
    xs.push(Math.sin(beta * RAD));
    ys.push(Math.sin(alpha * RAD));
  }
  return linfit(xs, ys);
}

// The zero's range, both signs, and no zero at all for reference.
const OFFSETS = [-1.0, -0.85, -0.65, -0.5, 0, 0.5, 0.65, 0.85, 1.0];
const PER_OFFSET = 500;
const partA = {};
// Ideal instruments beside the real ones: the ideal column is the zero's
// effect alone, and the difference is the rounding of the rim (0.5 deg) and
// the screen (0.5 deg). Setting the disk to within a quarter degree of a mark
// moves the deviation by less than the screen's division over much of the
// range, so at each mark the rounding error is partly fixed and does not
// fully average away over sessions. At zero offset it leaves the gradient
// under 0.001 high, and an intercept a 2-SE test sometimes catches.
const idealRim = (z) => ({ zeroDeg: z, read: (t) => readIdeal(t, z) });
console.log(' zero      gradient   low by     intercept   int SE    |int| > 2 SE   ideal: gradient   intercept');
for (const z of OFFSETS) {
  const random = mulberry32(9100 + Math.round(z * 100));
  const fits = Array.from({ length: PER_OFFSET }, () =>
    runPartA({ rim: createRimScale({ zeroDeg: z }), screen: createScreen(), random })
  );
  const row = {
    gradient: mean(fits.map((f) => f.slope)),
    intercept: mean(fits.map((f) => f.intercept)),
    interceptSE: mean(fits.map((f) => f.interceptSE)),
    visible: fits.filter((f) => Math.abs(f.intercept) > 2 * f.interceptSE).length / fits.length,
  };
  row.ideal = runPartA({ rim: idealRim(z), screen: { read: (d) => d }, random, jitter: 0 });
  partA[z] = row;
  console.log(
    ` ${signed(z, 2).padStart(5)}     ${fmt(row.gradient)}     ${signed(DISK_N - row.gradient)}    ${signed(row.intercept)}     ${fmt(row.interceptSE)}    ${fmt(100 * row.visible, 0).padStart(3)}%           ${fmt(row.ideal.slope)}            ${signed(row.ideal.intercept)}${z === 0 ? '   (no zero: reference)' : ''}`
  );
}
const at65 = partA[0.65];
console.log(
  `At a ±0.65 deg zero: ${fmt(at65.gradient)} (${signed(at65.gradient - DISK_N)}) for +, ${fmt(partA[-0.65].gradient)} (${signed(partA[-0.65].gradient - DISK_N)}) for -.`
);
// The intercept is reported, not tested: it is a consequence the worked
// example can point to afterwards, not how the zero is found. With no zero
// the rounding alone pushes it past 2 SE in some runs, and the real
// intercept is smaller than the error bars on sin(alpha).
console.log(
  ` |intercept| > 2 SE: ${fmt(100 * partA[0].visible, 0)}% of runs with no zero (false positives), ${fmt(100 * partA[0.5].visible, 0)}% at +0.5, ${fmt(100 * partA[-0.5].visible, 0)}% at -0.5`
);
check(
  Math.abs(partA[0].ideal.slope - DISK_N) < 1e-9 && Math.abs(partA[0].ideal.intercept) < 1e-9,
  'Part A, ideal: with no zero the line has gradient n and passes through the origin'
);
check(
  OFFSETS.filter((z) => z !== 0).every(
    (z) => Math.sign(partA[z].ideal.intercept) === Math.sign(z) && Math.sign(DISK_N - partA[z].ideal.slope) === Math.sign(z)
  ),
  'Part A, ideal: a positive zero lowers the gradient and raises the intercept, a negative one the reverse'
);
check(
  Math.abs(partA[0].gradient - DISK_N) < Math.abs(at65.gradient - DISK_N),
  'Part A: with no zero the gradient is closer to n than at 0.65 deg'
);

// ---------------------------------------------------------------------------
// 6. Part B does not move with the session zero
// ---------------------------------------------------------------------------
console.log('\n=== Check 6: the same zeros through Part B (N = 5, the worked example\'s ±10) ===');

// Exact: ideal instruments (no quantizing, no jitter) and the same physical
// settings, only the zero changed. Part B reads the vertex and the impact
// points against the same zero, so it uses differences only and the zero
// drops out to rounding.
const fixedSettings = OFFSETS.map((z) => partBExact(5, 10, z));
const fixedSpread = Math.max(...fixedSettings) - Math.min(...fixedSettings);
console.log(
  ` ideal instruments, same disk positions: n = ${fmt(fixedSettings[0], 10)} for every zero, max - min ${fixedSpread.toExponential(2)}`
);
check(fixedSpread < 1e-9, 'Part B, exact: n is the same for every zero to 1e-9');

// Statistical: the real instruments, many sessions at each fixed zero,
// beside Part A's gradient for the same zero. Part B's mean still changes a
// little from one zero to the next, but not with it: setting the disk to
// the vertex rounds to the rim's half degree, and where that rounding lands
// depends on the zero's fraction of a reading, as any one session's
// rounding does. So the test is for a trend, which is what a zero error
// would make, and for the wobble staying inside one session's spread.
console.log(' zero      Part B mean n   SE        Part A gradient');
const bMeans = [];
for (const z of OFFSETS) {
  const random = mulberry32(12000 + Math.round(z * 100));
  const ns = Array.from({ length: SESSIONS }, () =>
    runPartB({ N: 5, window: 10, rim: createRimScale({ zeroDeg: z }), screen: createScreen(), random }).n
  );
  const row = { z, mean: mean(ns), se: sd(ns) / Math.sqrt(ns.length) };
  bMeans.push(row);
  console.log(` ${signed(z, 2).padStart(5)}     ${fmt(row.mean)}          ${fmt(row.se, 5)}   ${fmt(partA[z].gradient)}`);
}
const bTrend = linfit(OFFSETS, bMeans.map((r) => r.mean)).slope;
const aTrend = linfit(OFFSETS, OFFSETS.map((z) => partA[z].gradient)).slope;
const bWobble = sd(bMeans.map((r) => r.mean));
console.log(
  ` trend with the zero: Part B ${signed(bTrend, 5)} per deg, Part A ${signed(aTrend, 5)} per deg (${fmt(Math.abs(aTrend / bTrend), 0)}x)`
);
console.log(
  ` Part B's mean from zero to zero: SD ${fmt(bWobble, 4)}, against one session's spread of ${fmt(partB['5/10'].spread, 4)}`
);
check(Math.abs(bTrend) < Math.abs(aTrend) / 20, "Part B: no trend with the zero, under a twentieth of Part A's");
check(bWobble < partB['5/10'].spread, "Part B: what is left from zero to zero is part of one session's spread, not added to it");

// ---------------------------------------------------------------------------
// 7. Part A against Part B in one session: the disagreement that should
//    send a student looking for the zero
// ---------------------------------------------------------------------------
// One rim, one zero, both parts, as one session does them. Each part's
// sigma is what the student can quote: Part A's from its own fit (the
// slope's standard error), Part B's the session spread of the answer the
// task asks for (B4, the mean of N = 4 and 5 at the worked example's ±10).
// Separation is |A - B| / sqrt(sA^2 + sB^2).
console.log(`\n=== Check 7: Part A against Part B in one session, zero ${RIM_ZERO_MIN}-${RIM_ZERO_MAX} deg either sign ===`);
function runSession(rim, random) {
  const screen = createScreen();
  const a = runPartA({ rim, screen, random });
  const n4 = runPartB({ N: 4, window: 10, rim, screen, random }).n;
  const n5 = runPartB({ N: 5, window: 10, rim, screen, random }).n;
  return { a, b: (n4 + n5) / 2 };
}
const b4Spread = (() => {
  const random = mulberry32(8800);
  return sd(Array.from({ length: SESSIONS }, () => runSession(createRimScale({ zeroDeg: drawZero(random) }), random).b));
})();
const separation = (a, b) => Math.abs(a.slope - b) / Math.sqrt(a.slopeSE ** 2 + b4Spread ** 2);
const PER_ZERO = 400;
console.log(` Part B sigma (B4 spread at the worked example's ±10): ${fmt(b4Spread)}`);
console.log(' zero      Part A n   +/- (fit)   Part B n   A - B      separation   >= 2 sigma');
const sepRows = {};
for (const z of [-1.0, -0.85, -0.65, -0.5, -0.3, 0.3, 0.5, 0.65, 0.85, 1.0]) {
  const random = mulberry32(15000 + Math.round(z * 100));
  const runs = Array.from({ length: PER_ZERO }, () => {
    const { a, b } = runSession(createRimScale({ zeroDeg: z }), random);
    return { a: a.slope, se: a.slopeSE, b, sep: separation(a, b) };
  });
  const row = {
    a: mean(runs.map((r) => r.a)),
    se: mean(runs.map((r) => r.se)),
    b: mean(runs.map((r) => r.b)),
    sep: mean(runs.map((r) => r.sep)),
    over2: runs.filter((r) => r.sep >= 2).length / runs.length,
  };
  sepRows[z] = row;
  const note = Math.abs(z) < RIM_ZERO_MIN ? '   (outside the range: the old 0.3, for comparison)' : '';
  console.log(
    ` ${signed(z, 2).padStart(5)}     ${fmt(row.a)}     ${fmt(row.se)}      ${fmt(row.b)}     ${signed(row.a - row.b)}    ${fmt(row.sep, 2).padStart(5)}        ${fmt(100 * row.over2, 0).padStart(3)}%${note}`
  );
}
// Over the whole range, by sign, as sessions actually draw it.
for (const sign of [1, -1]) {
  const random = mulberry32(16000 + sign);
  const runs = Array.from({ length: SESSIONS }, () => {
    const z = sign * (RIM_ZERO_MIN + random() * (RIM_ZERO_MAX - RIM_ZERO_MIN));
    const { a, b } = runSession(createRimScale({ zeroDeg: z }), random);
    return { a: a.slope, b, sep: separation(a, b) };
  });
  console.log(
    ` ${sign > 0 ? 'positive' : 'negative'} zeros, whole range: Part A ${fmt(mean(runs.map((r) => r.a)))} (spread ${fmt(sd(runs.map((r) => r.a)))}), Part B ${fmt(mean(runs.map((r) => r.b)))}, mean separation ${fmt(mean(runs.map((r) => r.sep)), 2)} sigma, ${fmt(100 * runs.filter((r) => r.sep >= 2).length / runs.length, 0)}% of sessions >= 2 sigma`
  );
}
const inRange = Object.entries(sepRows).filter(([z]) => Math.abs(Number(z)) >= RIM_ZERO_MIN);
const minSep = Math.min(...inRange.map(([, r]) => r.sep));
check(minSep >= 1.8, `Part A and Part B disagree by about 2 sigma or more, on average, at every zero in the range (least ${fmt(minSep, 2)})`);

// ---------------------------------------------------------------------------
// 8. The zero check's residual, propagated into the quoted answer
// ---------------------------------------------------------------------------
// The task lets a student check the rim's zero directly: no disk mounted, read
// the rim where the undeviated beam crosses it, subtract that from every
// alpha. The rim prints half degrees, so the check leaves up to half a reading
// behind, and the fit's standard error knows nothing about it.
//
// That leftover is a bound on a fixed unknown, not a random error. To the rim's
// quantum it is uniform on +/-0.25 deg - over the zero's range z sweeps exactly
// one period of the residual sawtooth, so every magnitude from 0 to 0.25 occurs
// with equal weight - and it is not Gaussian. A coverage fraction computed here
// therefore describes typical behaviour and nothing more. The question is
// decided at the bound, with the residual pinned at 0.25 deg, where treating it
// as a standard uncertainty is least defensible.
//
// k, how far n moves per degree of offset, is not typed in. It is the fitted
// trend of check 5's ideal gradient against the zero: the systematic alone,
// with the instruments' own rounding taken out. The real-instrument trend is
// printed beside it. The ideal one is used because it is the steeper of the
// two, so the propagated term is not understated.
const idealTrend = linfit(OFFSETS, OFFSETS.map((z) => partA[z].ideal.slope));
const realTrend = linfit(OFFSETS, OFFSETS.map((z) => partA[z].gradient));
const K_PER_DEG = Math.abs(idealTrend.slope); // n per degree of offset
const BOUND_DEG = RIM_RESOLUTION / 2; // 0.25 deg
const BOUND = K_PER_DEG * BOUND_DEG;
const idealCurve = Math.max(
  ...OFFSETS.map((z) => Math.abs(partA[z].ideal.slope - (idealTrend.intercept + idealTrend.slope * z)))
);
console.log("\n=== Check 8: the zero check's residual, propagated to n ===");
console.log(
  ` k from check 5's ideal gradient trend: ${fmt(K_PER_DEG, 5)} per deg (real-instrument trend ${fmt(Math.abs(realTrend.slope), 5)}; the ideal one used)`
);
console.log(` the ideal line's worst departure from the fit over the range: ${fmt(idealCurve, 5)} - the curvature one k ignores`);
console.log(` residual bound ${fmt(BOUND_DEG, 2)} deg  ->  ${fmt(BOUND)} in n`);

// (a) What the check leaves behind, at each fixed zero, point by point.
console.log('\n (a) the check made, point by point:');
console.log(' zero      read at the beam   left      Part A n corrected   +/- (fit)   contains n: 1 SE   2 SE');
const zeroCheckSamples = [];
for (let z100 = -100; z100 <= 100; z100 += 5) {
  const z = z100 / 100;
  if (Math.abs(z) < 0.3) continue;
  const rim = createRimScale({ zeroDeg: z });
  const raw = rim.read(0);
  const z0 = raw > 180 ? raw - 360 : raw;
  const corrected = { zeroDeg: z - z0, read: (t) => rim.read(t) - z0 };
  const random = mulberry32(17000 + z100);
  const fits = Array.from({ length: PER_OFFSET }, () => runPartA({ rim: corrected, screen: createScreen(), random }));
  const g = mean(fits.map((f) => f.slope));
  const se = mean(fits.map((f) => f.slopeSE));
  const in1 = fits.filter((f) => Math.abs(f.slope - DISK_N) <= f.slopeSE).length / fits.length;
  const in2 = fits.filter((f) => Math.abs(f.slope - DISK_N) <= 2 * f.slopeSE).length / fits.length;
  zeroCheckSamples.push({ z, left: z - z0, g, se, in1, in2 });
  if ([-1, -0.85, -0.75, -0.65, -0.5, -0.3, 0.3, 0.5, 0.65, 0.75, 0.85, 1].includes(z)) {
    console.log(
      ` ${signed(z, 2).padStart(5)}     ${signed(z0, 1).padStart(5)}              ${signed(z - z0, 2)}     ${fmt(g)} (${signed(g - DISK_N)})     ${fmt(se)}      ${fmt(100 * in1, 0).padStart(3)}%              ${fmt(100 * in2, 0).padStart(3)}%`
    );
  }
}
{
  const inRangeZ = zeroCheckSamples.filter((r) => Math.abs(r.z) >= RIM_ZERO_MIN);
  const gs = inRangeZ.map((r) => r.g);
  console.log(
    ` over the range in 0.05 deg steps (point averages, not one draw per session - compare (b) below): corrected n ${fmt(Math.min(...gs))} to ${fmt(Math.max(...gs))}, fit error ${fmt(Math.min(...inRangeZ.map((r) => r.se)))} to ${fmt(Math.max(...inRangeZ.map((r) => r.se)))}; contains n within 1 SE in ${fmt(100 * mean(inRangeZ.map((r) => r.in1)), 0)}% of runs, within 2 SE in ${fmt(100 * mean(inRangeZ.map((r) => r.in2)), 0)}%`
  );
}

// (b) Sessions as they actually happen: the zero drawn, the check made and
// subtracted, the corrected answer quoted. Each session keeps its own slopeSE -
// the 500-fit means in (a) average the residual away and cannot answer this.
// The student quotes the bound they can know, half a rim division, not the
// residual that session happened to get: knowing it would be the more careful
// student rule 3 forbids, and there is no procedure here that finds it.
const random = mulberry32(18000);
let inFit = 0;
let inQuad = 0;
let inLinear = 0;
let onlyLinear = 0;
const lefts = [];
const fitSEs = [];
const sessionErrs = [];
for (let s = 0; s < SESSIONS; s++) {
  const z = drawZero(random);
  const rim = createRimScale({ zeroDeg: z });
  const raw = rim.read(0);
  const z0 = raw > 180 ? raw - 360 : raw;
  const corrected = { zeroDeg: z - z0, read: (t) => rim.read(t) - z0 };
  const fit = runPartA({ rim: corrected, screen: createScreen(), random });
  const left = z - z0;
  const err = Math.abs(fit.slope - DISK_N);
  const okFit = err <= fit.slopeSE;
  const okQuad = err <= Math.hypot(fit.slopeSE, BOUND);
  const okLin = err <= fit.slopeSE + BOUND;
  if (okFit) inFit++;
  if (okQuad) inQuad++;
  if (okLin) inLinear++;
  if (okLin && !okQuad) onlyLinear++;
  lefts.push(Math.abs(left));
  fitSEs.push(fit.slopeSE);
  sessionErrs.push(err);
}
{
  const pct = (k) => fmt((100 * k) / SESSIONS, 0).padStart(3);
  console.log(`\n (b) ${SESSIONS} sessions, zero drawn ${RIM_ZERO_MIN}-${RIM_ZERO_MAX} deg either sign, check made and subtracted (each bar is 1 sigma, so a perfect Gaussian would cover 68%):`);
  console.log(
    ` residual left: mean ${fmt(mean(lefts), 3)} deg, largest ${fmt(Math.max(...lefts), 3)}; fit SE ${fmt(Math.min(...fitSEs))}-${fmt(Math.max(...fitSEs))}; largest error ${fmt(Math.max(...sessionErrs))}`
  );
  console.log(` n inside the fit error alone            ${pct(inFit)}%`);
  console.log(` n inside fit and bound in quadrature    ${pct(inQuad)}%`);
  console.log(` n inside fit and bound added linearly   ${pct(inLinear)}%`);
  console.log(`   sessions the choice decides (linear covers, quadrature does not): ${pct(onlyLinear)}%`);
}

// (c) The worst case: the residual pinned at the bound, both corners. A
// corrected rim with residual r is exactly a rim whose printed zero is r - the
// subtracted mark is a whole number of half degrees, so it slides out of the
// quantizer - which is why the corner needs no special construction. Checked
// over Part A's own range, where nothing wraps.
console.log('\n (c) the residual pinned at the bound, both corners (the sign that survives is not the student\'s to choose):');
{
  let same = true;
  for (const z of [0.5, 0.65, 0.75, 0.85, 1.0, -0.5, -0.75, -1.0]) {
    const rim = createRimScale({ zeroDeg: z });
    const raw = rim.read(0);
    const z0 = raw > 180 ? raw - 360 : raw;
    const corrected = { read: (t) => rim.read(t) - z0 };
    const equivalent = createRimScale({ zeroDeg: z - z0 });
    for (let t = 15; t <= 75; t += 5) {
      if (Math.abs(corrected.read(t) - equivalent.read(t)) > 1e-12) same = false;
    }
  }
  check(same, 'a corrected rim with residual r reads the same as a rim whose printed zero is r');
}
const corners = [];
for (const r of [-BOUND_DEG, BOUND_DEG]) {
  const random = mulberry32(19000 + Math.round(r * 100));
  const fits = Array.from({ length: PER_OFFSET }, () =>
    runPartA({ rim: createRimScale({ zeroDeg: r }), screen: createScreen(), random })
  );
  const slopes = fits.map((f) => f.slope);
  corners.push({
    r,
    n: mean(slopes),
    err: mean(slopes) - DISK_N,
    worst: Math.max(...slopes.map((s) => Math.abs(s - DISK_N))),
    seMin: Math.min(...fits.map((f) => f.slopeSE)),
    seMean: mean(fits.map((f) => f.slopeSE)),
  });
}
console.log(' residual   Part A n   error      worst single   fit SE min ... mean');
for (const c of corners) {
  console.log(
    ` ${signed(c.r, 2).padStart(5)} deg   ${fmt(c.n)}   ${signed(c.err)}   ${fmt(c.worst)}         ${fmt(c.seMin)} ... ${fmt(c.seMean)}`
  );
}

// (d) The two deciding numbers. A bound is judged at the bound: the largest
// error any corner produces, against the smallest uncertainty the procedure can
// quote there.
const dNWorst = Math.max(...corners.map((c) => Math.abs(c.err)));
const seMin = Math.min(...corners.map((c) => c.seMin));
const sigmaQuad = Math.hypot(seMin, BOUND);
const sigmaLin = seMin + BOUND;
const quadCovers = sigmaQuad >= dNWorst;
const linCovers = sigmaLin >= dNWorst;
console.log('\n (d) at the worst corner, with the smallest fit error:');
console.log(` the propagated term k x 0.25 deg   ${fmt(BOUND)}`);
console.log(` what the bound actually moves n   ${fmt(dNWorst)}   (${fmt(dNWorst - BOUND)} more: the instruments' rounding still costs 0.0008 with no residual, plus curvature)`);
console.log(` fit and bound in quadrature       ${fmt(sigmaQuad)}   ${quadCovers ? 'covers by' : 'short by'} ${fmt(Math.abs(sigmaQuad - dNWorst))}   (adds only ${fmt(sigmaQuad - BOUND)} over the bound)`);
console.log(` fit and bound added linearly      ${fmt(sigmaLin)}   ${linCovers ? 'covers by' : 'short by'} ${fmt(Math.abs(sigmaLin - dNWorst))}   (adds the whole fit error, ${fmt(seMin)})`);
{
  const boundReal = Math.abs(realTrend.slope) * BOUND_DEG;
  const linReal = seMin + boundReal;
  console.log(
    ` with k from the real-instrument trend instead (${fmt(Math.abs(realTrend.slope), 5)} per deg): linear gives ${fmt(linReal)}, ${linReal >= dNWorst ? 'covers by' : 'short by'} ${fmt(Math.abs(linReal - dNWorst), 5)} - the verdict depends on which trend k is read from, and the ideal one is the systematic itself`
  );
}
if (!quadCovers && linCovers) {
  console.log(
    ' -> quadrature fails the bound and linear clears it: Part A quotes the fit error and the bound added, and the worked example has to show why that is the right combination here.'
  );
} else if (quadCovers && linCovers) {
  console.log(
    ' -> both cover the bound at this k. Linear is still the honest reading of a bound, but quadrature is not wrong here by this test, and the teaching point is weaker than the plan assumes.'
  );
} else if (!linCovers) {
  console.log(
    ' -> neither combination clears the bound. Part A cannot be quoted at a coverage that contains it by this procedure: the task has to change (a finer rim, or asking for the residual), not the bound.'
  );
}
const gridWorst = Math.max(...zeroCheckSamples.map((r) => Math.abs(r.g - DISK_N)));
check(
  Math.abs(gridWorst - dNWorst) < 0.0015,
  `the 0.05 deg sweep puts the worst corrected n in the same place as the pinned corners (${fmt(gridWorst)} against ${fmt(dNWorst)})`
);
check(
  inLinear >= inQuad && inQuad >= inFit,
  `adding the bound can only widen the interval: linear >= quadrature >= fit over the session draw (${inLinear} >= ${inQuad} >= ${inFit} of ${SESSIONS})`
);
check(
  Math.abs(K_PER_DEG - Math.abs(realTrend.slope)) / K_PER_DEG < 0.15,
  `the ideal and real trends agree (${fmt(K_PER_DEG, 5)} against ${fmt(Math.abs(realTrend.slope), 5)} per deg), so rounding is not distorting k`
);
check(
  Math.abs(partA[0].gradient - DISK_N) < BOUND,
  `with no residual the instruments' rounding still moves n by ${fmt(Math.abs(partA[0].gradient - DISK_N))}, inside the term being added`
);
// Load-bearing, not decorative: changing RIM_RESOLUTION, SCREEN_RESOLUTION or
// Part A's alpha range moves the bound, the fit error and the zero-residual
// rounding bias together, and linear's headroom here is only 0.0002. If this
// ever fails, docs/optics-plan.md's sentence about Part A's combination is
// wrong and has to be rewritten; do not relax the check to keep it.
check(linCovers, `linear addition covers the bound at its worst: ${fmt(sigmaLin)} against ${fmt(dNWorst)}`);

// ---------------------------------------------------------------------------
// 9. Part A under the sampling choices the task now allows
// ---------------------------------------------------------------------------
// A1 bounds the range but fixes neither the step nor the number of readings.
// Fewer readings mean a larger quoted fit error; more mean a smaller one, and
// the propagation's worst-case margin is what that moves. The zero trap has
// to survive both ends. This check reports the result; the 5 deg row is the
// reference check 8 uses and must reproduce it exactly.
console.log('\n=== Check 9: Part A across plausible reading sets (range fixed, step and count the student\'s) ===');
console.log(' step   readings   n(no zero)  fit SE   n(+0.65)  n(-0.65)   worst    seMin    linear   verdict');
const choiceRows = [];
for (const { step, readings } of PART_A_CHOICES) {
  const zeroRandom = mulberry32(9100);
  const zeroFits = Array.from({ length: PER_OFFSET }, () =>
    runPartA({ rim: createRimScale({ zeroDeg: 0 }), screen: createScreen(), random: zeroRandom, readings })
  );
  const plusRandom = mulberry32(9165);
  const plusFits = Array.from({ length: PER_OFFSET }, () =>
    runPartA({ rim: createRimScale({ zeroDeg: 0.65 }), screen: createScreen(), random: plusRandom, readings })
  );
  const minusRandom = mulberry32(9035);
  const minusFits = Array.from({ length: PER_OFFSET }, () =>
    runPartA({ rim: createRimScale({ zeroDeg: -0.65 }), screen: createScreen(), random: minusRandom, readings })
  );
  const cornerFits = [];
  for (const r of [-BOUND_DEG, BOUND_DEG]) {
    const random = mulberry32(19000 + Math.round(r * 100));
    const fits = Array.from({ length: PER_OFFSET }, () =>
      runPartA({ rim: createRimScale({ zeroDeg: r }), screen: createScreen(), random, readings })
    );
    cornerFits.push({
      err: mean(fits.map((f) => f.slope)) - DISK_N,
      seMin: Math.min(...fits.map((f) => f.slopeSE)),
    });
  }
  const row = {
    step,
    count: readings.length,
    n0: mean(zeroFits.map((f) => f.slope)),
    se0: mean(zeroFits.map((f) => f.slopeSE)),
    nPlus: mean(plusFits.map((f) => f.slope)),
    nMinus: mean(minusFits.map((f) => f.slope)),
    worst: Math.max(...cornerFits.map((c) => Math.abs(c.err))),
    seMin: Math.min(...cornerFits.map((c) => c.seMin)),
  };
  row.linear = row.seMin + BOUND;
  row.covers = row.linear >= row.worst;
  choiceRows.push(row);
  console.log(
    ` ${String(step).padStart(4)}   ${String(row.count).padStart(5)}     ${fmt(row.n0)}    ${fmt(row.se0)}   ${fmt(row.nPlus)}   ${fmt(row.nMinus)}   ${fmt(row.worst)}   ${fmt(row.seMin)}   ${fmt(row.linear)}  ${row.covers ? 'covers' : 'SHORT'}`
  );
}
const shortRows = choiceRows.filter((r) => !r.covers);
console.log(
  `\n The zero trap across the choices: positive zero lowers n and negative raises it in ${choiceRows.filter((r) => r.nPlus < r.n0 && r.n0 < r.nMinus).length} of ${choiceRows.length}; the shift is at least four times the fit SE in ${choiceRows.filter((r) => Math.abs(r.nPlus - r.n0) > 4 * r.se0 && Math.abs(r.nMinus - r.n0) > 4 * r.se0).length} of ${choiceRows.length}.`
);
if (shortRows.length) {
  console.log(' Sampling note: fit + bound added linearly falls short of the worst corner for some choices the task allows:');
  for (const r of shortRows) {
    console.log(
      `   ${String(r.step).padStart(4)} deg (${String(r.count).padStart(2)} readings): worst ${fmt(r.worst, 5)}, smallest fit SE ${fmt(r.seMin, 5)}, linear ${fmt(r.linear, 5)}, short by ${fmt(r.worst - r.linear, 5)}`
    );
  }
  console.log('   The 5 deg row above is the worked example\'s sampling; the guide quotes that total, not a universal one.');
}
check(
  choiceRows.every((r) => r.nPlus < r.n0 && r.n0 < r.nMinus),
  'Part A: a positive zero lowers n and a negative raises it, for every sampled step and count'
);
check(
  choiceRows.every(
    (r) => Math.abs(r.nPlus - r.n0) > 4 * r.se0 && Math.abs(r.nMinus - r.n0) > 4 * r.se0
  ),
  'Part A: the zero still moves n by at least four fit errors, so no honest fit interval catches it, for every sampled step and count'
);
{
  const refChoice = choiceRows.find((r) => r.step === 5);
  check(
    Math.abs(refChoice.worst - dNWorst) < 1e-9 && Math.abs(refChoice.seMin - seMin) < 1e-9,
    `the 5 deg choice reproduces check 8's corner (${fmt(refChoice.worst)} / ${fmt(refChoice.seMin)})`
  );
}

// ---------------------------------------------------------------------------
// 10. Spot brightness at the Part B minima (the bench's rendering requirement)
// ---------------------------------------------------------------------------
// B3 reads seven spots at each order, so the guide's "the spots dim outwards"
// has to be visibly true in the bench. The physics fixes how fast they dim:
// internalReflectance in lib/disk/model.mjs, which the bench's renderer shares
// with this check. The kth spot is lit by (1 - R) R^k of the beam, so the row
// falls by R each time.
const reflectance = (betaDeg) => internalReflectance(betaDeg);
const critical = Math.asin(1 / DISK_N) / RAD;
console.log('\n=== Check 10: spot brightness at the Part B minima, B3 reads seven ===');
console.log(` critical angle asin(1/n) = ${fmt(critical, 2)} deg`);
const spotRows = {};
for (const N of [4, 5]) {
  const beta = refraction(minima[N]);
  const R = reflectance(beta);
  const spots = Array.from({ length: K_MAX + 1 }, (_, k) => (1 - R) * R ** k);
  spotRows[N] = { beta, R, spots };
  console.log(
    ` N = ${N}: beta ${fmt(beta, 2)} deg, internal reflectance ${fmt(R, 3)}, spots ${spots.map((s) => fmt(s, 5)).join(' ')}`
  );
  console.log(`   dimmest / first: 1/${Math.round(1 / R ** K_MAX)}`);
  check(
    beta < critical,
    `N = ${N}: beta at the minimum is below the critical angle, so nothing is totally internally reflected`
  );
  check(
    spots.every((s, k) => k === 0 || s < spots[k - 1]),
    `N = ${N}: every spot is fainter than the one before it`
  );
  check(
    R ** K_MAX < 1e-4,
    `N = ${N}: the seventh spot is under 1/10000 of the first, so the renderer must compress the falloff`
  );
}
check(
  Math.abs(spotRows[5].R - 0.2) < 0.01,
  `the N = 5 reflectance stays the plan's "about 20%" (${fmt(spotRows[5].R, 3)})`
);

// ---------------------------------------------------------------------------
// 11. Part A's worked example: the session the guide's prose quotes
// ---------------------------------------------------------------------------
// The guide's Part A example prints this table and these results. The zero and
// the seed are fixed here so the prose and the script cannot drift; both were
// set before the first run and not chosen for the result. The zero is inside
// the seeded range, so the example corrects an offset a session can really
// draw, not one built to be caught.
const EXAMPLE_ZERO = 0.65;
const EXAMPLE_SEED = 24001;

function partARows({ rim, screen, random }) {
  const rows = [];
  for (const r of PART_A_READINGS) {
    const a = r - rim.zeroDeg + (2 * random() - 1) * (RIM_RESOLUTION / 2);
    const alpha = rim.read(a);
    const delta = screen.read(deviation(a, PART_A_N));
    const beta = (2 * alpha + (PART_A_N - 1) * 180 - delta) / (2 * (PART_A_N - 1));
    rows.push({ r, alpha, delta, beta });
  }
  return rows;
}
const fitRows = (rows) =>
  linfit(rows.map((x) => Math.sin(x.beta * RAD)), rows.map((x) => Math.sin(x.alpha * RAD)));

const exRandom = mulberry32(EXAMPLE_SEED);
const exRim = createRimScale({ zeroDeg: EXAMPLE_ZERO });
const exRows = partARows({ rim: exRim, screen: createScreen(), random: exRandom });
const exFit = fitRows(exRows);
const exZeroRaw = exRim.read(0);
const exZeroRead = exZeroRaw > 180 ? exZeroRaw - 360 : exZeroRaw;
const exResidual = EXAMPLE_ZERO - exZeroRead;
const exCorrectedRows = exRows.map(({ alpha, delta }) => {
  const a = alpha - exZeroRead;
  return {
    alpha: a,
    delta,
    beta: (2 * a + (PART_A_N - 1) * 180 - delta) / (2 * (PART_A_N - 1)),
  };
});
const exCorrectedFit = fitRows(exCorrectedRows);
const exB4 = (() => {
  const random = mulberry32(EXAMPLE_SEED + 1);
  const n4 = runPartB({ N: 4, window: 10, rim: exRim, screen: createScreen(), random }).n;
  const n5 = runPartB({ N: 5, window: 10, rim: exRim, screen: createScreen(), random }).n;
  return { n4, n5, mean: (n4 + n5) / 2 };
})();
const exSep = Math.abs(exFit.slope - exB4.mean) / Math.hypot(exFit.slopeSE, b4Spread);
const exQuad = Math.hypot(exCorrectedFit.slopeSE, BOUND);
const exLin = exCorrectedFit.slopeSE + BOUND;
const exErr = exCorrectedFit.slope - DISK_N;

console.log("\n=== Check 11: Part A's worked example, one session, 5 deg sampling ===");
console.log(` zero drawn ${signed(EXAMPLE_ZERO, 2)} deg, seed ${EXAMPLE_SEED}`);
console.log(' rim   alpha   delta    beta   sin alpha  sin beta   sin alpha - sin beta');
for (const row of exRows) {
  const sa = Math.sin(row.alpha * RAD);
  const sb = Math.sin(row.beta * RAD);
  console.log(
    ` ${String(row.r).padStart(3)}   ${fmt(row.alpha, 1).padStart(5)}   ${fmt(row.delta, 1).padStart(5)}   ${fmt(row.beta, 2).padStart(5)}   ${fmt(sa, 5)}    ${fmt(sb, 5)}     ${signed(sa - sb, 5)}`
  );
}
console.log(
  ` fit: sin alpha = ${fmt(exFit.intercept, 5)} + ${fmt(exFit.slope, 5)} sin beta, slope SE ${fmt(exFit.slopeSE, 5)}`
);
// The residual plot the guide may print: observed sin(alpha) minus the
// uncorrected line, at each reading, against sin(beta). The zero's signature is
// the systematic part of this curve, not the point-to-point quantisation of the
// screen. Printed in units of 1e-4 so the shape is visible in text.
const exResid = exRows.map((row) => {
  const sa = Math.sin(row.alpha * RAD);
  const sb = Math.sin(row.beta * RAD);
  return { alpha: row.alpha, sb, r: sa - (exFit.intercept + exFit.slope * sb) };
});
console.log(` residuals about the uncorrected line (1e-4), sin beta ${fmt(exResid[0].sb, 4)} to ${fmt(exResid.at(-1).sb, 4)}:`);
console.log('  ' + exResid.map((p) => signed(p.r * 1e4, 1)).join('  '));
// Would that plot earn its place? Fit a parabola to the residuals and compare
// its arch over the data range with the scatter about it. The screen quantises
// to 0.5 deg, so every point carries about 0.001 of noise; if the arch is no
// larger than that, the plot shows noise, not the zero's signature.
const exArchFit = parabolaFit(
  exResid.map((p) => p.sb),
  exResid.map((p) => p.r)
);
const exArchAt = (x) =>
  exArchFit.a +
  exArchFit.b * (x - exArchFit.x0) +
  exArchFit.c * (x - exArchFit.x0) ** 2;
const exHalfRange = (exResid.at(-1).sb - exResid[0].sb) / 2;
const exArch = Math.abs(exArchFit.c) * exHalfRange ** 2;
const exArchScatter = Math.sqrt(
  exResid.reduce((a, p) => a + (p.r - exArchAt(p.sb)) ** 2, 0) / exResid.length
);
console.log(
  ` residual curve: arch ${fmt(exArch * 1e4, 1)}e-4 against scatter ${fmt(exArchScatter * 1e4, 2)}e-4, ratio ${fmt(exArch / exArchScatter, 2)}`
);
const exFitMargin = exCorrectedFit.slopeSE - Math.abs(exErr);
console.log(
  ` corrected fit, unrounded: error ${fmt(Math.abs(exErr), 6)}, fit SE ${fmt(exCorrectedFit.slopeSE, 6)}, margin ${fmt(exFitMargin, 6)} (${exFitMargin >= 0 ? 'inside' : 'outside'})`
);
console.log(
  ` zero check reads ${signed(exZeroRead, 1)} deg, leaving ${signed(exResidual, 2)} deg behind`
);
console.log(
  ` corrected fit: n = ${fmt(exCorrectedFit.slope, 5)} +/- ${fmt(exCorrectedFit.slopeSE, 5)} (${signed(exErr)} from n), intercept ${fmt(exCorrectedFit.intercept, 5)}`
);
console.log(
  ` Part B: N = 4 ${fmt(exB4.n4)}, N = 5 ${fmt(exB4.n5)}, B4 ${fmt(exB4.mean, 5)}`
);
console.log(` Part A against Part B: ${fmt(exFit.slope - exB4.mean, 5)}, ${fmt(exSep, 2)} sigma`);
console.log(
  ` propagation: k ${fmt(K_PER_DEG, 5)}/deg x ${fmt(BOUND_DEG, 2)} deg = ${fmt(BOUND)}; fit SE ${fmt(exCorrectedFit.slopeSE)}; quadrature ${fmt(exQuad)}, linear ${fmt(exLin)}`
);
console.log(` answer: n = ${fmt(exCorrectedFit.slope, 4)} +/- ${fmt(exLin, 4)}`);
check(
  Math.abs(exFit.slope - DISK_N) > 5 * exFit.slopeSE,
  `the uncorrected fit misses n by more than five of its own standard errors (${signed(exFit.slope - DISK_N)} against ${fmt(exFit.slopeSE)})`
);
check(exSep > 2, `Part A and Part B disagree by more than either interval allows (${fmt(exSep, 2)} sigma)`);
check(exQuad < exLin, `quadrature adds less than linear (${fmt(exQuad)} against ${fmt(exLin)})`);
check(
  Math.abs(exCorrectedFit.slope - DISK_N) < exLin,
  `the corrected answer is inside its quoted interval (${signed(exErr)} against ${fmt(exLin)})`
);
check(
  exArch < 2 * exArchScatter,
  `the offset's curve is within twice the scatter, so a residual plot would show noise (${fmt(exArch * 1e4, 1)}e-4 against ${fmt(exArchScatter * 1e4, 1)}e-4)`
);

// ---------------------------------------------------------------------------
// 12. Part B's worked example: the same session as Part A's
// ---------------------------------------------------------------------------
// The rim zero and seed are check 11's. The Part B draws start where check 11's
// B4 pair starts (EXAMPLE_SEED + 1), so the two orders here are the 1.6220 and
// 1.6183 whose mean 1.6202 Part A's example quotes. Check 12 also measures the
// two figures the example might print: whether the coarse scan's minimum stands
// above the screen's half division, and whether the position regression's
// residuals are anything but that same half division.
function partBExample(window) {
  const random = mulberry32(EXAMPLE_SEED + 1);
  const rim = createRimScale({ zeroDeg: EXAMPLE_ZERO });
  const screen = createScreen();
  return {
    r4: runPartB({ N: 4, window, rim, screen, random }),
    r5: runPartB({ N: 5, window, rim, screen, random }),
  };
}
const exB = partBExample(10);
const exB20 = partBExample(20);
const exBMean = (exB.r4.n + exB.r5.n) / 2;
const exBnSE = Math.hypot(
  indexSE(exB.r4.beta, exB.r4.betaSE, 4),
  indexSE(exB.r5.beta, exB.r5.betaSE, 5)
) / 2;

console.log('\n=== Check 12: Part B\'s worked example, the same session as check 11 ===');
console.log(
  ` rim zero ${signed(EXAMPLE_ZERO, 2)} deg, seed ${EXAMPLE_SEED + 1}, fine scan ±10 deg in 1 deg steps`
);
console.log(' coarse scan, 5 to 85 deg in 5 deg steps:');
console.log('   r     delta4    delta5');
for (let i = 0; i < exB.r4.coarse.length; i++) {
  const c4 = exB.r4.coarse[i];
  const c5 = exB.r5.coarse[i];
  console.log(` ${String(c4.r).padStart(3)}   ${fmt(c4.d, 1).padStart(6)}   ${fmt(c5.d, 1).padStart(6)}`);
}
for (const [N, run] of [
  [4, exB.r4],
  [5, exB.r5],
]) {
  const ds = run.coarse.map((p) => p.d);
  const i = ds.indexOf(Math.min(...ds));
  const leftDip = ds[i - 1] - ds[i];
  const rightDip = ds[i + 1] - ds[i];
  const leftRise = ds[i - 2] - ds[i];
  const rightRise = ds[i + 2] - ds[i];
  const setMark = Math.round(run.vertex / RIM_RESOLUTION) * RIM_RESOLUTION;
  const intercept = mean(run.positions) - run.gamma * mean(run.positions.map((_, k) => k));
  const maxRes = Math.max(
    ...run.positions.map((p, k) => Math.abs(p - (intercept + run.gamma * k)))
  );
  const nSE = indexSE(run.beta, run.betaSE, N);
  console.log(
    `\n N = ${N}: lowest coarse reading at ${run.coarse[i].r} deg (${fmt(ds[i], 1)}); one step either side ${signed(leftDip, 1)} and ${signed(rightDip, 1)}; two steps either side ${signed(leftRise, 1)} and ${signed(rightRise, 1)}; falls ${fmt(ds[0] - ds[i], 1)} from 5 deg, rises ${fmt(ds.at(-1) - ds[i], 1)} to 85; fine centre ${run.centre}`
  );
  console.log(
    `  fine scan ${run.fine.xs[0]}-${run.fine.xs.at(-1)} deg, ${run.points} points; vertex ${fmt(run.vertex, 2)} (rim), set ${fmt(setMark, 1)}; true minimum ${fmt(minima[N] + EXAMPLE_ZERO, 2)} (rim), vertex off by ${signed(run.vertex - (minima[N] + EXAMPLE_ZERO), 2)}`
  );
  console.log(
    `  parabola ${fmt(run.fit.c, 4)} (x - ${fmt(run.fit.x0, 2)})^2 + ${fmt(run.fit.b, 3)} (x - ${fmt(run.fit.x0, 2)}) + ${fmt(run.fit.a, 2)}`
  );
  console.log(
    `  fine readings ${run.fine.xs.map((x, k) => `${fmt(x, 0)}:${fmt(run.fine.ys[k], 1)}`).join(' ')}`
  );
  console.log(
    `  gamma ${fmt(run.gamma, 2)} +/- ${fmt(run.gammaSE, 3)}, beta ${fmt(run.beta, 3)}, n ${fmt(run.n, 5)} +/- ${fmt(nSE, 5)} (fit only)`
  );
  console.log(`  positions (${run.positions.length}): ${run.positions.map((p) => fmt(p, 1)).join(', ')}`);
  console.log(`  regression residuals: max ${fmt(maxRes, 3)} deg (half a rim division ${fmt(RIM_RESOLUTION / 2, 2)})`);
}
console.log(
  `\n ±20 same session: vertices ${fmt(exB20.r4.vertex, 2)}, ${fmt(exB20.r5.vertex, 2)}; n ${fmt(exB20.r4.n, 5)}, ${fmt(exB20.r5.n, 5)}; points ${exB20.r4.points}, ${exB20.r5.points}`
);
const exB20Mean = (exB20.r4.n + exB20.r5.n) / 2;
console.log(
  ` ±20 vs ±10: mean ${fmt(exB20Mean, 5)} against ${fmt(exBMean, 5)}, higher by ${fmt(exB20Mean - exBMean, 5)}; vertices move ${fmt(exB.r4.vertex - exB20.r4.vertex, 2)} and ${fmt(exB.r5.vertex - exB20.r5.vertex, 2)}; n moves +${fmt(exB20.r4.n - exB.r4.n, 5)} and +${fmt(exB20.r5.n - exB.r5.n, 5)}`
);
console.log(
  `\n B4 mean ${fmt(exBMean, 5)}; per-session fit SE ${fmt(exBnSE, 5)}; ensemble spread check 4 ${fmt(b4Spread, 5)}; N = 4 less N = 5 is ${fmt(exB.r4.n - exB.r5.n, 5)}`
);
console.log(
  ` same session ±10: ${fmt(exB.r4.n, 5)}, ${fmt(exB.r5.n, 5)}, mean ${fmt(exBMean, 5)}; ±20: ${fmt(exB20.r4.n, 5)}, ${fmt(exB20.r5.n, 5)}, mean ${fmt((exB20.r4.n + exB20.r5.n) / 2, 5)}`
);
console.log(
  ` ensemble ±10: N=4 ${fmt(partB['4/10'].mean, 4)} spread ${fmt(partB['4/10'].spread, 4)} bias ${signed(partB['4/10'].bias, 4)}; N=5 ${fmt(partB['5/10'].mean, 4)} spread ${fmt(partB['5/10'].spread, 4)} bias ${signed(partB['5/10'].bias, 4)}`
);
console.log(
  ` ensemble ±20: N=4 ${fmt(partB['4/20'].mean, 4)} spread ${fmt(partB['4/20'].spread, 4)} bias ${signed(partB['4/20'].bias, 4)}; N=5 ${fmt(partB['5/20'].mean, 4)} spread ${fmt(partB['5/20'].spread, 4)} bias ${signed(partB['5/20'].bias, 4)}`
);
console.log(
  ` B4 ensemble ±10: spread ${fmt(partB4[10].spread, 4)} bias ${signed(partB4[10].bias, 4)}; ±20: spread ${fmt(partB4[20].spread, 4)} bias ${signed(partB4[20].bias, 4)}`
);
const exBBiasIncrease = [
  partB['4/20'].bias - partB['4/10'].bias,
  partB['5/20'].bias - partB['5/10'].bias,
  partB4[20].bias - partB4[10].bias,
];
console.log(
  ` bias increase ±10 to ±20: N=4 ${signed(exBBiasIncrease[0], 4)}, N=5 ${signed(exBBiasIncrease[1], 4)}, B4 ${signed(exBBiasIncrease[2], 4)}`
);
check(
  exB20Mean > exBMean && exBBiasIncrease.every((b) => b > 0),
  'the wider window in this session and across sessions moves the answer up, not closer'
);
check(
  Math.abs(exBMean - exB4.mean) < 1e-9,
  `Part B's example is the same pair check 11 quotes (${fmt(exBMean, 5)})`
);
const exBRise = [4, 5].map((N) => {
  const run = N === 4 ? exB.r4 : exB.r5;
  const ds = run.coarse.map((p) => p.d);
  const i = ds.indexOf(Math.min(...ds));
  return Math.max(ds[i - 2] - ds[i], ds[i + 2] - ds[i]);
});
const exBFlat = [4, 5].map((N) => {
  const run = N === 4 ? exB.r4 : exB.r5;
  const ds = run.coarse.map((p) => p.d);
  const i = ds.indexOf(Math.min(...ds));
  return Math.min(ds[i - 1] - ds[i], ds[i + 1] - ds[i]);
});
check(
  Math.min(...exBRise) > 4 * SCREEN_RESOLUTION,
  `the coarse scan turns by more than four screen divisions over ±10 deg at both orders (${exBRise.map((r) => fmt(r, 1)).join(', ')} deg)`
);
check(
  Math.min(...exBFlat) <= SCREEN_RESOLUTION,
  `the coarse bottom is flat to a screen division at least one order (${exBFlat.map((r) => fmt(r, 1)).join(', ')} deg), so the minimum needs the fine scan`
);
check(
  [exB.r4, exB.r5].every((run) => {
    const intercept = mean(run.positions) - run.gamma * mean(run.positions.map((_, k) => k));
    return run.positions.every(
      (p, k) => Math.abs(p - (intercept + run.gamma * k)) <= RIM_RESOLUTION / 2 + 1e-9
    );
  }),
  'the position regression leaves only the rim\'s half division, so a plot of it shows a straight line'
);

console.log(`\n${failures === 0 ? 'All checks pass.' : `${failures} check(s) failed.`}`);
process.exitCode = failures === 0 ? 0 : 1;
