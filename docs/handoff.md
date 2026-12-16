# Praxis Physics — handoff

For whoever picks this up next. Read this, then `docs/conventions.md`, before
changing anything.

## What the project is

A free interactive physics site for olympiad students: simulated experiments
where a student takes their own readings, tabulates them, plots them and
reports a value with an honest uncertainty. Nothing is computed for them. The
task says what to produce, the bench explains its own controls, the guide
teaches the method.

Next.js 15 App Router, React 19, plain JavaScript, no CSS framework. All styles
live in `app/globals.css`. Repo `adiduus/praxisphysics`, working tree
`D:\praxis\praxis`.

## The five rules that matter

**1. Never run git.** Not `add`, `commit`, `push`, branches or PRs. Fahim does
all version control himself in a separate terminal. Write files, run scripts,
run the dev server — that is the whole remit.

**2. Numbers in the guide come from scripts, never from hand calculation.**
Every figure quoted in a worked example, every coordinate in a figure, every
value in a plan document traces to `scripts/*-verify.mjs` or
`scripts/worked-example-*.mjs`. If a number needs changing, change the script
and regenerate. `docs/conventions.md` states this; it is the rule most easily
broken by accident.

**3. A verify script must model the procedure the task actually asks for, not a
more careful one.** `microwave-verify.mjs` once subtracted a zero reading the
worked example never takes. It passed every check while the bench gave a wrong
answer in two sessions out of three. A verification that models a better
student than the guide teaches verifies nothing.

**4. Measure before redesigning.** Every layout problem in this project was
fixed by measuring first. The pinned apparatus hid instrument panels for two
months because the only check asked whether a panel *appeared*, never whether
it stayed visible while scrolling. Related: a check that asks whether something
is visible will pass while the page is unusable. Ask whether the thing the
student is told to do is still possible.

**5. The audits need a running server.** Two terminals:

```
npm run start -- -p 3123          # terminal 2, leave running
node scripts/layout-audit.mjs     # terminal 1
node scripts/walkthrough-audit.mjs
```

Without the server they fail with `SecurityError: Failed to read the
'localStorage' property`, which looks like a code bug and is not one. Run both
after any layout change and compare against the tracked baselines.

## Where the authority lives

| file | what it decides |
|---|---|
| `docs/conventions.md` | design rules, palette and its exceptions, the three tiers of how much an experiment tells a student, instrument systematics, audit cadence |
| `docs/optics-plan.md` | the three optics experiments, every number sourced to a script |
| `docs/microwave-bench.md` | the microwave bench, with an "as built" section |
| `scripts/*-verify.mjs` | the physics. Run them; they print what they check |
| `scripts/layout-audit*.baseline.json` | the layout contract |

## What exists

- **Pendulum** — complete, with a twelve-step GUIDED/SELF walkthrough and two
  worked examples in the guide.
- **Circuits** — several experiments.
- **Microwave optics** — complete and listed. Two parts, two worked examples,
  two figures. Model verified by `scripts/microwave-verify.mjs`.
- **Experiment 1, the disk** — complete, with both worked examples.
  `lib/disk/model.mjs`, `lib/disk/instruments.mjs` and
  `scripts/disk-verify.mjs` are done and passing; the parts are in
  `data/diskGuide.js`; the bench is `components/DiskBench.js` with
  `lib/disk/diskScene.js`, the Remote Screen panel, and the page at
  `/simulations/disk`. Part A's worked example (`hidden-zero`) and Part B's
  (`minimum-window`, with Fig. 5.5) are written.
- **Experiment 2, prism and dispersion** - complete, one part. Lib
  `lib/prism/model.mjs`, `lib/prism/instruments.mjs` and
  `scripts/prism-verify.mjs` are done and passing; the part is in
  `data/prismGuide.js` and the method scaffold (Measurement, Data, Plotting,
  Data Analysis, with a screenshot slot each) now lives in the guide's
  Worked examples; the bench is
  `components/PrismBench.js` with `lib/prism/prismScene.js`,
  `components/PrismLens.js` and the Measuring Tape panel, and the page at
  `/simulations/prism`.
- **Introduction to Crystallography — physics only.** Under Waves & optics,
  slug `crystallography`. `lib/crystallography/model.mjs`,
  `lib/crystallography/instruments.mjs` and
  `scripts/crystallography-verify.mjs` are done and passing: a 1D crystal of
  25.0 µm period and 7.2 µm slit width in a 630.0 nm beam, millimetre graph
  paper whose printed zero is not the beam centre, a photodiode with a
  session dark current, and both procedures — the period from the symmetric
  spot positions, a/b from the sinc intensity ratio. No bench, lens, page or
  guide part yet; the Helical Structure Diffraction experiment is separate.
- **Guide** — the six worked examples are named by experiment and part
  (Pendulum A/B, Microwave Optics A/B, Refraction in a glass disk A/B) and
  keep their 5.1–5.6 numbers. The four method stages (Measurement, Data,
  Plotting, Data Analysis) now close that section as 5.7–5.10, each with a
  screenshot slot, and the live experiment panes carry no method scaffold —
  just INTRODUCTION, the problem, equipment, task and answer inputs.

## In flight

**1. Experiment 1 Part A's propagation — decided, linear.** The rim scale
carries a session-seeded zero of 0.5° to 1.0°, either sign. A student who finds
it with the direct zero check still leaves up to ±0.25° behind, because the rim
reads to half a degree. That residual is worth 0.0053 in n at 0.02101 per
degree.

It is a bound on a fixed unknown, not a random error, so it adds to the fit's
standard error rather than combining in quadrature, and `scripts/disk-verify.mjs`
check 8 now decides it at the bound instead of on average:

- quadrature gives 0.0054 and falls 0.0009 short of the worst corner, 0.0064
- linear gives 0.0066 and covers it by 0.0002 — thin; with k read from the
  real-instrument trend rather than check 5's ideal one the same sum comes out
  0.00005 short

Over sessions as drawn: 20% inside the fit error alone, 76% with the bound in
quadrature, 87% with it added. Part A's worked example quotes fit + bound and
shows the addition as a step — the guide teaches quadrature everywhere and this
is the one place it is the wrong tool. `docs/optics-plan.md` carries the
figures, the table and why the margin is thin: the instruments' own rounding at
zero residual still costs 0.0008, a systematic no student step reveals, so the
verdict rests on the principle (a bound adds) rather than on the 0.0002 of
headroom.

The total is also sampling-dependent. Check 9 repeats the propagation for
reading sets from 6 to 25 points: the zero trap survives every choice, but
fit + bound falls up to 0.0004 short of the worst corner for 6, 9 or 25
readings, while the 5° reference covers by 0.0002. The worked example must
quote its own table's total, not 0.0066 as universal.

Part A's lesson is three-deep: wrong with no warning (the zero moves n by 0.015
against a fit error an order of magnitude smaller); corrected and propagated,
much closer but still outside its own quoted interval in some sessions and
under some samplings; and Part B, which reads no incidences and so meets
neither the zero nor the shortfall.

**2. The PR.** Branch `microwave-bench` is pushed but may not be merged into
`main`. Until it is, four live bugs remain on the deployed site: Part B's T₀
committing NaN on correct answers, the walkthrough never appearing on phones, a
ReferenceError from the angle plate, and instrument panels sliding under the
apparatus. Fahim merges it; do not touch git.

**3. Experiment 1 (built).** The bench is built and listed, and the
layout audit has its own pass and baseline at all five sizes
(`scripts/layout-audit.disk.baseline.json`, seed 24002, rim zero +0.65°). Part
A's worked example is written:
guide subsection `hidden-zero`, every figure from `scripts/disk-verify.mjs`
check 11 (seed 24001, rim zero +0.65°), with the corner from check 8, the
intercept test's false-positive rate from check 5 and the sampling spread from
check 9. It prints no figure: check 11 measures the offset's residual curve at
0.0011 against 0.0009 of scatter, so a residual plot would show the screen's
rounding. Part B's worked example is now in the guide as `minimum-window`,
from check 12 (the same session, its Part B draws from seed 24002, same rim
zero) with the spread and ±20° comparison from check 4. Its scan (N = 4 and
N = 5) earns Fig. 5.5 (`content/guide/figures/DiskScan.js`); the
positions-vs-k regression does not earn a second figure, because its residuals
are only the rim's half division. The bench fixes the
disk and its 1° rim scale at the centre of the canvas, the scale printed
through the session zero, and puts the laser on a vertical translation stage
at their left, so the beam is always horizontal and the stage reads the beam's
height above the disk's centre. It draws all seven impact spots and the faint
stubs of the encounters it is not following, and the exit beam running straight
to the canvas edge, where it fades. The Remote Screen is the only panel. A
press-and-hold on the rim raises a magnifier
(`components/DiskLens.js`) that reads the entry spot or any k to 0.5°; the
permanent corner dial is gone. The disk lifts out of its ring for the zero
check, and the screen's READ is disabled while it is out.

**4. Experiment 2 (built).** The bench is built and listed, and the layout
audit has its own pass and baseline at all five sizes
(`scripts/layout-audit.prism.baseline.json`, seed 27001, h0 = 2.735 cm,
L = 110.4 cm). One apparatus and one method: the table has no angular scale,
so δ comes from the screen's reading h and the tape's L, and the screen's
printed zero is found by removing the prism — which the guide deliberately
does not say. The stopping rule is the spot's turn-back: its flat bottom is
real (half a division within 0.76–0.81° of the minimum), the four lines turn
back within about 1° of table rotation, and the TIR badge appears past the
critical window. A press-and-hold anywhere raises `components/PrismLens.js`,
and dragging while it is held moves it across the whole bench; the left half of
the canvas turns the table on a 0.12°-per-pixel drag (the arrow keys step 0.25°,
0.05° with Shift). The Measuring Tape is the only panel, and it also prints its
graduation on the bench from the table's axis to the screen plane. Every number
in `docs/optics-plan.md`'s Experiment 2 is now from
`scripts/prism-verify.mjs`, and the trap (never removing the prism) shifts
`A_c` by 0.0080 while the straight line still passes a χ² test in every
session.

## The disk bench (built)

The bench follows the design rules in `docs/conventions.md`, and the files that
were its models are:

| file | what it took from it |
|---|---|
| `components/MicrowaveBench.js` | pinned apparatus, instrument menu, panels beneath |
| `components/Goniometer.js` | a canvas apparatus with a graduated scale and a session zero |
| `components/PendulumLab.js` | `revealBelowPinned` and the how-to strip's collapse |
| `lib/microwave/goniometerScene.js` | the pure-draw-function pattern |
| `lib/instruments/caliperScene.js` | one draw function used at two scales, for a magnifier |
| `app/globals.css` | the palette and the bench layout classes |

Its non-negotiables held: the apparatus in `.bench-pinned` with panels beneath
it; instrument notes through `AnchoredPopover`; the drawing a pure function in
`lib/disk/diskScene.js`, DPR-aware, with `ResizeObserver`; the palette as it
stands; `revealBelowPinned` wired in from the start; and its own layout-audit
section and baseline at all five sizes including 375×667.

## The prism bench (built)

The bench follows the design rules in `docs/conventions.md`, and the files that
were its models are:

| file | what it took from it |
|---|---|
| `components/DiskBench.js` | pinned apparatus, the instrument menu above the panels, and the canvas owning drag plus keys for its one adjustment |
| `components/DiskLens.js` | the press-and-hold floating magnifier, drawing the same scene again at a larger scale |
| `components/PendulumLab.js` | `revealBelowPinned` and the how-to strip's collapse |
| `lib/disk/diskScene.js` | the pure-draw-function pattern and a fixed scene extent so the scale does not move with the session |
| `components/instruments/RemoteScreen.js` | the single-instrument panel that `MeasuringTape.js` follows |
| `lib/instruments/caliperScene.js` | one draw function used at two scales, for the magnifier |
| `app/globals.css` | the palette and the bench layout classes |

Its non-negotiables held: the apparatus in `.bench-pinned` with the tape panel
beneath it; instrument notes through `AnchoredPopover`; the drawing a pure
function in `lib/prism/prismScene.js`, DPR-aware, with `ResizeObserver`; the
palette as it stands; `revealBelowPinned` wired in from the start; and its own
layout-audit section and baseline at all five sizes including 375×667.

## Older open items

- `circuits-nonlinear-verify.mjs` claims to use "the exact method a student
  would" and does not: ±6 V against the task's ±9 V, one sweep through zero
  against the task's separate polarities, exact voltages against a meter that
  only resolves to 10 mV above 2 V. The experiment is soluble; the claim is
  false, in the script and in `conventions.md`.
- The microwave bench does not call `lib/experiment/revealBelowPinned.js` yet.
- Main's taller pendulum canvas (min 340px, 52vh) leaves no room for the menu
  row above the panels at 1440×900, 1280×800 and 390×844.
- Step 12's `+ ROW` is below the fold on desktop until the student scrolls.
- At 375×667, placing the photogate pushes the stopwatch under the apparatus.

## The habit, not a rule

Most of the real problems here were found by running the numbers instead of
trusting the plan: a dark current that tilts a log plot rather than bending it,
interference dips that are sharp Vs rather than rounded because the detector
reads amplitude, a minimum too flat to locate, a scale offset that put an
answer outside its own stated uncertainty in two sessions out of three.

Every one of those was in a plan written by someone confident, and every one
was caught by computing the claim rather than repeating it. When a plan states
a precision, a shape, or a "this will be visible", check it before building on
it. That is the single most useful thing to carry forward.
