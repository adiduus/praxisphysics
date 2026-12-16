// Ground-truth model for the Introduction to Crystallography bench: a 1D
// crystal (a diffraction grating) in front of a red diode laser, with a
// graph-paper screen and a photodiode meter. Lengths in cm on the bench,
// wavelengths in nm unless a name says um, angles in degrees where named.
// Plain ESM, so the verify script and a later bench read it under Node and in
// the browser exactly the same way.
//
// The crystal is a 1D grating of period a and slit width b. A plane wave of
// wavelength lambda leaves at the grating maxima
//
//   a sin(theta_h) = h lambda,        x_h = x_0 + L tan(theta_h),
//
// where L is the grating-to-screen distance and (x_0, y_0) is where the
// undeviated beam lands on the graph paper. The beam centre is not the
// printed origin: the student finds it by removing the slide. The Fraunhofer
// envelope at the h-th maximum is
//
//   I(h) = I_0 sinc^2(pi h b / a),   sinc(u) = sin(u) / u.
//
// The bench uses a = 25.0 um and b = 7.2 um, so a/b = 3.4722... is not an
// integer. There is no exactly missing order to count: the envelope has a
// deep minimum near h = 7 but never reaches zero. The ratio of the first two
// peaks therefore carries the slit-width information:
//
//   I(1) / I(0) = sinc^2(pi b / a) = sinc^2(pi / (a/b)),
//
// and inverting that monotonic relation gives a/b. This is the second
// measurement the bench asks for, and it is why the slit width is not a
// round fraction of the period.
//
// Three procedure traps are modelled by the verify script:
//   - ignoring the photodiode's dark current, which adds the same signal to
//     every peak and pulls the ratio (and so a/b) high;
//   - using the graph-paper origin instead of the beam centre found by
//     removing the slide, which biases the period if only one side is read;
//   - using sin(theta) = x / L at the outer orders, where tan and sin differ.

// Given, not measured: the laser's wavelength and the crystal's dimensions.
export const LAMBDA_NM = 630.0;
export const LAMBDA_UM = LAMBDA_NM / 1000;
export const GRATING_PERIOD_UM = 25.0;
export const SLIT_WIDTH_UM = 7.2;
export const PERIOD_RATIO = GRATING_PERIOD_UM / SLIT_WIDTH_UM; // 3.4722...

// The graph paper is 30 cm square, its printed (0, 0) at the centre. The beam
// centre is 1.5-3.5 cm away in each coordinate, and the paper must hold the
// scanned orders on both sides of it.
export const SCREEN_WIDTH_CM = 30.0;
export const SCREEN_HEIGHT_CM = 30.0;
export const SCREEN_HALF_WIDTH_CM = SCREEN_WIDTH_CM / 2;
export const SCREEN_HALF_HEIGHT_CM = SCREEN_HEIGHT_CM / 2;

// The position scan uses the first five orders: they are the only orders that
// both clear the visibility threshold and stay on the paper at every session's
// arm. At the longest arm (80 cm) the sixth order would need 12.2 cm from the
// beam centre, and a 3.5 cm offset puts it beyond the 15 cm half-width. The
// seventh order is the near-missing one; orders 8 and 9 are bright enough
// again but only fit at short arms.
export const SCAN_ORDERS = [1, 2, 3, 4, 5];

// A peak is "visible" for the meter if its intensity is at least this
// fraction of the central peak. The seventh order, at 6.3e-5, is far below.
export const VISIBLE_FRACTION = 0.01;

const DEG = 180 / Math.PI;

// sinc(u), with the removable singularity at 0 taken as 1. u in radians.
export function sinc(u) {
  return u === 0 ? 1 : Math.sin(u) / u;
}

export function sincSquared(u) {
  return sinc(u) ** 2;
}

// The highest order that has a real angle: floor(a / lambda). With the values
// above this is 39, far beyond the paper; the useful orders are much lower.
export function maxOrder(periodUm = GRATING_PERIOD_UM, lambdaUm = LAMBDA_UM) {
  return Math.floor(periodUm / lambdaUm);
}

// sin(theta_h) at the h-th grating maximum. |h| must not exceed maxOrder.
export function orderSine(
  h,
  lambdaUm = LAMBDA_UM,
  periodUm = GRATING_PERIOD_UM
) {
  return (h * lambdaUm) / periodUm;
}

export function orderAngleDeg(
  h,
  lambdaUm = LAMBDA_UM,
  periodUm = GRATING_PERIOD_UM
) {
  return Math.asin(orderSine(h, lambdaUm, periodUm)) * DEG;
}

// tan(theta_h), which is what the screen distance actually measures. Kept
// separate from sin so the small-angle trap can be modelled explicitly.
export function orderTangent(
  h,
  lambdaUm = LAMBDA_UM,
  periodUm = GRATING_PERIOD_UM
) {
  const s = orderSine(h, lambdaUm, periodUm);
  return s / Math.sqrt(1 - s * s);
}

// True x on the graph paper of order h. y is simply the beam-centre y_0: the
// grating disperses along one direction only.
export function spotX(
  h,
  L,
  x0 = 0,
  lambdaUm = LAMBDA_UM,
  periodUm = GRATING_PERIOD_UM
) {
  return x0 + L * orderTangent(h, lambdaUm, periodUm);
}

// I(h) / I(0) at a grating maximum, from the single-slit envelope. The
// interference factor is 1 at every maximum, so only the sinc^2 remains.
export function intensity(
  h,
  slitUm = SLIT_WIDTH_UM,
  periodUm = GRATING_PERIOD_UM
) {
  return sincSquared((Math.PI * h * slitUm) / periodUm);
}

// The measured intensity ratio I(1)/I(0) predicted by a period/slit ratio r.
export function ratioFromPeriodRatio(r) {
  return sincSquared(Math.PI / r);
}

// Invert I(1)/I(0) = sinc^2(pi/r) for r = a/b. The right side is monotonic
// for r > 1 (the physical branch: b < a), rising from 0 at r = 1 to 1 as
// r -> infinity. Bisection is plenty for a 3-significant-figure ratio and
// cannot wander onto the wrong branch. Null for an impossible ratio.
export function periodRatioFromIntensityRatio(y) {
  if (!(y > 0 && y <= 1)) return null;
  if (y === 1) return Infinity;
  let lo = 1;
  let hi = 1e6;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (ratioFromPeriodRatio(mid) > y) hi = mid;
    else lo = mid;
  }
  const r = (lo + hi) / 2;
  return Number.isFinite(r) ? r : null;
}

// The derivative of the ratio with respect to r, for the ratio's error
// propagation. Central difference; the relation is smooth on the branch.
export function intensityRatioDerivative(r, step = 1e-4) {
  return (
    (ratioFromPeriodRatio(r + step) - ratioFromPeriodRatio(r - step)) /
    (2 * step)
  );
}

// The small-angle error at order h: the fractional difference between
// tan(theta) (what x/L gives) and sin(theta) (what the grating equation
// needs). Used by the verify script to show why the outer orders matter.
export function smallAngleError(
  h,
  lambdaUm = LAMBDA_UM,
  periodUm = GRATING_PERIOD_UM
) {
  const sine = orderSine(h, lambdaUm, periodUm);
  const tangent = orderTangent(h, lambdaUm, periodUm);
  return { tangent, relative: (tangent - sine) / sine };
}
