// The dispersion bench's instruments. Each takes a true value and returns
// what the instrument displays, through quantize, as the disk bench's do.
// The screen's printed zero is offset from the undeviated beam by a
// session-seeded h0, found only by removing the prism; L is a session-seeded
// distance read with the tape. Both can be overridden, which is how the
// verify script sweeps them.
import { sessionUniform } from '../instruments/rng.js';
import { quantize } from '../instruments/reading.js';

// The screen is ruled in millimetres; the tape's smallest division is 1 mm.
export const SCREEN_RESOLUTION = 0.1; // cm
export const TAPE_RESOLUTION = 0.1; // cm

// The printed zero sits this far from the undeviated beam. The sign does not
// matter, since the student subtracts; what matters is that it is there and
// that nothing says so. The trap is never removing the prism to find it.
export const H0_MIN = 1.5; // cm
export const H0_MAX = 4.0;
export const LENGTH_MIN = 85.0; // cm, prism to screen
// The rule on the screen runs 0-140 cm with the undeviated spot h0 below its
// zero, so the longest useful arm is bounded by the worst line's turn-back:
// 404.7 deg at 112 cm is 133.3 cm from the beam, and h0 may add 4 more. At
// 115 cm the spot would fall past the rule's last division.
export const LENGTH_MAX = 112.0;

// Within the flat bottom of the turn-back the spot moves less than half a
// screen division, so the setting is uncertain by that much. The verify
// script's check 2 measures the flat bottom against this number.
export const TURNBACK_JITTER = SCREEN_RESOLUTION / 2; // cm

// Stable for the session, like every session systematic on the site.
export function sessionH0() {
  return sessionUniform('prism-screen-zero', H0_MIN, H0_MAX);
}

export function sessionLength() {
  return sessionUniform('prism-screen-distance', LENGTH_MIN, LENGTH_MAX);
}

// The screen: read(truePosition) is the number printed at a spot whose true
// transverse position is truePosition, measured from the table axis. The
// undeviated beam (true position 0) therefore reads h0, and a deviated spot
// at true position h reads h0 + h.
export function createScreen({ h0 = sessionH0() } = {}) {
  return {
    h0,
    read(truePosition) {
      return quantize(truePosition + h0, SCREEN_RESOLUTION);
    },
    // The reading at the turn-back. trueMin is the spot's true position at
    // the minimum; within the flat bottom the student cannot place it better
    // than half a division, so the setting is jittered by that much before
    // the rule is read. random() is a U(0, 1) draw.
    readTurnback(trueMin, random) {
      const jitter = (2 * random() - 1) * TURNBACK_JITTER;
      return quantize(trueMin + jitter + h0, SCREEN_RESOLUTION);
    },
  };
}

// The tape: one reading per session, the prism-to-screen distance.
export function createTape({ length = sessionLength() } = {}) {
  return {
    length,
    read() {
      return quantize(length, TAPE_RESOLUTION);
    },
  };
}
