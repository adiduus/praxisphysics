// Static problem statement, formulae, and task per part — Experiment 1's
// glass disk (docs/optics-plan.md), in the shape data/microwaveGuide.js uses
// and with the same Server/Client constraint: JSX and plain values only, no
// functions, and the true value from lib/disk/model.mjs.
//
// One apparatus, two methods, and the second is the better one. Part A reads
// the incidence it sets; Part B does not, so Part B never meets the rim's
// zero error. That is the whole design: Part A is the one a zero traps, and
// Part B is what exposes the trap, by disagreeing with it. So nothing here
// says the rim has a zero to check, that the two parts should agree, or what
// a disagreement means. The discovery is the experiment.
//
// The task text follows docs/conventions.md's three tiers. What it says, and
// why: which encounter with the rim each part uses (N = 3 in Part A, N = 4
// and N = 5 in Part B); Part A's range (about 15 to 75 deg), because the exit
// beams are otherwise ambiguous, but not the step or the number of readings;
// and Part B's instruction to scan closely around the minimum, because the
// minimum is what B2's derivation turns on, but not how wide the scan should
// be. The window is a real choice (docs/optics-plan.md): widening it buys no
// spread and costs bias, and the choice is the student's. What it does not
// say: that sin α against sin β is Part A's plot, that the incidence reading
// carries a constant offset, that the deviation has a minimum before the
// student's own scan shows it (B1 asks for the scan, B3 uses what it shows),
// how the spots around the rim encode the angle inside the disk, or that
// differentiating at the minimum eliminates the incidence.
//
// The worked solutions are the guide's 'hidden-zero' (Part A) and
// 'minimum-window' (Part B) examples (content/guide/worked-examples.js), and
// each part's footer links its own. Part A quotes its answer as the fit error
// *plus* the bound the zero check leaves, added rather than quadratured, for
// the table it actually uses — see docs/optics-plan.md and check 8 of
// scripts/disk-verify.mjs, which decides it at the bound; check 9 shows the
// total moves with the student's sampling, so the example states which one it
// used. Part B's answer comes from check 12 and quotes the session-to-session
// spread from check 4, not the fit error alone.
import Link from 'next/link';
import { M } from '@/components/Maths';
import { DISK_N } from '@/lib/disk/model.mjs';
import { guideHref, guideSections } from '@/data/guide';

// A symbol picked out in the formulae box. KaTeX's colour check rejects
// var(--trace), so this is its hex.
const hl = (tex) => String.raw`\textcolor{#4EC5FF}{${tex}}`;

// A link to a guide section, labelled with its own title so a rename
// doesn't leave stale text behind (guideHref already throws on a bad slug).
function guideLink(slug) {
  const href = guideHref(slug);
  return <Link href={href}>{guideSections.find((s) => s.slug === slug).title}</Link>;
}

const footerA = (
  <>
    <p>
      To see Part A worked through, go to {guideLink('worked-examples')}: its example is{' '}
      <Link href={guideHref('worked-examples', 'hidden-zero')}>A zero the error bar cannot see</Link>.
      It is highly recommended to first try the experiment yourself.
    </p>
    <p>For a guide on error analysis, see {guideLink('error-analysis')}.</p>
  </>
);

const footerB = (
  <>
    <p>
      To see Part B worked through, go to {guideLink('worked-examples')}: its example is{' '}
      <Link href={guideHref('worked-examples', 'minimum-window')}>An answer the zero cannot reach</Link>.
      It is highly recommended to first try the experiment yourself.
    </p>
    <p>For a guide on error analysis, see {guideLink('error-analysis')}.</p>
  </>
);

// The data table's symbol bar, after its shared base (Δ ± ° ² ³ ₀).
export const diskSymbols = ['α', 'β', 'δ', 'γ'];

// The two relations both parts work from. Part B's method is these two
// differentiated, so it is given the same pair rather than a new one; the
// minimum condition and the chord's advance are the student's steps. Part A's
// body calls the deviation the first relation below and Snell the second, so
// both parts list them in that order.
const snell = {
  expr: <M>{String.raw`\sin\alpha = ${hl('n')}\sin\beta`}</M>,
  note: 'refraction at the entry face',
};

const deviationRelation = {
  expr: <M>{String.raw`\delta = 2\alpha + (N - 1)(180^\circ - 2\beta)`}</M>,
  note: 'deviation of the beam that leaves on its Nth encounter with the rim',
};

const equipment =
  'The laser on its translation stage, the glass disk in its graduated ring, and the remote screen.';

const credit = 'Adapted from IPhO 2019 (Israel), experimental problem, Part A.';

const notes = {
  table: 'Record your readings in the table; add a column for the uncertainty in any quantity.',
  plot: 'On the plot, choose which columns are the axes and which hold the error bars, and set the axis range. Drag across the plot to draw a line.',
};

export const diskParts = [
  {
    key: 'parta',
    label: 'PART A',
    tag: 'PART A',
    experiment: 'Refraction in a glass disk',
    title: 'Refraction through a disk',
    body: (
      <>
        <p>
          A beam from the laser meets the edge of the glass disk at an angle of incidence{' '}
          <M>{String.raw`\alpha`}</M>, bends as it enters, and crosses the disk. At the far rim most
          of it leaves and a fraction reflects back into the glass; the beam this part follows
          leaves on its third encounter with the rim. The rim carries a degree scale about the
          disk's centre, calibrated so that the entry point's reading is the angle of incidence.
          The beam that leaves is caught on a remote screen, where a small change of direction
          moves the spot a measurable distance.
        </p>
        <p>
          Light changes speed when it crosses from air into glass, and a ray meeting the surface at
          an angle changes direction as it does. How much it bends depends on the ratio of those
          speeds, and that ratio is what the refractive index measures. The same bending happens in
          reverse where the ray leaves.
        </p>
        <p>
          Inside the disk the ray travels in straight lines, striking the curved surface, turning,
          and striking it again. Every one of those encounters turns the beam through some angle,
          and the direction the beam finally leaves in is the accumulation of all of them: the turn
          at the entry face, a turn at each encounter with the inside of the surface, and the turn
          at the exit face. The first relation below is that accumulation, counted round the
          circle from the side the beam enters on rather than from its forward direction. The
          second is the refraction at the entry face alone.
        </p>
      </>
    ),
    credit,
    formulae: [deviationRelation, snell],
    equipment,
    task: [
      {
        id: 'A1',
        text: (
          <>
            For <M>N = 3</M>, take a series of readings across the range from about 15° to 75°,
            setting the beam's entry point by the rim's scale, and at each record the angle of
            incidence and the deviation of the beam that leaves on its third encounter with the
            rim.
          </>
        ),
      },
      {
        id: 'A2',
        text: <>Determine the refractive index of the disk, with its uncertainty.</>,
        answer: { symbol: 'n', label: <M>n</M>, unit: '', trueValue: DISK_N },
      },
    ],
    startOver: {
      label: 'Start Part A over',
      confirm: 'This clears your table, your plot and your committed answers for Part A.',
    },
    notes,
    footer: footerA,
  },
  {
    key: 'partb',
    label: 'PART B',
    tag: 'PART B',
    experiment: 'Refraction in a glass disk',
    title: 'The beam inside the disk',
    body: (
      <p>
        At each encounter with the rim from inside, light leaves the disk, so a row of spots
        appears around the rim and beams leave in a range of directions — the one that leaves after
        <M>N</M> encounters having taken <M>{String.raw`N - 2`}</M> internal reflections. Both the
        rim's scale and the screen can be used to see where a spot sits and where its beam goes.
        Each time the beam reaches the inside of the surface, most of it passes out and a fraction
        stays in, turned back into the glass to travel on to the next encounter. What passes out is
        what you see. Each spot is therefore much fainter than the one before it, and by the last
        one almost nothing is left; a laser is bright enough that even those are findable, which a
        lamp would not be.
      </p>
    ),
    credit,
    formulae: [deviationRelation, snell],
    equipment,
    task: [
      {
        id: 'B1',
        text: (
          <>
            For <M>N = 4</M> and <M>N = 5</M>, record the deviation of the beam that leaves on
            its <M>N</M>th encounter with the rim against the angle of incidence, across the
            range of angles the bench allows, and plot it.
          </>
        ),
      },
      {
        id: 'B2',
        text: (
          <>
            At the minimum of the deviation, derive a relation between <M>n</M> and{' '}
            <M>{String.raw`\beta`}</M> alone, starting from the two relations above.
          </>
        ),
      },
      {
        id: 'B3',
        text: (
          <>
            Around the minimum for each order, take readings closely enough to locate it, and at
            that setting record the positions of the spots the beam makes as it works its way
            round the rim.
          </>
        ),
      },
      {
        id: 'B4',
        text: (
          <>Use both orders to determine the refractive index of the disk, with its uncertainty.</>
        ),
        answer: { symbol: 'n', label: <M>n</M>, unit: '', trueValue: DISK_N },
      },
    ],
    // Opt-in, and only the structure of the minimum step: not the condition,
    // not what it eliminates, and nothing about the spot positions or the
    // zero they do not carry. Part A has none — one application of two given
    // relations has no stall point.
    stuckHint:
      'The deviation is stationary at the setting you are looking for, and a stationary point is an equation.',
    startOver: {
      label: 'Start Part B over',
      confirm: 'This clears your table, your plot and your committed answers for Part B.',
    },
    notes,
    footer: footerB,
  },
];
