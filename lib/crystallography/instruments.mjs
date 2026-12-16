// The crystallography bench's instruments. Each takes a true value and
// returns what the instrument displays, through quantize, as the other optics
// benches do. The tape's length, the beam centre on the graph paper and the
// photodiode's dark current are session-seeded and can be overridden, which
// is how the verify script sweeps them.
//
// The screen is a 30 cm square of 1 mm graph paper, read to the nearest
// millimetre (0.1 cm) with the press-and-hold magnifier. Its printed (0, 0)
// is at the paper's centre; the beam lands 1.5-3.5 cm away in each
// coordinate. Removing the slide finds that spot: it is the meter's h = 0
// peak, and it is the origin a one-sided reading would otherwise mistake for
// the printed zero.
//
// The photodiode meter reads photocurrent in nA with a 0.1 nA display. Its
// reading is dark + photocurrent(intensity), where the dark current is what
// it shows with the laser blocked or the head off the spot. The student can
// measure it, but nothing on the bench labels it as a zero: the trap is to
// use the raw peak readings.
import { SCAN_ORDERS } from './model.mjs';
import { sessionRandom, sessionUniform } from '../instruments/rng.js';
import { quantize } from '../instruments/reading.js';

// The graph paper's minor grid is 1 mm; the tape's smallest division is also
// 1 mm. Both are read to one division in this simulation.
export const SCREEN_RESOLUTION = 0.1; // cm
export const TAPE_RESOLUTION = 0.1; // cm
export const METER_RESOLUTION = 0.1; // nA

// Photocurrent at the centre of the pattern (I = 1). The dark current is a
// few per cent of this, so forgetting it shifts the ratio measurably without
// drowning the smaller peaks.
export const PHOTOCURRENT_NA = 120.0;

// The beam centre's distance from the printed origin, in each coordinate.
export const CENTER_MIN = 1.5; // cm
export const CENTER_MAX = 3.5;
export const LENGTH_MIN = 50.0; // cm, grating to screen
export const LENGTH_MAX = 80.0;
export const DARK_MIN = 2.0; // nA
export const DARK_MAX = 8.0;

// Stable for the session, like every session systematic on the site.
export function sessionLength() {
  return sessionUniform(
    'crystallography-screen-distance',
    LENGTH_MIN,
    LENGTH_MAX
  );
}

// The beam centre is somewhere in a 3.5 cm-radius square around the printed
// origin. The sign does not matter to the physics, but a student who assumes
// the origin is the beam centre needs both coordinates to be taken seriously.
export function sessionBeamCenter() {
  const xSign = sessionRandom('crystallography-centre-x-sign') < 0.5 ? -1 : 1;
  const ySign = sessionRandom('crystallography-centre-y-sign') < 0.5 ? -1 : 1;
  const x = sessionUniform('crystallography-centre-x', CENTER_MIN, CENTER_MAX);
  const y = sessionUniform('crystallography-centre-y', CENTER_MIN, CENTER_MAX);
  return { x0: xSign * x, y0: ySign * y };
}

export function sessionDark() {
  return sessionUniform('crystallography-dark-current', DARK_MIN, DARK_MAX);
}

// The graph-paper screen. read(x, y) is the coordinate the student writes
// down, to the nearest millimetre in each direction. readBeamCenter() is the
// same reading at the undeviated spot, used with the slide removed.
export function createScreen({ x0, y0 } = {}) {
  const seeded =
    x0 === undefined || y0 === undefined ? sessionBeamCenter() : null;
  const cx = x0 ?? seeded.x0;
  const cy = y0 ?? seeded.y0;
  return {
    x0: cx,
    y0: cy,
    read(x, y) {
      return {
        x: quantize(x, SCREEN_RESOLUTION),
        y: quantize(y, SCREEN_RESOLUTION),
      };
    },
    readBeamCenter() {
      return this.read(cx, cy);
    },
  };
}

// The tape: one reading per session, the grating-to-screen distance.
export function createTape({ length = sessionLength() } = {}) {
  return {
    length,
    read() {
      return quantize(length, TAPE_RESOLUTION);
    },
  };
}

// The photodiode meter. read(intensity) puts the head on a peak and returns
// the displayed photocurrent, including the dark current; readDark() is the
// laser blocked or the head off the spot. Both go through the 0.1 nA display.
export function createMeter({
  dark = sessionDark(),
  photocurrentNa = PHOTOCURRENT_NA,
} = {}) {
  return {
    dark,
    photocurrentNa,
    read(intensity) {
      return quantize(
        dark + photocurrentNa * Math.max(intensity, 0),
        METER_RESOLUTION
      );
    },
    readDark() {
      return quantize(dark, METER_RESOLUTION);
    },
    // The photocurrent alone, before the dark is added. Not displayed; the
    // verify script uses it to show the trap's size.
    signal(intensity) {
      return photocurrentNa * Math.max(intensity, 0);
    },
  };
}

// The slide toggle. Inserted, the crystal is in the beam and the diffraction
// orders appear. Removed, only the undeviated beam reaches the screen, which
// is how the beam centre and the meter's h = 0 position are found.
export const SLIDE_IN = 'SLIDE: IN';
export const SLIDE_REMOVED = 'SLIDE: REMOVED';

export function createSlide({ inserted = true } = {}) {
  let inBeam = Boolean(inserted);
  return {
    get inserted() {
      return inBeam;
    },
    get label() {
      return inBeam ? SLIDE_IN : SLIDE_REMOVED;
    },
    toggle() {
      inBeam = !inBeam;
      return inBeam;
    },
    set(value) {
      inBeam = Boolean(value);
      return inBeam;
    },
    // The orders the screen can show: the central beam only when the slide is
    // out, the scan orders as well when it is in.
    orders() {
      return inBeam ? [0, ...SCAN_ORDERS] : [0];
    },
  };
}
