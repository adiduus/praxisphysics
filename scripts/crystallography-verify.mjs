// Checks the Introduction to Crystallography model and runs the student's
// procedure through the modelled instruments, then repeats it over many
// sessions and compares the honest analysis with the three traps. Touches no
// app code. Run with:
//   node scripts/crystallography-verify.mjs
//
// The student's procedure, as the task will ask for it:
//   1. Remove the slide and read the undeviated spot (x0, y0) on the
//      millimetre graph paper. Put the slide back. That spot is where the
//      meter's h = 0 peak sits, and it is how the centre trap is avoided.
//   2. For h = 1..5, read both spots x_+h and x_-h to 1 mm, and read L with
//      the 0.1 cm tape. The beam centre cancels in the symmetric pair, so the
//      pair alone fixes the displacement; the centre reading fixes h = 0.
//   3. Plot sin(theta_h) against h. The grating equation gives a straight
//      line through the origin with gradient lambda/a, so a = lambda/slope.
//   4. Block the laser and read the photodiode's dark current. Put the head
//      on the h = 0 and h = 1 peaks and read S0 and S1. Then
//      I1/I0 = (S1 - dark)/(S0 - dark) = sinc^2(pi b/a), and inverting the
//      sinc gives a/b.
//
// The traps are the same readings analysed less carefully: no dark
// subtraction, the printed origin instead of the beam centre (reading only
// the positive orders), and sin(theta) = x/L at the outer orders.
//
// Nothing below evaluates a from the true angle. Every reading goes through
// the screen's millimetre grid, the tape's millimetre, or the meter's 0.1 nA
// display, and the fit's uncertainty comes from those resolutions.

import {
  LAMBDA_UM,
  GRATING_PERIOD_UM,
  PERIOD_RATIO,
  SCREEN_WIDTH_CM,
  SCREEN_HEIGHT_CM,
  SCREEN_HALF_WIDTH_CM,
  SCREEN_HALF_HEIGHT_CM,
  SCAN_ORDERS,
  VISIBLE_FRACTION,
  orderAngleDeg,
  orderSine,
  orderTangent,
  spotX,
  intensity,
  ratioFromPeriodRatio,
  periodRatioFromIntensityRatio,
  intensityRatioDerivative,
  smallAngleError,
  maxOrder,
} from '../lib/crystallography/model.mjs';
import {
  SCREEN_RESOLUTION,
  TAPE_RESOLUTION,
  METER_RESOLUTION,
  PHOTOCURRENT_NA,
  CENTER_MIN,
  CENTER_MAX,
  LENGTH_MIN,
  LENGTH_MAX,
  DARK_MIN,
  DARK_MAX,
  SLIDE_IN,
  SLIDE_REMOVED,
  createScreen,
  createTape,
  createMeter,
  createSlide,
  sessionLength,
  sessionBeamCenter,
  sessionDark,
} from '../lib/crystallography/instruments.mjs';

const SESSIONS = 4000;
const ENSEMBLE_SEED = 31000;
const EXAMPLE_SEED = 31001;

const SIGMA_SCREEN = SCREEN_RESOLUTION / Math.sqrt(12);
const SIGMA_TAPE = TAPE_RESOLUTION / Math.sqrt(12);
const SIGMA_METER = METER_RESOLUTION / Math.sqrt(12);
const TRUE_A = GRATING_PERIOD_UM;
const TRUE_R = PERIOD_RATIO;

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => {
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
};
const f = (x, d) => x.toFixed(d);
const pct = (x) => `${(100 * x).toFixed(2)}%`;
const signed = (x, d) => `${x >= 0 ? '+' : ''}${x.toFixed(d)}`;

let failures = 0;
function check(ok, message) {
  console.log(`${ok ? ' PASS ' : ' FAIL '} ${message}`);
  if (!ok) failures++;
}

function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Weighted least squares through the origin: y = slope * x. Used for
// sin(theta_h) = (lambda/a) h.
function fitOrigin(xs, ys, sigmas) {
  let swxx = 0;
  let swxy = 0;
  for (let i = 0; i < xs.length; i++) {
    const w = 1 / (sigmas[i] * sigmas[i]);
    swxx += w * xs[i] * xs[i];
    swxy += w * xs[i] * ys[i];
  }
  const slope = swxy / swxx;
  return { slope, sigmaSlope: 1 / Math.sqrt(swxx) };
}

// Uncertainty on sin(theta) for a displacement s at arm L, from the screen's
// 1 mm reading on each spot and the tape's 1 mm:
//   sigma_s   = sigma_screen / sqrt(2)     (two readings, centre cancels)
//   sigma_tan = hypot(sigma_s / L, s sigma_L / L^2)
//   sigma_sin = sigma_tan * (1 + tan^2)^(-3/2)
// The centre trap reads one spot from the printed origin, so its quantisation
// stands alone.
function positionSigma(s, L, singleReading = false) {
  const sigmaS = singleReading ? SIGMA_SCREEN : SIGMA_SCREEN / Math.SQRT2;
  const tan = s / L;
  const sigmaTan = Math.hypot(sigmaS / L, (s * SIGMA_TAPE) / (L * L));
  return sigmaTan * Math.pow(1 + tan * tan, -1.5);
}

// One session's readings at the bench. The slide is removed to read the
// centre, then inserted for the orders. The meter readings are peaks at h = 0
// and h = 1; placement is assumed perfect, as the task will instruct. The
// record holds only what the student writes down: the tape, the centre, the
// spot pairs and the three meter readings.
function measureSession({ L, x0, y0, dark }) {
  const screen = createScreen({ x0, y0 });
  const tape = createTape({ length: L });
  const meter = createMeter({ dark });
  const slide = createSlide({ inserted: false });

  const Lm = tape.read();
  const center = screen.readBeamCenter();
  slide.set(true);

  const rows = SCAN_ORDERS.map((h) => ({
    h,
    xPlus: screen.read(spotX(h, L, x0), y0).x,
    xMinus: screen.read(spotX(-h, L, x0), y0).x,
  }));

  const D = meter.readDark();
  const S0 = meter.read(intensity(0));
  const S1 = meter.read(intensity(1));
  return { Lm, center, rows, D, S0, S1 };
}

function drawSession(random) {
  const L = LENGTH_MIN + random() * (LENGTH_MAX - LENGTH_MIN);
  const xMag = CENTER_MIN + random() * (CENTER_MAX - CENTER_MIN);
  const yMag = CENTER_MIN + random() * (CENTER_MAX - CENTER_MIN);
  const x0 = (random() < 0.5 ? -1 : 1) * xMag;
  const y0 = (random() < 0.5 ? -1 : 1) * yMag;
  const dark = DARK_MIN + random() * (DARK_MAX - DARK_MIN);
  return { L, x0, y0, dark };
}

// Turn the screen readings into a period. Honest uses the symmetric pair: the
// beam centre is the same reading in both displacements, so it cancels and
// only the two spot readings survive. The small-angle trap replaces
// sin(theta) with tan(theta) = s/L. The centre trap reads only the positive
// order from the printed origin, never removing the slide, so the offset
// enters the answer.
function analysePositions(measured, mode = 'honest') {
  const L = measured.Lm;
  const centreTrap = mode === 'center';
  const rows = measured.rows.map((r) => {
    // s from the pair, with the centre dropping out:
    //   (x+ - c) + (c - x-) over 2  =  (x+ - x-) / 2.
    const s = centreTrap ? Math.abs(r.xPlus) : (r.xPlus - r.xMinus) / 2;
    const tan = s / L;
    const sin = mode === 'small-angle' ? tan : Math.sin(Math.atan(tan));
    return {
      h: r.h,
      s,
      sin,
      sigmaSin: positionSigma(s, L, centreTrap),
      a: (r.h * LAMBDA_UM) / sin,
    };
  });
  const fit = fitOrigin(
    rows.map((r) => r.h),
    rows.map((r) => r.sin),
    rows.map((r) => r.sigmaSin)
  );
  const a = LAMBDA_UM / fit.slope;
  const sigmaA = a * (fit.sigmaSlope / fit.slope);
  return { rows, ...fit, a, sigmaA };
}

// The intensity-ratio analysis. Honest subtracts the measured dark current;
// the dark trap does not. The ratio is monotonic in a/b on the physical
// branch, so the inverse is unambiguous.
function analyseRatio(measured, mode = 'honest') {
  const { S0, S1, D } = measured;
  const darkMode = mode === 'dark';
  const y = darkMode ? S1 / S0 : (S1 - D) / (S0 - D);
  let sigmaY;
  if (darkMode) {
    sigmaY = (SIGMA_METER / S0) * Math.sqrt(1 + y * y);
  } else {
    const denom = S0 - D;
    sigmaY = (SIGMA_METER / denom) * Math.sqrt(1 + y * y + (1 - y) ** 2);
  }
  const r = periodRatioFromIntensityRatio(y);
  const derivative = intensityRatioDerivative(r);
  const sigmaR = sigmaY / Math.abs(derivative);
  return { y, r, sigmaY, sigmaR, derivative };
}

function stat(arr) {
  const m = mean(arr);
  const s = sd(arr);
  return { m, s, sem: s / Math.sqrt(arr.length) };
}

const pull = (value, trueValue, sigma) => (value - trueValue) / sigma;

// Pearson correlation, for showing which session systematic drives a trap's
// error.
function correlation(a, b) {
  const ma = mean(a);
  const mb = mean(b);
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < a.length; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) ** 2;
    sbb += (b[i] - mb) ** 2;
  }
  return sab / Math.sqrt(saa * sbb);
}

// ---------------------------------------------------------------------------
// 1. The grating algebra and the sinc envelope
// ---------------------------------------------------------------------------
console.log('=== Check 1: grating equation, envelope and the ratio inverse ===\n');
console.log(
  ` lambda = ${f(LAMBDA_UM * 1000, 1)} nm, a = ${f(TRUE_A, 1)} um, ` +
    `b = ${f(TRUE_A / TRUE_R, 1)} um, a/b = ${f(TRUE_R, 6)}`
);
console.log(` highest real order a/lambda = ${maxOrder()}\n`);
console.log(' h   sin theta    theta (deg)   tan theta    I(h)/I(0)');
let worstClosure = 0;
for (let h = 0; h <= 10; h++) {
  const s = orderSine(h);
  const theta = orderAngleDeg(h);
  const t = orderTangent(h);
  const I = intensity(h);
  worstClosure = Math.max(worstClosure, Math.abs(TRUE_A * s - h * LAMBDA_UM));
  console.log(
    ` ${String(h).padStart(2)}  ${f(s, 9).padStart(11)}  ${f(theta, 5).padStart(12)}  ` +
      `${f(t, 9).padStart(11)}  ${I.toExponential(4).padStart(11)}`
  );
}
check(
  worstClosure < 1e-12,
  `a sin(theta_h) = h lambda closes to ${worstClosure.toExponential(1)} um`
);

const inverseChecks = [1.2, 2, 3, TRUE_R, 5, 10].map((r) => {
  const back = periodRatioFromIntensityRatio(ratioFromPeriodRatio(r));
  return { r, back, error: Math.abs(back - r) };
});
const worstInverse = Math.max(...inverseChecks.map((x) => x.error));
check(
  worstInverse < 1e-9,
  `the sinc inverse closes on [1.2, 10] to ${worstInverse.toExponential(1)}`
);
check(
  Math.abs(intensity(1) - ratioFromPeriodRatio(TRUE_R)) < 1e-15,
  `the measured ratio I1/I0 = ${f(intensity(1), 6)} is sinc^2(pi b/a)`
);
check(
  Math.abs(TRUE_R - Math.round(TRUE_R)) > 0.4,
  `a/b = ${f(TRUE_R, 4)} is not an integer, so no order is exactly missing`
);

// The small-angle approximation's error grows with order, which is why the
// trap is specified at the outer orders.
console.log('\n h   tan - sin (relative)   small-angle a error (um)');
for (let h = 1; h <= 8; h++) {
  const e = smallAngleError(h);
  const aApprox = (h * LAMBDA_UM) / e.tangent;
  console.log(
    ` ${String(h).padStart(2)}  ${pct(e.relative).padStart(20)}  ${f(aApprox - TRUE_A, 4).padStart(24)}`
  );
}
check(
  smallAngleError(5).relative > smallAngleError(1).relative * 20,
  'the small-angle error at h = 5 is much larger than at h = 1'
);

// ---------------------------------------------------------------------------
// 2. The paper, the visible orders and the scan
// ---------------------------------------------------------------------------
console.log('\n=== Check 2: what fits on the paper and what the meter can see ===\n');
console.log(
  ` graph paper ${f(SCREEN_HALF_WIDTH_CM * 2, 0)} cm square; ` +
    `beam centre within ${f(CENTER_MIN, 1)}-${f(CENTER_MAX, 1)} cm of the printed origin`
);
console.log(
  ' h   max |x| at L=80 (cm)   fits every session   I/I0          bright'
);
const visibleAlways = [];
for (let h = 1; h <= 8; h++) {
  const maxX = CENTER_MAX + LENGTH_MAX * orderTangent(h);
  const fits = maxX <= SCREEN_HALF_WIDTH_CM;
  const I = intensity(h);
  const bright = I >= VISIBLE_FRACTION;
  if (fits && bright) visibleAlways.push(h);
  console.log(
    ` ${String(h).padStart(2)}  ${f(maxX, 3).padStart(21)}   ` +
      `${(fits ? 'yes' : 'no').padStart(18)}   ${I.toExponential(3).padStart(10)}   ` +
      `${bright ? 'yes' : 'no'}`
  );
}
check(
  visibleAlways.length === SCAN_ORDERS.length &&
    visibleAlways.every((h, i) => h === SCAN_ORDERS[i]),
  `the orders that are both bright and always on the paper are exactly ${SCAN_ORDERS.join(', ')}`
);
check(
  SCAN_ORDERS.every((h) => intensity(h) >= VISIBLE_FRACTION),
  `every scan order keeps I/I0 above ${pct(VISIBLE_FRACTION)}`
);
const dimmestScanSignal = Math.min(
  ...SCAN_ORDERS.map((h) => PHOTOCURRENT_NA * intensity(h))
);
check(
  dimmestScanSignal > 10 * METER_RESOLUTION,
  `the dimmest scan order still gives ${f(dimmestScanSignal, 2)} nA, ` +
    `over ${f(dimmestScanSignal / METER_RESOLUTION, 0)} meter divisions above dark`
);
check(
  intensity(7) < VISIBLE_FRACTION / 100 && intensity(7) > 0,
  `the seventh order is the near-missing one: I/I0 = ${intensity(7).toExponential(2)}, not zero`
);
check(
  SCREEN_WIDTH_CM === SCREEN_HEIGHT_CM,
  `the paper is square: ${f(SCREEN_WIDTH_CM, 0)} cm by ${f(SCREEN_HEIGHT_CM, 0)} cm`
);
check(
  CENTER_MAX < SCREEN_HALF_WIDTH_CM && CENTER_MAX < SCREEN_HALF_HEIGHT_CM,
  'the beam centre is always inside the graph paper, both across and up'
);
// The line of spots runs across the paper only: every spot sits at y_0, so
// the paper's height only has to hold the beam-centre offset and the spot.
check(
  CENTER_MAX + 0.5 < SCREEN_HALF_HEIGHT_CM,
  `the spot line keeps ${f(SCREEN_HALF_HEIGHT_CM - CENTER_MAX, 1)} cm of paper above and below the beam centre`
);

// The sixth order is bright enough but does not fit at the longest arm with
// the largest offset. That is why the scan stops at five, not because the
// envelope has fallen away.
const sixthMax = CENTER_MAX + LENGTH_MAX * orderTangent(6);
check(
  sixthMax > SCREEN_HALF_WIDTH_CM && intensity(6) >= VISIBLE_FRACTION,
  `the sixth order is bright but leaves the paper at maximum arm (${f(sixthMax, 2)} cm)`
);

// ---------------------------------------------------------------------------
// 3. One session, the honest student
// ---------------------------------------------------------------------------
console.log('\n=== Check 3: one session, the honest procedure ===\n');
const exRandom = mulberry32(EXAMPLE_SEED);
const exSession = drawSession(exRandom);
const exMeasured = measureSession(exSession);
const exHonest = analysePositions(exMeasured, 'honest');
const exRatio = analyseRatio(exMeasured, 'honest');
const exDark = analyseRatio(exMeasured, 'dark');
const exCenter = analysePositions(exMeasured, 'center');
const exSmall = analysePositions(exMeasured, 'small-angle');

console.log(
  ` seed ${EXAMPLE_SEED}: L = ${f(exMeasured.Lm, 1)} cm, ` +
    `beam centre (${f(exMeasured.center.x, 1)}, ${f(exMeasured.center.y, 1)}) cm, ` +
    `dark = ${f(exMeasured.D, 1)} nA`
);
console.log('\n h   sin_true   x_+ (cm)   x_- (cm)   s (cm)   sin_meas   a_h (um)   sigma_a');
for (const r of exHonest.rows) {
  const trueSin = orderSine(r.h);
  const xPlus = exMeasured.rows.find((m) => m.h === r.h).xPlus;
  const xMinus = exMeasured.rows.find((m) => m.h === r.h).xMinus;
  console.log(
    ` ${String(r.h).padStart(2)}  ${f(trueSin, 7).padStart(9)}  ${f(xPlus, 1).padStart(9)}  ` +
      `${f(xMinus, 1).padStart(9)}  ${f(r.s, 3).padStart(7)}  ${f(r.sin, 7).padStart(9)}  ` +
      `${f(r.a, 4).padStart(8)}  ${f(r.a * (r.sigmaSin / r.sin), 4)}`
  );
}
console.log(
  `\n period fit: a = ${f(exHonest.a, 4)} +/- ${f(exHonest.sigmaA, 4)} um  ` +
    `(true ${f(TRUE_A, 1)}, off ${signed(exHonest.a - TRUE_A, 4)}, ` +
    `${f(pull(exHonest.a, TRUE_A, exHonest.sigmaA), 1)} sigma)`
);
console.log(
  ` ratio: S0 = ${f(exMeasured.S0, 1)}, S1 = ${f(exMeasured.S1, 1)}, ` +
    `dark = ${f(exMeasured.D, 1)} nA`
);
console.log(
  `        I1/I0 = ${f(exRatio.y, 6)} +/- ${f(exRatio.sigmaY, 6)}, ` +
    `so a/b = ${f(exRatio.r, 5)} +/- ${f(exRatio.sigmaR, 5)} ` +
    `(true ${f(TRUE_R, 5)}, off ${signed(exRatio.r - TRUE_R, 5)}, ` +
    `${f(pull(exRatio.r, TRUE_R, exRatio.sigmaR), 1)} sigma)`
);
check(
  Math.abs(pull(exHonest.a, TRUE_A, exHonest.sigmaA)) <= 3,
  'the honest period fit recovers a within 3 sigma'
);
check(
  Math.abs(pull(exRatio.r, TRUE_R, exRatio.sigmaR)) <= 3,
  'the honest ratio recovers a/b within 3 sigma'
);

// The two procedures meet where the student wants them to: the slit width.
const exB = exHonest.a / exRatio.r;
const exSigmaB =
  exB *
  Math.hypot(exHonest.sigmaA / exHonest.a, exRatio.sigmaR / exRatio.r);
console.log(
  `\n combining: b = a / (a/b) = ${f(exB, 3)} +/- ${f(exSigmaB, 3)} um  ` +
    `(true ${f(TRUE_A / TRUE_R, 1)}, ` +
    `${f(pull(exB, TRUE_A / TRUE_R, exSigmaB), 1)} sigma)`
);
check(
  Math.abs(pull(exB, TRUE_A / TRUE_R, exSigmaB)) <= 3,
  'the two procedures together recover the slit width b within 3 sigma'
);

// The pair genuinely does not need the centre reading: move it a centimetre
// and the fitted period must not budge. That is the whole point of reading
// both sides rather than one.
const exShifted = analysePositions({
  ...exMeasured,
  center: { x: exMeasured.center.x + 1, y: exMeasured.center.y },
});
check(
  Math.abs(exShifted.a - exHonest.a) < 1e-12,
  'shifting the beam centre by 1 cm leaves the symmetric-pair fit unchanged'
);

// ---------------------------------------------------------------------------
// 4. The propagation chain
// ---------------------------------------------------------------------------
console.log('\n=== Check 4: where the uncertainties come from ===\n');
console.log(
  ` screen ${f(SCREEN_RESOLUTION, 1)} cm, tape ${f(TAPE_RESOLUTION, 1)} cm, ` +
    `meter ${f(METER_RESOLUTION, 1)} nA; ` +
    `sigma_screen = ${f(SIGMA_SCREEN, 4)} cm, sigma_tape = ${f(SIGMA_TAPE, 4)} cm`
);
console.log('\n h   sigma_sin   weight       a_h (um)   sigma_a_h (um)');
for (const r of exHonest.rows) {
  console.log(
    ` ${String(r.h).padStart(2)}  ${r.sigmaSin.toExponential(3).padStart(10)}  ` +
      `${(1 / r.sigmaSin ** 2).toExponential(2).padStart(10)}  ` +
      `${f(r.a, 4).padStart(9)}  ${f(r.a * (r.sigmaSin / r.sin), 4).padStart(14)}`
  );
}
const meanSigA = mean(exHonest.rows.map((r) => r.a * (r.sigmaSin / r.sin)));
const swxx = exHonest.rows.reduce((s, r) => s + r.h ** 2 / r.sigmaSin ** 2, 0);
const sigmaAFromWeights =
  exHonest.a * Math.sqrt(1 / swxx) / exHonest.slope;
console.log(
  `\n mean per-order sigma_a = ${f(meanSigA, 4)} um; ` +
    `the fit gives sigma_a = ${f(exHonest.sigmaA, 4)} um`
);
console.log(
  ` ratio: sigma_I1/I0 = ${f(exRatio.sigmaY, 6)}; ` +
    `d(I1/I0)/d(a/b) = ${f(exRatio.derivative, 4)}; ` +
    `sigma_(a/b) = ${f(exRatio.sigmaR, 5)}`
);
check(
  Math.abs(sigmaAFromWeights - exHonest.sigmaA) < 1e-12,
  'the fit uncertainty equals the weighted propagation of the per-order sigmas'
);
check(
  exHonest.sigmaA < meanSigA,
  'the higher orders shorten the fit uncertainty below the mean per-order value'
);
check(
  exHonest.sigmaA > 0 && exRatio.sigmaR > 0 && exRatio.sigmaR < 0.02,
  'both propagated uncertainties are finite and the ratio is precise'
);

// ---------------------------------------------------------------------------
// 5. The three traps in the same session
// ---------------------------------------------------------------------------
console.log('\n=== Check 5: the traps, one session ===\n');
console.log(
  ` honest period      a = ${f(exHonest.a, 4)} +/- ${f(exHonest.sigmaA, 4)} um`
);
console.log(
  ` beam-centre trap   a = ${f(exCenter.a, 4)} um  ` +
    `(${signed(exCenter.a - TRUE_A, 3)} um, ${f(pull(exCenter.a, TRUE_A, exHonest.sigmaA), 0)} sigma)`
);
console.log(
  ` small-angle trap   a = ${f(exSmall.a, 4)} um  ` +
    `(${signed(exSmall.a - TRUE_A, 3)} um, ${f(pull(exSmall.a, TRUE_A, exHonest.sigmaA), 1)} sigma)`
);
console.log(
  ` honest ratio       a/b = ${f(exRatio.r, 5)} +/- ${f(exRatio.sigmaR, 5)}`
);
console.log(
  ` dark-current trap  a/b = ${f(exDark.r, 5)}  ` +
    `(${signed(exDark.r - TRUE_R, 4)}, ${f(pull(exDark.r, TRUE_R, exRatio.sigmaR), 0)} sigma)`
);
check(
  Math.abs(exCenter.a - TRUE_A) > 5 * exHonest.sigmaA,
  'the beam-centre trap shifts the example period by more than 5 sigma'
);
check(
  Math.abs(exDark.r - TRUE_R) > 5 * exRatio.sigmaR,
  'the dark-current trap shifts the example ratio by more than 5 sigma'
);
check(
  Math.abs(exSmall.a - TRUE_A) > exHonest.sigmaA,
  'the small-angle trap shifts the example period by more than its honest uncertainty'
);

// ---------------------------------------------------------------------------
// 6. Many sessions, honest against the traps
// ---------------------------------------------------------------------------
console.log(`\n=== Check 6: ${SESSIONS} sessions, honest against the traps ===\n`);
const enRandom = mulberry32(ENSEMBLE_SEED);
const acc = {
  honestA: [],
  centerA: [],
  smallA: [],
  honestR: [],
  darkR: [],
  honestSigA: [],
  honestSigR: [],
  x0: [],
};
for (let s = 0; s < SESSIONS; s++) {
  const session = drawSession(enRandom);
  const measured = measureSession(session);
  const honest = analysePositions(measured, 'honest');
  const center = analysePositions(measured, 'center');
  const small = analysePositions(measured, 'small-angle');
  const ratio = analyseRatio(measured, 'honest');
  const dark = analyseRatio(measured, 'dark');
  acc.honestA.push(honest.a);
  acc.centerA.push(center.a);
  acc.smallA.push(small.a);
  acc.honestR.push(ratio.r);
  acc.darkR.push(dark.r);
  acc.honestSigA.push(honest.sigmaA);
  acc.honestSigR.push(ratio.sigmaR);
  acc.x0.push(session.x0);
}
const statA = stat(acc.honestA);
const statCenterA = stat(acc.centerA);
const statSmallA = stat(acc.smallA);
const statR = stat(acc.honestR);
const statDarkR = stat(acc.darkR);
const meanSigAEns = mean(acc.honestSigA);
const meanSigREns = mean(acc.honestSigR);

console.log(' period a (um):');
console.log(
  `  honest        mean ${f(statA.m, 4)}  spread ${f(statA.s, 4)}  ` +
    `bias ${signed(statA.m - TRUE_A, 4)} (${f((statA.m - TRUE_A) / statA.sem, 1)} sigma)`
);
console.log(
  `  centre trap   mean ${f(statCenterA.m, 4)}  bias ${signed(statCenterA.m - TRUE_A, 4)} ` +
    `(${f((statCenterA.m - TRUE_A) / statCenterA.sem, 0)} sigma)`
);
const centreErr = acc.centerA.map((a) => a - TRUE_A);
const corrCentre = correlation(acc.x0, centreErr);
const centreMin = Math.min(...acc.centerA);
const centreMax = Math.max(...acc.centerA);
console.log(
  `                spread ${f(centreMin, 3)}..${f(centreMax, 3)} um; ` +
    `error tracks the beam offset, r(x0, error) = ${f(corrCentre, 3)}`
);
console.log(
  `  small-angle   mean ${f(statSmallA.m, 4)}  bias ${signed(statSmallA.m - TRUE_A, 4)} ` +
    `(${f((statSmallA.m - TRUE_A) / statSmallA.sem, 0)} sigma)`
);
console.log('\n ratio a/b:');
console.log(
  `  honest        mean ${f(statR.m, 5)}  spread ${f(statR.s, 5)}  ` +
    `bias ${signed(statR.m - TRUE_R, 5)} (${f((statR.m - TRUE_R) / statR.sem, 1)} sigma)`
);
console.log(
  `  dark trap     mean ${f(statDarkR.m, 5)}  bias ${signed(statDarkR.m - TRUE_R, 5)} ` +
    `(${f((statDarkR.m - TRUE_R) / statDarkR.sem, 0)} sigma)`
);
console.log(
  `\n per-session honest sigma: a ${f(meanSigAEns, 4)} um, a/b ${f(meanSigREns, 5)}`
);
check(
  Math.abs(statA.m - TRUE_A) < 4 * statA.sem + 0.01,
  'the honest period is unbiased at the ensemble level'
);
check(
  Math.abs(statR.m - TRUE_R) < 4 * statR.sem + 0.002,
  'the honest ratio is unbiased at the ensemble level'
);
check(
  Math.abs(statCenterA.m - TRUE_A) > 5 * statCenterA.sem &&
    Math.abs(statCenterA.m - TRUE_A) > 0.5,
  'the beam-centre trap is a large, resolved bias'
);
check(
  Math.abs(corrCentre) > 0.9 && centreMin < TRUE_A && centreMax > TRUE_A,
  'the beam-centre trap is not a fixed offset: its error follows x0 and straddles the true period'
);
check(
  Math.abs(statSmallA.m - TRUE_A) > 5 * statSmallA.sem &&
    Math.abs(statSmallA.m - TRUE_A) > 0.03,
  'the small-angle trap is a resolved bias'
);
check(
  Math.abs(statDarkR.m - TRUE_R) > 5 * statDarkR.sem &&
    Math.abs(statDarkR.m - TRUE_R) > 0.01,
  'the dark-current trap is a large, resolved bias'
);

// ---------------------------------------------------------------------------
// 7. The session-seeded defaults
// ---------------------------------------------------------------------------
console.log('\n=== Check 7: the session-seeded defaults ===\n');
const dL = sessionLength();
const dc = sessionBeamCenter();
const dDark = sessionDark();
console.log(
  ` sessionLength() = ${f(dL, 1)} cm in [${f(LENGTH_MIN, 0)}, ${f(LENGTH_MAX, 0)}]`
);
console.log(
  ` sessionBeamCenter() = (${f(dc.x0, 2)}, ${f(dc.y0, 2)}) cm, ` +
    `|x0| and |y0| in [${f(CENTER_MIN, 1)}, ${f(CENTER_MAX, 1)}]`
);
console.log(
  ` sessionDark() = ${f(dDark, 1)} nA in [${f(DARK_MIN, 1)}, ${f(DARK_MAX, 1)}]`
);
check(
  dL >= LENGTH_MIN &&
    dL <= LENGTH_MAX &&
    Math.abs(dc.x0) >= CENTER_MIN &&
    Math.abs(dc.x0) <= CENTER_MAX &&
    Math.abs(dc.y0) >= CENTER_MIN &&
    Math.abs(dc.y0) <= CENTER_MAX &&
    dDark >= DARK_MIN &&
    dDark <= DARK_MAX,
  'every session default is inside its stated range'
);
const slide = createSlide();
check(
  slide.inserted && slide.label === SLIDE_IN &&
    slide.orders().join(',') === ['0', ...SCAN_ORDERS].join(','),
  `the slide starts ${SLIDE_IN} and shows the central beam plus the scan orders`
);
slide.toggle();
check(
  !slide.inserted && slide.label === SLIDE_REMOVED &&
    slide.orders().length === 1 && slide.orders()[0] === 0,
  `toggling the slide gives ${SLIDE_REMOVED}: the direct-beam-centre check, no orders`
);

console.log(
  `\n${failures === 0 ? 'All checks pass.' : `${failures} check(s) failed.`}`
);
process.exitCode = failures === 0 ? 0 : 1;
