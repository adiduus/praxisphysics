// Ground-truth model for the dispersion experiment (docs/optics-plan.md,
// Experiment 2). Angles in degrees, lengths in cm, wavelengths in nm unless a
// name says otherwise. Plain ESM, so the verify and worked-example scripts
// read it under Node exactly as the bench will.
//
// A collimated beam enters a 60.00 deg prism at incidence i. It refracts to
// r1 = asin(sin i / n), crosses to the second face at r2 = A - r1, and leaves
// at i2 = asin(n sin r2). The deviation is d = i + i2 - A. If r2 reaches the
// critical angle the second face reflects the beam totally and no spot
// reaches the screen; that sets the usable incidence window.
//
// At minimum deviation i = i2 and d is stationary, so d_min depends only on n
// and A:
//   n = sin((A + d_min)/2) / sin(A/2).
// The bench never reads an angle. It measures d from two lengths: the spot's
// displacement h from the undeviated spot, and the prism-to-screen distance
// L, with d = atan(h/L). The prism is centred on the table's rotation axis
// and the beam passes through that axis. At minimum deviation the ray inside
// the prism runs parallel to the base and the incident and emergent rays are
// mirror images about the apex bisector, so the emergent ray's line also
// passes through the axis: h = L tan d exactly at the point the student
// reads (the tan/atan round trip is scripts/prism-verify.mjs, check 2). Off
// the minimum the finite prism shifts the exit point and the relation is only
// approximate, but the student reads at the turn-back, not off it.

// Given, not measured: measuring the apex needs an angular scale this bench
// does not have.
export const APEX_DEG = 60.0;

// Dense flint. Two-term Cauchy in wavelength (um): n = A + B / lambda^2.
export const CAUCHY_A = 1.598;
export const CAUCHY_B = 0.00654; // um^2

// Mercury, the four lines the lamp can switch between.
export const LINES_NM = [404.7, 435.8, 546.1, 579.1];

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

// Cauchy's two-term dispersion law. Wavelength in nm, B in um^2.
export function cauchyIndex(lambdaNm, A = CAUCHY_A, B = CAUCHY_B) {
  const um = lambdaNm / 1000;
  return A + B / (um * um);
}

// Critical angle at a glass-air face, degrees.
export function criticalAngle(n) {
  return Math.asin(1 / n) * DEG;
}

// Refraction angle for incidence i, degrees.
export function refraction(iDeg, n) {
  return Math.asin(Math.sin(iDeg * RAD) / n) * DEG;
}

// Deviation of the emergent beam at incidence i, degrees, or null when the
// second face totally reflects it. Incidence must be inside (0, 90).
export function deviation(iDeg, n, A = APEX_DEG) {
  if (!(iDeg > 0 && iDeg < 90)) return null;
  const r1 = refraction(iDeg, n);
  const r2 = A - r1;
  if (r2 >= criticalAngle(n)) return null; // TIR at the second face
  const i2 = Math.asin(n * Math.sin(r2 * RAD)) * DEG;
  return iDeg + i2 - A;
}

// The incidence where the deviation is stationary (minimum deviation):
// r1 = r2 = A/2, so sin i = n sin(A/2). Also the symmetry axis of the
// deviation curve, because at the minimum i = i2.
export function incidenceAtMinimum(n, A = APEX_DEG) {
  return Math.asin(n * Math.sin((A / 2) * RAD)) * DEG;
}

// The minimum deviation itself, degrees.
export function minimumDeviation(n, A = APEX_DEG) {
  return 2 * incidenceAtMinimum(n, A) - A;
}

// n from the minimum deviation. Inverts the relation above.
export function indexFromMinimumDeviation(deltaDeg, A = APEX_DEG) {
  return Math.sin(((A + deltaDeg) / 2) * RAD) / Math.sin((A / 2) * RAD);
}

// The incidence window in which the beam leaves the second face rather than
// being totally internally reflected. r1 must stay between A - c and c, the
// two faces' critical-angle limits. Outside it deviation() returns null.
export function incidenceWindow(n, A = APEX_DEG) {
  const c = criticalAngle(n);
  const r1Lo = Math.max(0, A - c);
  const r1Hi = Math.min(c, A);
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  return {
    min: Math.asin(clamp(n * Math.sin(r1Lo * RAD))) * DEG,
    max: Math.asin(clamp(n * Math.sin(r1Hi * RAD))) * DEG,
  };
}

// The spot's displacement on the screen, cm, for a deviation and a
// prism-to-screen distance L, cm. The screen is perpendicular to the
// undeviated beam and the undeviated spot is the origin.
export function screenDisplacement(deltaDeg, L) {
  return L * Math.tan(deltaDeg * RAD);
}

// The deviation read back from two lengths: d = atan(h/L), degrees.
export function deviationFromScreen(h, L) {
  return Math.atan(h / L) * DEG;
}
