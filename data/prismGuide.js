// Static problem statement, formulae and task for Experiment 2's dispersion
// bench (docs/optics-plan.md), in the shape data/diskGuide.js uses and with
// the same Server/Client constraint: JSX and plain values only, no functions,
// and the true values from lib/prism/model.mjs.
//
// One apparatus, one method. The method scaffold (Measurement, Data,
// Plotting, Data Analysis) now lives in the guide's Worked examples section,
// where method belongs; this pane poses the problem and nothing more.
//
// What the guide does not say: that the screen's printed zero is offset from
// the undeviated beam, or that removing the prism is how the offset is found.
// The trap is the same readings analysed without ever removing the prism, so
// the method text must leave that step for the student to discover. It also
// does not give the answers, the size of the turn-back's flat bottom, or the
// TIR window.
import Link from 'next/link';
import { M } from '@/components/Maths';
import { CAUCHY_A, CAUCHY_B } from '@/lib/prism/model.mjs';
import { guideHref, guideSections } from '@/data/guide';

// A link to a guide section, labelled with its own title so a rename doesn't
// leave stale text behind (guideHref already throws on a bad slug).
function guideLink(slug) {
  const href = guideHref(slug);
  return <Link href={href}>{guideSections.find((s) => s.slug === slug).title}</Link>;
}

const equipment =
  'The mercury lamp and collimator, the 60.00° prism on its rotating table, the ruled screen, and the measuring tape.';

const notes = {
  table: 'Record your readings in the table; add a column for the uncertainty in any quantity.',
  plot: 'On the plot, choose which columns are the axes and which hold the error bars, and set the axis range. Drag across the plot to draw a line.',
};

const context = {
  body: (
    <>
      <p>
        White light is a mixture of colours, and glass bends each colour by a different amount.
        A mercury lamp gives four bright lines instead of a continuous spectrum, so the dispersion
        can be measured one line at a time: each line leaves the prism at its own angle, and the
        four images stand apart on the screen.
      </p>
      <p>
        The bench has no angular scale. A distant screen turns a small change of direction into a
        measurable distance, and a tape measures how far away the screen is.
      </p>
    </>
  ),
  link: {
    href: 'https://en.wikipedia.org/wiki/Dispersion_(optics)',
    label: 'Dispersion (optics) — external article',
  },
};

export const prismSymbols = ['h', 'L', 'δ', 'n', 'λ'];

export const prismParts = [
  {
    key: 'dispersion',
    label: 'EXPERIMENT',
    tag: 'EXPERIMENT',
    experiment: 'Dispersion in a prism',
    title: 'Dispersion in a prism',
    body: (
      <div className="guide-body">
        <p>
          A mercury lamp and collimator send a parallel beam through a prism of dense flint. The
          prism stands on a table that turns about the vertical axis through its centre, and the
          beam leaves through the second face on to a screen at the far side of the bench. The
          screen is ruled in millimetres; a tape gives the distance from the prism to the screen.
        </p>
        <p>
          The prism&rsquo;s apex angle is given as 60.00°: measuring it would need an angular scale
          the bench does not have. The four mercury lines have wavelengths 404.7, 435.8, 546.1 and
          579.1 nm. The glass is dispersive, so each line leaves at a different angle and the
          screen shows four images rather than one.
        </p>
      </div>
    ),
    context,
    equipment,
    formulae: [
      {
        expr: <M>{String.raw`\sin i = n\sin r`}</M>,
        note: 'refraction at a face',
      },
      {
        expr: <M>{String.raw`n = \frac{\sin\frac{A+\delta_{\min}}{2}}{\sin\frac{A}{2}}`}</M>,
        note: 'the refractive index from the minimum deviation, with A given',
      },
      {
        expr: <M>{String.raw`n = A_c + \frac{B_c}{\lambda^2}`}</M>,
        note: "Cauchy's two-term relation, the straight line to fit",
      },
    ],
    task: [
      {
        id: '1',
        text: (
          <>
            For each mercury line, locate the minimum-deviation setting, record the position of its
            image on the screen there, and read the prism-to-screen distance with the tape.
          </>
        ),
      },
      {
        id: '2',
        text: (
          <>
            Determine the deviation and the refractive index of the glass for each line, with their
            uncertainties.
          </>
        ),
      },
      {
        id: '3',
        text: (
          <>
            Fit <M>{String.raw`n = A_c + B_c/\lambda^2`}</M> to your results and report{' '}
            <M>{String.raw`A_c`}</M> and <M>{String.raw`B_c`}</M> with their uncertainties.
          </>
        ),
        answer: [
          {
            symbol: 'A_c',
            label: <M>{String.raw`A_c`}</M>,
            unit: '',
            trueValue: CAUCHY_A,
          },
          {
            symbol: 'B_c',
            label: <M>{String.raw`B_c`}</M>,
            unit: 'µm²',
            trueValue: CAUCHY_B,
          },
        ],
      },
    ],
    startOver: {
      label: 'Start this experiment over',
      confirm: 'This clears your table, your plot and your committed answers.',
    },
    notes,
    footer: (
      <>
        <p>
          For the method behind the table and the graph, see {guideLink('tabulation')} and{' '}
          {guideLink('graphing')}.
        </p>
        <p>For a guide on error analysis, see {guideLink('error-analysis')}.</p>
      </>
    ),
  },
];
