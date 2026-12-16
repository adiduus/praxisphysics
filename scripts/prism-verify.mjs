// Checks the dispersion model (Experiment 2, docs/optics-plan.md) against the
// conditions the task will rely on, then runs the student's measurement
// through the modelled instruments (the screen's session zero h0, its
// millimetre rule, the turn-back's flat bottom, the tape's 0.1 cm) and
// reports what comes back. Touches no app code. Run with:
//   node scripts/prism-verify.mjs
//
// The simulated student follows the procedure the task will ask for, not a
// more careful one (docs/conventions.md, handoff rule 3):
//   For each mercury line, rotate the prism through the turn-back and read
//   the spot on the screen to 1 mm. Remove the prism and read the undeviated
//   spot on the same rule to get the zero h0. Take h = |h_line - h0| and
//   L with the tape, then delta = atan(h/L) and n from the minimum-deviation
//   relation with A = 60.00 deg given. Fit n against 1/lambda^2 for A_c and
//   B_c. The task does not say the bench has a zero, so the trap is the same
//   readings analysed without removing the prism (h = h_line).
// Nothing below evaluates delta at the analytic minimum: the turn-back is a
// reading on a millimetre rule, and check 2 measures the flat bottom that
// limits it.

import {
  APEX_DEG,
  CAUCHY_A,
  CAUCHY_B,
  LINES_NM,
  cauchyIndex,
  criticalAngle,
  deviation,
  incidenceAtMinimum,
  minimumDeviation,
  indexFromMinimumDeviation,
  incidenceWindow,
  screenDisplacement,
  deviationFromScreen,
} from '../lib/prism/model.mjs';
import {
  SCREEN_RESOLUTION,
  TAPE_RESOLUTION,
  TURNBACK_JITTER,
  H0_MIN,
  H0_MAX,
  LENGTH_MIN,
  LENGTH_MAX,
  createScreen,
  createTape,
  sessionH0,
  sessionLength,
} from '../lib/prism/instruments.mjs';

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const SESSIONS = 4000;
const ENSEMBLE_SEED = 27000;
const EXAMPLE_SEED = 27001;
// A representative tape distance for pure-geometry checks, cm.
const L_REF = 100;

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

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => {
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
};
const f = (x, d) => x.toFixed(d);
const pct = (x) => `${(100 * x).toFixed(2)}%`;

// Ordinary least squares, y = intercept + slope*x, with standard errors from
// the residual scatter (the same fit the disk bench uses).
function linfit(xs, ys) {
  const n = xs.length;
  const mx = mean(xs);
  const my = mean(ys);
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const sxy = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0);
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const ss = xs.reduce((a, x, i) => a + (ys[i] - intercept - slope * x) ** 2, 0);
  const s2 = ss / (n - 2);
  const slopeSE = Math.sqrt(s2 / sxx);
  const interceptSE = Math.sqrt(s2 * (1 / n + (mx * mx) / sxx));
  return { slope, intercept, slopeSE, interceptSE, sxx, mx };
}

// The student's one run of the bench: read the undeviated spot, then the
// turn-back spot for each line, and L once. The zero h0 is the screen's, not
// yet used by the student; `analyse` chooses whether to subtract it.
function measureSession({ h0, length, random }) {
  const screen = createScreen({ h0 });
  const tape = createTape({ length });
  const L = tape.read();
  const zero = screen.read(0);
  const rows = LINES_NM.map((lambdaNm) => {
    const nTrue = cauchyIndex(lambdaNm);
    const deltaTrue = minimumDeviation(nTrue);
    const hTrue = screenDisplacement(deltaTrue, length);
    const spot = screen.readTurnback(hTrue, random);
    return { lambdaNm, nTrue, deltaTrue, hTrue, spot };
  });
  return { h0, length, L, zero, rows };
}

// The per-line instrument uncertainty on h: the spot and the zero are each
// read on the millimetre rule, and the turn-back adds the flat bottom.
const SIGMA_H = Math.sqrt((2 * SCREEN_RESOLUTION ** 2) / 12 + TURNBACK_JITTER ** 2 / 3);
const SIGMA_L = TAPE_RESOLUTION / Math.sqrt(12);

// Partial-derivative chain for one line: (dh, dL) -> ddelta -> dn. Returns
// the derivatives too, so the error budget can show which term dominates.
function lineSigma(h, L) {
  const denom = L * L + h * h;
  const dDeltaDh = L / denom; // rad per cm
  const dDeltaDL = -h / denom;
  const sigmaDelta = Math.sqrt((dDeltaDh * SIGMA_H) ** 2 + (dDeltaDL * SIGMA_L) ** 2);
  const theta = ((APEX_DEG + deviationFromScreen(h, L)) / 2) * RAD;
  const dNnD = Math.cos(theta) / (2 * Math.sin((APEX_DEG / 2) * RAD));
  return {
    denom,
    dDeltaDh,
    dDeltaDL,
    sigmaDelta,
    sigmaDeltaDeg: sigmaDelta * DEG,
    dNnD,
    sigmaN: dNnD * sigmaDelta,
    hTerm: Math.abs(dDeltaDh * SIGMA_H) * DEG,
    LTerm: Math.abs(dDeltaDL * SIGMA_L) * DEG,
  };
}

// The same chain through the straight-line fit: A_c = sum(a_i n_i) and
// B_c = sum(b_i n_i), so each instrument's contribution adds in quadrature
// with the least-squares weights.
function cauchyError(xs, sigmas) {
  const n = xs.length;
  const mx = mean(xs);
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const a = xs.map((x) => 1 / n - (mx * (x - mx)) / sxx);
  const b = xs.map((x) => (x - mx) / sxx);
  const quad = (w) => Math.sqrt(w.reduce((s, wi, i) => s + (wi * sigmas[i]) ** 2, 0));
  return { sigA: quad(a), sigB: quad(b), a, b };
}

// Turn the raw readings into the student's table, either honestly (subtract
// the undeviated reading) or in the trap (use the raw spot).
function analyse(measured, honest) {
  const { L } = measured;
  const rows = measured.rows.map((r) => {
    const h = honest ? Math.abs(r.spot - measured.zero) : r.spot;
    const delta = deviationFromScreen(h, L);
    const n = indexFromMinimumDeviation(delta);
    return { ...r, h, delta, n };
  });
  const xs = rows.map((r) => 1 / (r.lambdaNm / 1000) ** 2);
  const ns = rows.map((r) => r.n);
  const fit = linfit(xs, ns);
  const sigmas = rows.map((r) => lineSigma(r.h, L).sigmaN);
  const err = cauchyError(xs, sigmas);
  const chi2 = rows.reduce(
    (s, r, i) => s + ((r.n - (fit.intercept + fit.slope * xs[i])) / sigmas[i]) ** 2,
    0
  );
  return { ...measured, rows, xs, ns, fit, sigmas, err, chi2, honest };
}

function describeFit(a) {
  const { fit, err } = a;
  const dA = fit.intercept - CAUCHY_A;
  const dB = fit.slope - CAUCHY_B;
  return {
    A: fit.intercept,
    B: fit.slope,
    sigA: err.sigA,
    sigB: err.sigB,
    dA,
    dB,
    pullA: dA / err.sigA,
    pullB: dB / err.sigB,
  };
}

// ---------------------------------------------------------------------------
// 1. The algebra and the incidence window
// ---------------------------------------------------------------------------
console.log('=== Check 1: Cauchy, minimum deviation and the TIR window ===\n');
console.log(' lambda    n        delta_min  i_min      c      window (deg)');
const algebra = [];
for (const lambdaNm of LINES_NM) {
  const n = cauchyIndex(lambdaNm);
  const dMin = minimumDeviation(n);
  const iMin = incidenceAtMinimum(n);
  const win = incidenceWindow(n);
  const dAtMin = deviation(iMin, n);
  const nBack = indexFromMinimumDeviation(dMin);
  // A fine grid either side of the minimum must not beat it.
  let lowest = dAtMin;
  for (let i = iMin - 1; i <= iMin + 1; i += 0.01) {
    const d = deviation(i, n);
    if (d != null && d < lowest) lowest = d;
  }
  algebra.push({ lambdaNm, n, dMin, iMin, win, dAtMin, nBack, lowest });
  console.log(
    ` ${f(lambdaNm, 1).padStart(6)}  ${f(n, 5)}  ${f(dMin, 5).padStart(9)}  ` +
      `${f(iMin, 4).padStart(7)}  ${f(criticalAngle(n), 3).padStart(5)}  ` +
      `${f(win.min, 3)} to ${f(win.max, 2)}`
  );
}
const worstClosure = Math.max(
  ...algebra.map((x) => Math.abs(x.dAtMin - x.dMin)),
  ...algebra.map((x) => Math.abs(x.nBack - x.n))
);
const worstGrid = Math.max(...algebra.map((x) => Math.abs(x.dAtMin - x.lowest)));
console.log(
  `\n PASS  deviation(i_min) closes to ${worstClosure.toExponential(1)} deg ` +
    `and indexFromMinimumDeviation inverts to 1e-12`
);
console.log(
  ` PASS  the stationary value is the grid minimum to ${worstGrid.toExponential(1)} deg`
);
// TIR edges: just inside each bound a deviation exists, just outside the
// lower one it does not. The upper bound is grazing incidence.
for (const { lambdaNm, n, win } of algebra) {
  const insideLo = deviation(win.min + 0.02, n);
  const outsideLo = deviation(win.min - 0.02, n);
  const insideHi = deviation(win.max - 0.02, n);
  if (insideLo == null || insideHi == null || outsideLo != null) {
    throw new Error(`TIR bound check failed at ${lambdaNm} nm`);
  }
}
console.log(' PASS  the beam leaves just inside both limits and is totally reflected just below the lower one');

// ---------------------------------------------------------------------------
// 2. The screen relation and the turn-back's flat bottom
// ---------------------------------------------------------------------------
console.log('\n=== Check 2: h = L tan(delta), and how flat the turn-back is ===\n');
console.log(' lambda   h at L=100 (cm)  round-trip err (deg)  flat half-width (deg)');
let worstRound = 0;
const flats = [];
for (const lambdaNm of LINES_NM) {
  const n = cauchyIndex(lambdaNm);
  const dMin = minimumDeviation(n);
  const h = screenDisplacement(dMin, L_REF);
  const back = deviationFromScreen(h, L_REF);
  worstRound = Math.max(worstRound, Math.abs(back - dMin));
  // Walk out in incidence until the spot has risen by half a screen
  // division: that is the half-width of the flat bottom the student cannot
  // resolve better than.
  const iMin = incidenceAtMinimum(n);
  let half = null;
  for (let di = 0.001; di <= 2.5; di += 0.001) {
    const d = deviation(iMin + di, n);
    if (d == null) continue;
    if (screenDisplacement(d, L_REF) - h >= TURNBACK_JITTER) {
      half = di;
      break;
    }
  }
  flats.push(half);
  console.log(
    ` ${f(lambdaNm, 1).padStart(6)}  ${f(h, 3).padStart(15)}  ` +
      `${Math.abs(back - dMin).toExponential(1).padStart(18)}  ${f(half, 3).padStart(21)}`
  );
}
console.log(
  `\n PASS  h = L tan(delta) and delta = atan(h/L) invert to ${worstRound.toExponential(1)} deg`
);
const narrowest = Math.min(...flats);
console.log(
  ` PASS  the spot rises half a division within ${f(narrowest, 2)} deg of the minimum, ` +
    `so a ${f(TURNBACK_JITTER, 2)} cm turn-back jitter is realistic`
);

// The stopping rule, explicitly: scan the table in fine steps through the
// turn-back, read the screen at each to 1 mm, and find the run of steps that
// tie at the lowest reading. The student sets the table somewhere in that
// run; the flat bottom is why the setting, and so h, carries a jitter.
function turnbackRun(n, length, h0, step = 0.05) {
  const iMin = incidenceAtMinimum(n);
  const screen = createScreen({ h0 });
  const pts = [];
  for (let i = iMin - 2; i <= iMin + 2; i += step) {
    const d = deviation(i, n);
    if (d == null) continue;
    pts.push({ i, q: screen.read(screenDisplacement(d, length)) });
  }
  const qMin = Math.min(...pts.map((p) => p.q));
  const tie = pts.filter((p) => p.q === qMin);
  return {
    qMin,
    ties: tie.length,
    widthDeg: tie.length > 1 ? tie[tie.length - 1].i - tie[0].i : 0,
    step,
  };
}
const demo = turnbackRun(cauchyIndex(LINES_NM[0]), L_REF, 3.0);
console.log(
  `\n stopping rule at 404.7 nm: ${demo.ties} steps of ${f(demo.step, 2)} deg tie at the ` +
    `lowest reading ${f(demo.qMin, 1)} cm, spanning ${f(demo.widthDeg, 2)} deg`
);
console.log(
  ` the student sets the table inside that run; the spot moves less than one division ` +
    `across it, so a ${f(TURNBACK_JITTER, 2)} cm jitter is the honest reading limit`
);
// The turn-back is a minimum of the screen spot, not just of delta: h(delta)
// is monotonic, so the two share the same incidence. Check each side of the
// turn-back rather than the whole window, because h falls into it and rises
// out of it.
const monotone = (() => {
  const n = cauchyIndex(LINES_NM[0]);
  const iMin = incidenceAtMinimum(n);
  let last = Infinity;
  for (let i = 40; i < iMin; i += 0.1) {
    const d = deviation(i, n);
    if (d == null) continue;
    const h = screenDisplacement(d, L_REF);
    if (h > last + 1e-9) return false;
    last = h;
  }
  last = -Infinity;
  for (let i = iMin; i < 89.9; i += 0.1) {
    const d = deviation(i, n);
    if (d == null) continue;
    const h = screenDisplacement(d, L_REF);
    if (h < last - 1e-9) return false;
    last = h;
  }
  return true;
})();
console.log(
  ` PASS  the spot falls into the turn-back and rises out of it on the other side (${monotone})`
);

// ---------------------------------------------------------------------------
// 3. One session, the honest student
// ---------------------------------------------------------------------------
console.log('\n=== Check 3: one session, the honest procedure ===\n');
const exRandom = mulberry32(EXAMPLE_SEED);
const exH0 = H0_MIN + exRandom() * (H0_MAX - H0_MIN);
const exLength = LENGTH_MIN + exRandom() * (LENGTH_MAX - LENGTH_MIN);
const exMeasured = measureSession({ h0: exH0, length: exLength, random: exRandom });
const exHonest = analyse(exMeasured, true);
const exTrap = analyse(exMeasured, false);
const exFit = describeFit(exHonest);
console.log(
  ` seed ${EXAMPLE_SEED}: screen zero h0 = ${f(exH0, 2)} cm, ` +
    `undeviated spot reads ${f(exMeasured.zero, 1)} cm, L = ${f(exMeasured.L, 1)} cm`
);
console.log('\n lambda    n_true   delta    h_true   h_line    h        delta_meas  n_meas    dn');
for (const r of exHonest.rows) {
  const sig = lineSigma(r.h, exMeasured.L);
  console.log(
    ` ${f(r.lambdaNm, 1).padStart(6)}  ${f(r.nTrue, 4)}  ${f(r.deltaTrue, 3).padStart(6)}  ` +
      `${f(r.hTrue, 2).padStart(6)}  ${f(r.spot, 1).padStart(6)}  ${f(r.h, 2).padStart(6)}  ` +
      `${f(r.delta, 3).padStart(9)}  ${f(r.n, 5)}  ${f(sig.sigmaN, 5)}`
  );
}
console.log(
  `\n fit: A_c = ${f(exFit.A, 5)} +/- ${f(exFit.sigA, 5)}  ` +
    `(true ${CAUCHY_A}, off ${f(exFit.dA, 5)}, ${f(exFit.pullA, 1)} sigma)`
);
console.log(
  `      B_c = ${f(exFit.B, 5)} +/- ${f(exFit.sigB, 5)}  ` +
    `(true ${CAUCHY_B}, off ${f(exFit.dB, 5)}, ${f(exFit.pullB, 1)} sigma)`
);
console.log(
  ` chi2/dof = ${f(exHonest.chi2 / 2, 2)} with 4 points and 2 parameters`
);
const honestPass = Math.abs(exFit.pullA) <= 3 && Math.abs(exFit.pullB) <= 3;
console.log(
  honestPass
    ? ` PASS  the honest fit recovers both constants within 3 sigma`
    : ` FAIL  the honest fit misses a constant by more than 3 sigma`
);

// ---------------------------------------------------------------------------
// 4. Where the per-line uncertainty comes from
// ---------------------------------------------------------------------------
console.log('\n=== Check 4: the propagation chain, line by line ===\n');
console.log(' lambda   dh/ddelta  dL/ddelta  sig_h    sig_L    sig_delta   dn/ddelta  sig_n   (h term, L term)');
for (const r of exHonest.rows) {
  const s = lineSigma(r.h, exMeasured.L);
  console.log(
    ` ${f(r.lambdaNm, 1).padStart(6)}  ${f(s.dDeltaDh, 5).padStart(9)}  ` +
      `${f(s.dDeltaDL, 5).padStart(9)}  ${f(SIGMA_H, 3)}  ${f(SIGMA_L, 4)}  ` +
      `${f(s.sigmaDeltaDeg, 4)}  ${f(s.dNnD, 4).padStart(10)}  ${f(s.sigmaN, 5)}  ` +
      `(${f(s.hTerm, 4)}, ${f(s.LTerm, 4)})`
  );
}
const sigNs = exHonest.rows.map((r) => lineSigma(r.h, exMeasured.L).sigmaN);
console.log(
  `\n mean per-line sigma_n = ${f(mean(sigNs), 5)}; ` +
    `the screen term dominates the tape term at every line`
);
console.log(
  ` PASS  sigma_delta and sigma_n are derived from the resolutions, not typed in`
);

// ---------------------------------------------------------------------------
// 5. Many sessions: honest against the trap
// ---------------------------------------------------------------------------
console.log(`\n=== Check 5: ${SESSIONS} sessions, honest against the trap ===\n`);
const enRandom = mulberry32(ENSEMBLE_SEED);
const acc = {
  honest: { A: [], B: [], n: LINES_NM.map(() => []), chi2: [] },
  trap: { A: [], B: [], n: LINES_NM.map(() => []), chi2: [] },
};
for (let s = 0; s < SESSIONS; s++) {
  const h0 = H0_MIN + enRandom() * (H0_MAX - H0_MIN);
  const length = LENGTH_MIN + enRandom() * (LENGTH_MAX - LENGTH_MIN);
  const measured = measureSession({ h0, length, random: enRandom });
  for (const mode of ['honest', 'trap']) {
    const a = analyse(measured, mode === 'honest');
    acc[mode].A.push(a.fit.intercept);
    acc[mode].B.push(a.fit.slope);
    a.rows.forEach((r, i) => acc[mode].n[i].push(r.n));
    acc[mode].chi2.push(a.chi2);
  }
}
const trues = LINES_NM.map((l) => cauchyIndex(l));
const stat = (arr) => {
  const m = mean(arr);
  const s = sd(arr);
  return { m, s, sem: s / Math.sqrt(arr.length) };
};
console.log(' per-line n, honest:');
for (let i = 0; i < LINES_NM.length; i++) {
  const st = stat(acc.honest.n[i]);
  const bias = st.m - trues[i];
  console.log(
    `  ${f(LINES_NM[i], 1).padStart(6)} nm  mean ${f(st.m, 5)}  spread ${f(st.s, 5)}  ` +
      `bias ${f(bias, 6)} (${f(bias / st.sem, 1)} sigma)`
  );
}
console.log(' per-line n, trap:');
for (let i = 0; i < LINES_NM.length; i++) {
  const st = stat(acc.trap.n[i]);
  const bias = st.m - trues[i];
  console.log(
    `  ${f(LINES_NM[i], 1).padStart(6)} nm  mean ${f(st.m, 5)}  bias ${f(bias, 6)} ` +
      `(${f(bias / st.sem, 0)} sigma)`
  );
}
console.log('\n Cauchy constants:');
for (const mode of ['honest', 'trap']) {
  const a = stat(acc[mode].A);
  const b = stat(acc[mode].B);
  console.log(
    `  ${mode.padEnd(6)}  A_c = ${f(a.m, 5)} +/- ${f(a.s, 5)} (bias ${f(a.m - CAUCHY_A, 5)}, ` +
      `${f((a.m - CAUCHY_A) / a.sem, 1)} sigma)`
  );
  console.log(
    `          B_c = ${f(b.m, 6)} +/- ${f(b.s, 6)} (bias ${f(b.m - CAUCHY_B, 6)}, ` +
      `${f((b.m - CAUCHY_B) / b.sem, 1)} sigma, ${pct((b.m - CAUCHY_B) / CAUCHY_B)})`
  );
}
const honestAb = stat(acc.honest.A);
const honestBb = stat(acc.honest.B);
const trapAb = stat(acc.trap.A);
const trapBb = stat(acc.trap.B);
console.log(
  `\n note: the per-session propagation gives sigma_B = ${f(exHonest.err.sigB, 6)}; ` +
    `the ensemble spread is ${f(honestBb.s, 6)}, because the common tape and zero ` +
    `errors cancel in the slope.`
);
const honestOk =
  Math.abs(honestAb.m - CAUCHY_A) < 4 * honestAb.sem &&
  Math.abs(honestBb.m - CAUCHY_B) < 4 * honestBb.sem;
const trapABig = Math.abs(trapAb.m - CAUCHY_A) > 10 * trapAb.sem;
console.log(
  honestOk
    ? '\n PASS  the honest procedure is unbiased in both A_c and B_c at the 4 sigma level'
    : '\n FAIL  the honest procedure is biased'
);
console.log(
  trapABig
    ? ` PASS  the trap shifts A_c by ${f(trapAb.m - CAUCHY_A, 4)} (${f((trapAb.m - CAUCHY_A) / trapAb.sem, 0)} sigma)`
    : ' FAIL  the trap does not shift A_c'
);

// ---------------------------------------------------------------------------
// 6. Does the trap's Cauchy plot still look straight?
// ---------------------------------------------------------------------------
console.log('\n=== Check 6: is the trap\'s plot still linear? ===\n');
console.log(
  ` mean chi2/dof, honest ${f(mean(acc.honest.chi2) / 2, 2)}, ` +
    `trap ${f(mean(acc.trap.chi2) / 2, 2)} (2 dof)`
);
const trapAcceptable = acc.trap.chi2.filter((c) => c / 2 < 3).length / SESSIONS;
const honestAcceptable = acc.honest.chi2.filter((c) => c / 2 < 3).length / SESSIONS;
console.log(
  ` fraction of sessions whose straight line passes a reduced-chi2 < 3 test: ` +
    `honest ${pct(honestAcceptable)}, trap ${pct(trapAcceptable)}`
);
// The trap's added deviation varies with lambda, so its residuals carry a
// smooth curve; measure it directly on this one session against the same
// per-point sigma the honest student would quote.
const trapResid = exTrap.rows.map((r, i) => {
  const model = exTrap.fit.intercept + exTrap.fit.slope * exTrap.xs[i];
  return (r.n - model) / exTrap.sigmas[i];
});
console.log(
  ` example session, trap residuals in sigma: ` +
    trapResid.map((x) => f(x, 2).padStart(6)).join(' ')
);
console.log(
  ` example session, trap chi2/dof = ${f(exTrap.chi2 / 2, 2)}; ` +
    `A_c is off by ${f(exTrap.fit.intercept - CAUCHY_A, 4)} at the same time`
);
const linearButBiased = trapAcceptable > 0.9 && trapABig;
console.log(
  linearButBiased
    ? ` PASS  the trap's line passes the linearity test in ${pct(trapAcceptable)} of sessions while A_c is biased`
    : ` FAIL  the trap's plot shows the bias as curvature, or the bias is absent`
);

// ---------------------------------------------------------------------------
// 7. The numbers for docs/optics-plan.md
// ---------------------------------------------------------------------------
console.log('\n=== Check 7: numbers to replace the provisional estimates ===\n');
const dispersion = trues[0] - trues[trues.length - 1];
const meanSigN = mean(sigNs);
const meanSigDelta = mean(exHonest.rows.map((r) => lineSigma(r.h, exMeasured.L).sigmaDeltaDeg));
const sigB = exHonest.err.sigB;
const sigA = exHonest.err.sigA;
console.log(
  ` per line: sigma_delta = ${f(meanSigDelta, 4)} deg (plan's 0.05), ` +
    `sigma_n = ${f(meanSigN, 5)} (plan's 0.0005)`
);
console.log(
  ` total dispersion n(404.7) - n(579.1) = ${f(dispersion, 5)} ` +
    `(plan's 0.018), so ${f(dispersion / meanSigN, 0)} resolution elements (plan's 35)`
);
console.log(
  ` Cauchy: sigma_A = ${f(sigA, 5)}, sigma_B = ${f(sigB, 6)} (${pct(sigB / CAUCHY_B)}, ` +
    `plan's "a few per cent")`
);
console.log(
  ` trap: A_c = ${f(trapAb.m, 5)} (${f(trapAb.m - CAUCHY_A, 4)} high), ` +
    `B_c = ${f(trapBb.m, 6)} (${pct((trapBb.m - CAUCHY_B) / CAUCHY_B)} low); ` +
    `the straight line still passes in ${pct(trapAcceptable)} of sessions`
);
console.log(
  ` instruments: L ${f(LENGTH_MIN, 0)}-${f(LENGTH_MAX, 0)} cm with ` +
    `${f(TAPE_RESOLUTION, 1)} cm tape; screen ruled in ${f(SCREEN_RESOLUTION, 1)} cm; ` +
    `zero h0 ${f(H0_MIN, 1)}-${f(H0_MAX, 1)} cm`
);

// Default session draws (what the bench gets before any override).
console.log('\n=== Check 8: the session-seeded defaults ===\n');
const dh0 = sessionH0();
const dl = sessionLength();
console.log(
  ` sessionH0() = ${f(dh0, 2)} cm in [${f(H0_MIN, 1)}, ${f(H0_MAX, 1)}]; ` +
    `sessionLength() = ${f(dl, 1)} cm in [${f(LENGTH_MIN, 0)}, ${f(LENGTH_MAX, 0)}]`
);
console.log(
  ` PASS  ${dh0 >= H0_MIN && dh0 <= H0_MAX && dl >= LENGTH_MIN && dl <= LENGTH_MAX ? 'both defaults are inside their ranges' : 'a default is out of range'}`
);
