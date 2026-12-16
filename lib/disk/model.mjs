// Ground-truth model for Experiment 1's glass disk (docs/optics-plan.md).
// Angles in degrees, lengths in cm. Plain ESM, so the verify and
// worked-example scripts read it under Node exactly as the bench will.
//
// A beam enters the disk at incidence alpha, refracts to beta, and every
// chord inside a circle meets the rim at that same beta. Each internal
// reflection therefore advances the impact point around the rim by
// gamma = 180 - 2*beta. Beta is below the critical angle, so nothing is
// totally internally reflected: most of the light leaves at every impact and
// the reflected fraction carries on to the next. The spots therefore dim by
// that fraction each time (scripts/disk-verify.mjs, check 10).

// Dense flint, deliberately not the block's glass, so Part B's answer can't
// be copied from Part A. R only sets the beam offset for a given alpha.
export const DISK_N = 1.62;
export const DISK_R = 6.0;

const RAD = Math.PI / 180;

// Snell at the entry face: sin(alpha) = n sin(beta).
export function refraction(alphaDeg, n = DISK_N) {
  return Math.asin(Math.sin(alphaDeg * RAD) / n) / RAD;
}

// The beam's distance from the disk's centre that gives incidence alpha:
// sin(alpha) = b / R. This is how the bench sets alpha, since a circle
// can't be rotated into a different configuration.
export function beamOffset(alphaDeg, R = DISK_R) {
  return R * Math.sin(alphaDeg * RAD);
}

// Deviation of the beam leaving at the N-th spot, in IPhO's convention:
// delta = 2*alpha + (N - 1)*(180 - 2*beta). That is the textbook deviation
// for N - 2 internal reflections, 2(alpha - beta) + (N - 2)(180 - 2*beta),
// plus a constant 180 deg. Kept in their form because Part B
// differentiates it, and the constant doesn't move the minimum.
export function deviation(alphaDeg, N, n = DISK_N) {
  const beta = refraction(alphaDeg, n);
  return 2 * alphaDeg + (N - 1) * (180 - 2 * beta);
}

// The incidence at which deviation(alpha, N) is stationary:
// (N - 1) cos(alpha) = n cos(beta). With Snell this gives
// sin^2(alpha) = ((N-1)^2 - n^2) / ((N-1)^2 - 1), so a minimum exists only
// when N - 1 > n: N = 3 and up for this glass. Null otherwise.
export function alphaAtMinimum(N, n = DISK_N) {
  const k2 = (N - 1) ** 2;
  const s2 = (k2 - n * n) / (k2 - 1);
  return s2 > 0 && s2 < 1 ? Math.asin(Math.sqrt(s2)) / RAD : null;
}

// n from beta alone, at the minimum of deviation for spot N: combining
// sin(alpha) = n sin(beta) with (N - 1) cos(alpha) = n cos(beta) eliminates
// alpha. This is why Part B never has to read the incidence angle.
export function indexFromBeta(betaDeg, N) {
  const s = Math.sin(betaDeg * RAD);
  const c = Math.cos(betaDeg * RAD);
  return 1 / Math.sqrt(s * s + (c * c) / (N - 1) ** 2);
}

// Internal reflectance at the rim, unpolarised: the fraction of the beam
// turned back into the glass at each encounter. The spot at k = 0 is lit by
// (1 - R) of the beam and each later one by (1 - R) R^k, so the row falls by
// R each time (scripts/disk-verify.mjs, check 10). Beta is below the critical
// angle for this glass, so this never reaches 1 and the beam always carries
// on to the next encounter.
export function internalReflectance(betaDeg, n = DISK_N) {
  const b = betaDeg * RAD;
  const ci = Math.cos(b);
  const st = n * Math.sin(b);
  if (st >= 1) return 1; // at or past critical: total internal reflection
  const ct = Math.sqrt(1 - st * st);
  const rs = (n * ci - ct) / (n * ci + ct);
  const rp = (ci - n * ct) / (ci + n * ct);
  return (rs * rs + rp * rp) / 2;
}

// Angular positions of the impact points k = 0..kMax around the rim,
// alpha + k*gamma mod 360, measured from the point where the beam's axis
// would meet the rim (so the entry point, k = 0, sits at alpha). gamma
// depends only on beta, so N doesn't change the positions; it is taken so
// callers pass the configuration they are reading.
export function impactPositions(alphaDeg, N, kMax, n = DISK_N) {
  const gamma = 180 - 2 * refraction(alphaDeg, n);
  const out = [];
  for (let k = 0; k <= kMax; k++) out.push((((alphaDeg + k * gamma) % 360) + 360) % 360);
  return out;
}
