// The disk bench's instruments. Each takes a true value and returns what
// the instrument displays, through quantize, as the microwave bench's do.
// The rim scale's session zero is drawn once per session through
// sessionUniform and can be overridden, which is how the verify script
// sweeps it.
import { sessionRandom, sessionUniform } from '../instruments/rng.js';
import { quantize } from '../instruments/reading.js';

export const RIM_DIVISION = 1; // degrees
export const RIM_RESOLUTION = 0.5; // read to half a division
// Never under 0.5 deg: from there up Part A and Part B disagree by 2 sigma
// or more in essentially every session, and the disagreement is what sends a
// student to the zero check (docs/optics-plan.md). At -0.3 deg 29% of
// sessions fall short of 2 sigma (scripts/disk-verify.mjs, check 7).
export const RIM_ZERO_MIN = 0.5; // degrees, either sign
export const RIM_ZERO_MAX = 1.0;

export const SCREEN_RESOLUTION = 0.5; // degrees, so a reading good to ±0.25. A millimetre rule at
// 50 cm reads delta to about 0.1 deg, so this is conservative.

function sessionRimZero() {
  const sign = sessionRandom('disk-rim-zero-sign') < 0.5 ? -1 : 1;
  return sign * sessionUniform('disk-rim-zero-deg', RIM_ZERO_MIN, RIM_ZERO_MAX);
}

// The graduated rim. Its printed 0 sits zeroDeg off the beam's axis, so
// every position reads zeroDeg high (mod 360). Found by a direct check:
// with no disk mounted the undeviated beam crosses the rim where the scale
// should read 0, so read(0) is the offset, to the rim's half degree. Part A
// carries it; Part B cancels it, since Part B uses only differences of
// positions.
export function createRimScale({ zeroDeg = sessionRimZero() } = {}) {
  return {
    zeroDeg,
    read(trueDeg) {
      const shown = quantize(trueDeg + zeroDeg, RIM_RESOLUTION);
      return ((shown % 360) + 360) % 360;
    },
  };
}

// The remote screen, calibrated in deviation (IPhO's convention, see
// lib/disk/model.mjs). No zero error: it is not the instrument this
// experiment's systematic lives on.
export function createScreen() {
  return {
    read(trueDeviationDeg) {
      return quantize(trueDeviationDeg, SCREEN_RESOLUTION);
    },
  };
}
