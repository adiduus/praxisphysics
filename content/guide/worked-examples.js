// Prose for the guide's "Worked examples" section. `bodies` is keyed by the
// subsection ids in data/guide.js — those ids are what experiment hints
// link to, so add text here rather than renaming them. A subsection with no
// entry renders as a "Not written yet." stub; `intro` sits above the first.
// See content/guide/README.md for the maths/figure/table conventions.
//
// Demonstration only: real readings taken from a table to a graph to a
// number with an uncertainty. Explanation of each step belongs in the
// section that teaches it (the pipeline overview in Graphing, reporting a
// result in Error analysis) and is linked from here, not repeated. This is
// also where an experiment's worked solution lives — the pendulum links
// here only after an answer is committed (data/pendulumGuide.js).
//
// The worked example is written as questions rather than as narration: each
// step asks what the reader would have to work out, and the answer sits
// behind a disclosure (components/GuideQ.js). A student meeting the method
// for the first time can follow the argument without knowing what to do
// with it; a student meeting it for the first time *doing* the experiment
// needs the question as much as the answer.
import Link from 'next/link';
import { M, Eq } from '@/components/Maths';
import Fig from '@/components/Fig';
import GuideQ from '@/components/GuideQ';
import GuideSlot from '@/components/GuideSlot';
import PartBStageOne from './figures/PartBStageOne';
import PartBStageTwo from './figures/PartBStageTwo';
import MicrowavePartA from './figures/MicrowavePartA';
import MicrowavePartB from './figures/MicrowavePartB';
import DiskScan from './figures/DiskScan';
import { guideHref } from '@/data/guide';

export const intro = (
  <>
    <p>
      The sections before this one each explain a step. This one does them all, on real readings,
      from the table to a result you can defend. If a step here is unfamiliar, the order they come
      in is set out in <Link href={guideHref('graphing', 'the-pipeline')}>the pipeline</Link>, and
      how to quote the final number is in{' '}
      <Link href={guideHref('error-analysis', 'reporting')}>reporting the result</Link>.
    </p>
    <p>
      The first two examples use the pendulum because it exercises every step: a table, a
      linearisation, a gradient, an uncertainty, and a result that has to be reported. The next
      two are the microwave experiment: Part A, where the answer has to be a whole number, and
      Part B, where the line comes out straight and the answer still comes out wrong. The last two
      are the glass disk: its Part A looks clean and is wrong, and its Part B finds the minimum of
      a curve and gets the answer without reading the angle that trapped Part A. Nothing in the
      method is specific to any of the experiments.
    </p>
    <p>
      The four sections after the examples take the same procedure apart stage by stage —
      Measurement, Data, Plotting, Data Analysis — with a place for a screenshot of each.
    </p>
  </>
);

export const bodies = {
  // Every number in this example comes from scripts/worked-example-parta.mjs:
  // the simulation's exact period at a 5° release, timed by a modelled hand
  // whose reaction time varies from press to press, then carried through with
  // best, steepest and shallowest lines — no regression. Rerun it before
  // changing any figure here. The seed was fixed before the first run and not
  // chosen for the result; the result misses, and the example says why.
  'worked-example': (
    <>
      <p>
        Here is a complete set of readings from the pendulum bench, and the whole analysis worked
        through. Six lengths, from 0.250 m to 0.500 m between the pivot and the centre of the bob,
        each read off the vertical scale. At each length the stopwatch times twenty complete
        oscillations of a pendulum released at about 5°. At one length, 0.350 m, that timing is
        repeated five times.
      </p>

      <GuideQ q="The pendulum obeys T₀ = 2π√(L/g). What do you plot against what, and what should the resulting line look like?">
        <p>
          Squaring both sides takes the square root out and leaves everything proportional:
        </p>
        <Eq>{String.raw`T_0^2 = \frac{4\pi^2}{g}\,L`}</Eq>
        <p>
          So plot <M>{String.raw`T_0^2`}</M> on the vertical axis against <M>{String.raw`L`}</M> on
          the horizontal one, and the points should fall on a straight line through the origin. The
          gradient is <M>{String.raw`m = 4\pi^2/g`}</M>, and the intercept is zero — a pendulum of
          zero length has a period of zero, and that is worth checking for, because a non-zero
          intercept is a clue that something is wrong rather than a nuisance to be ignored.
        </p>
      </GuideQ>

      <h3>The uncertainty in the timing</h3>
      <p>
        <M>{String.raw`\Delta L = 0.0005\ \text{m}`}</M> for every row: the scale reads to the
        nearest millimetre, so a reading is good to half of that. The timing needs more care. The
        stopwatch displays hundredths of a second, but its real error is the person pressing it, and
        the only way to find out how large that error is is to measure it.
      </p>
      <GuideQ q="Time twenty oscillations five times at one length. What is the uncertainty in one timing?">
        <p>At <M>{String.raw`L = 0.350\ \text{m}`}</M>:</p>
        <div className="guide-table">
          <table>
            <thead>
              <tr>
                <th>repeat</th>
                <th>1</th>
                <th>2</th>
                <th>3</th>
                <th>4</th>
                <th>5</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <M>{String.raw`t_{20}`}</M> (s)
                </td>
                <td>23.82</td>
                <td>23.83</td>
                <td>23.72</td>
                <td>23.82</td>
                <td>23.73</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          The mean is 23.784 s and the readings range over 0.11 s. Half the range is the
          uncertainty in one timing, as in the tabulation section:
        </p>
        <Eq>{String.raw`\Delta t_{20} = \frac{23.83 - 23.72}{2} = 0.055\ \text{s}, \qquad \Delta T_0 = \frac{\Delta t_{20}}{20} = 0.0028\ \text{s}`}</Eq>
      </GuideQ>
      <GuideQ q="A common estimate is 0.2 s of reaction time at the two ends of the interval. How does that compare with the spread you measured?">
        <p>
          The 0.2 s estimate gives <M>{String.raw`\Delta T_0 = 0.2/20 = 0.010\ \text{s}`}</M>. The
          spread gives 0.0028 s, smaller by a factor of 3.6.
        </p>
        <p>
          The two numbers measure different things. Each press of the stopwatch comes some time
          after the bob passes the point you are watching. If that delay were the same at the start
          and at the stop, it would cancel out of the interval entirely. What does not cancel is how
          much the delay changes from one press to the next, and that is what the spread of the
          repeats measures: 0.055 s for the interval, which is about 0.04 s per press. The 0.2 s
          figure counts the whole delay at both ends, including the part that cancels.
        </p>
        <p>
          This example uses <M>{String.raw`\Delta T_0 = 0.0028\ \text{s}`}</M>, the value from the
          spread, because it was measured rather than assumed.
        </p>
      </GuideQ>
      <GuideQ q="Do you repeat the timing five times at every length?">
        <p>
          Not here. The other five lengths are each timed once, and each single timing is given the
          same <M>{String.raw`\Delta T_0 = 0.0028\ \text{s}`}</M>. This is a trade of accuracy for
          time: five repeats at six lengths is thirty timings, and this way it is ten.
        </p>
        <p>
          The trade is reasonable because the source of the error does not change between lengths.
          It is the same person pressing the same stopwatch at the same point in the swing, and the
          periods differ by less than a factor of 1.5, so there is no reason for one single timing to
          scatter more or less than another. What it assumes is that the spread of five repeats is a
          good measure of that scatter. The end of this example shows what that assumption costs.
        </p>
      </GuideQ>

      <h3>The table</h3>
      <div className="guide-table">
        <table>
          <thead>
            <tr>
              <th>
                <M>{String.raw`L`}</M> (m)
              </th>
              <th>
                <M>{String.raw`t_{20}`}</M> (s)
              </th>
              <th>
                <M>{String.raw`T_0`}</M> (s)
              </th>
              <th>
                <M>{String.raw`T_0^2`}</M> (s²)
              </th>
              <th>
                <M>{String.raw`\Delta(T_0^2)`}</M> (s²)
              </th>
            </tr>
          </thead>
          <tbody>
            <tr><td>0.250</td><td>19.99</td><td>0.9995</td><td>0.9990</td><td>0.0055</td></tr>
            <tr><td>0.300</td><td>21.98</td><td>1.0990</td><td>1.2078</td><td>0.0060</td></tr>
            <tr><td>0.350</td><td>23.784</td><td>1.1892</td><td>1.4142</td><td>0.0065</td></tr>
            <tr><td>0.400</td><td>25.47</td><td>1.2735</td><td>1.6218</td><td>0.0070</td></tr>
            <tr><td>0.450</td><td>27.03</td><td>1.3515</td><td>1.8266</td><td>0.0074</td></tr>
            <tr><td>0.500</td><td>28.44</td><td>1.4220</td><td>2.0221</td><td>0.0078</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        The 0.350 m row is the mean of the five repeats. Every row has{' '}
        <M>{String.raw`\Delta L = 0.0005\ \text{m}`}</M> and{' '}
        <M>{String.raw`\Delta T_0 = 0.0028\ \text{s}`}</M>. The last column follows from the
        squaring, which doubles the relative uncertainty:
      </p>
      <Eq>{String.raw`\Delta(T_0^2) = 2T_0\,\Delta T_0`}</Eq>
      <p>Those are the numbers the error bars are drawn from.</p>

      <GuideQ q="You have drawn the line. How do you get a number out of it, and how do you get an uncertainty for that number?">
        <p>
          Take two points a long way apart <em>on the line</em> — not on the data — and divide the
          rise by the run:
        </p>
        <Eq>{String.raw`m = \frac{\Delta(T_0^2)}{\Delta L}`}</Eq>
        <p>
          The longer the stretch of line you use, the smaller the relative error in the gradient,
          so read it over as much of the line as you can.
        </p>
        <p>
          For the uncertainty, draw the steepest and the shallowest lines that still pass through
          every error bar, read the gradient off each, and take half the difference:
        </p>
        <Eq>{String.raw`\Delta m = \frac{m_{\text{steep}} - m_{\text{shallow}}}{2}`}</Eq>
        <p>
          Here the best line is <M>{String.raw`T_0^2 = -0.025 + 4.107\,L`}</M>, and the steepest
          and shallowest are <M>{String.raw`-0.049 + 4.162\,L`}</M> and{' '}
          <M>{String.raw`-0.007 + 4.053\,L`}</M>, so
        </p>
        <Eq>{String.raw`m = 4.11 \pm 0.05\ \text{s}^2\text{m}^{-1}`}</Eq>
      </GuideQ>

      <GuideQ q="How does the uncertainty in the gradient reach g, and what is the final answer?">
        <p>
          From the gradient, <M>{String.raw`g = 4\pi^2/m`}</M>, and the fractional uncertainty in{' '}
          <M>{String.raw`g`}</M> is the fractional uncertainty in <M>{String.raw`m`}</M>:
        </p>
        <Eq>{String.raw`\frac{\Delta g}{g} = \frac{\Delta m}{m} = \frac{0.054}{4.107} = 1.3\%, \qquad g = 9.61 \pm 0.13\ \text{m s}^{-2}`}</Eq>
        <p>
          The other route is a single length. From <M>{String.raw`g = 4\pi^2 L/T_0^2`}</M> at{' '}
          <M>{String.raw`L = 0.350\ \text{m}`}</M>, the length with the repeats, adding the
          relative uncertainties in quadrature:
        </p>
        <Eq>
          {String.raw`\left(\frac{\Delta g}{g}\right)^2 = \left(\frac{\Delta L}{L}\right)^2 + 4\left(\frac{\Delta T_0}{T_0}\right)^2`}
        </Eq>
        <p>
          The length contributes 0.14% and the timing 0.46%, so the timing dominates, and{' '}
          <M>{String.raw`g = 9.77 \pm 0.05\ \text{m s}^{-2}`}</M>.
        </p>
      </GuideQ>

      <h3>Checking the result</h3>
      <p>
        The simulation uses <M>{String.raw`g = 9.787\ \text{m s}^{-2}`}</M>. The single-length
        result, <M>{String.raw`9.77 \pm 0.05`}</M>, contains it. The graph result,{' '}
        <M>{String.raw`9.61 \pm 0.13`}</M>, does not: its upper end is 9.74.
      </p>
      <GuideQ q="Your best-fit line does not pass through the origin. What should you do about it?">
        <p>
          The intercept here is <M>{String.raw`-0.025 \pm 0.021\ \text{s}^2`}</M>, and the
          physics says it must be zero. That is the sign in the data, visible without knowing the
          true value, that the line is tilted. Find out what it means before you trust the
          gradient.
        </p>
        <p>
          One cause is a fixed error, such as every length measured to the end of the string
          instead of to the centre of the bob. That shifts every point by the same amount, so it
          shows up as an intercept, and it does not average away over six rows. That is not what
          happened here. The cause here is one timing: the single reading at 0.250 m came out about
          0.1 s short, roughly twice the spread of the repeats. That is not unusual for one timing
          in five, but its error bar is drawn from the spread of five repeats and does not reach
          the true line, and a low point at the short end tilts the line steeper.
        </p>
      </GuideQ>
      <GuideQ q="So was carrying ΔT₀ across to the other lengths a mistake?">
        <p>
          It was a trade, and this is its cost. Half the range of five repeats is close to one
          standard deviation of a single timing, so each single timing has a fair chance of falling
          outside its error bar, and with five single timings at least one does in about three runs
          out of four. Repeat this whole
          procedure many times on the simulation and the interval for{' '}
          <M>{String.raw`g`}</M> misses the true value about two times in five.
        </p>
        <p>
          The way to remove the cost is to repeat the timing at every length and use each length's
          mean and its own spread. That is five times the timing, and it is what an experiment with
          the time to spare should do. When you make the trade, say that you made it, and treat a
          non-zero intercept as a sign that it has cost you.
        </p>
        <p>
          A tight answer that misses is worse than a wider one that contains the true value. Here
          the more careful result is the single length with five repeats.
        </p>
      </GuideQ>

      <aside>
        <p>
          The whole of the above is what the pendulum's Part A asks for, and the bench will let you
          do it: measure the period at a spread of lengths, plot the squared period against the
          length, read the gradient off your own line, and turn it into{' '}
          <M>{String.raw`g`}</M>. The one thing the bench will not do for you is the last step —
          the gradient is yours to read off the line you drew.
        </p>
      </aside>
    </>
  ),

  // Every number in this example comes from scripts/worked-example-partb.mjs:
  // the simulation's own exact period at L = 0.500 m, quantised by the
  // photogate's 1 ms resolution, then carried through with best, steepest
  // and shallowest lines — no regression. Rerun it before changing any
  // figure here. The readings are ours, not APhO's.
  'two-stage-fits': (
    <>
      <p>
        Part B of the pendulum asks for the small-amplitude period <M>{String.raw`T_0`}</M> and the
        constants <M>{String.raw`\alpha`}</M> and <M>{String.raw`\beta`}</M> in
      </p>
      <Eq>
        {String.raw`T = T_0\bigl(1 + \alpha\sin^2(\varphi_0/2) + \beta\sin^4(\varphi_0/2) + \cdots\bigr)`}
      </Eq>
      <p>
        Writing <M>{String.raw`x = \sin^2(\varphi_0/2)`}</M> turns the series into powers of{' '}
        <M>{String.raw`x`}</M>, and everything below works in <M>{String.raw`x`}</M>. One straight
        line cannot give both constants, so this is done in two stages over two ranges of release
        angle — and, as it turns out, done twice.
      </p>

      <h3>The readings</h3>
      <p>
        The bench: the pendulum at <M>{String.raw`L = 0.500\ \text{m}`}</M> from pivot to the centre
        of the bob (0.48 m of string and a 0.02 m bob). The photogate sits at the lowest point of the
        swing and logs each crossing to the nearest millisecond. Each reading is the time for{' '}
        <b>five periods</b>: crossing 1 to crossing 11 in the log. The release angle is read off the
        angle plate to the nearest degree.
      </p>
      <p>
        Both uncertainties come straight from the instruments. Five periods are the difference of
        two trigger times, each rounded to the nearest millisecond, so they are uncertain by up to
        1 ms — 0.2 ms per period. The angle is good to <M>{String.raw`\pm 0.5^\circ`}</M>, and{' '}
        <M>{String.raw`x`}</M> inherits
      </p>
      <Eq>{String.raw`\Delta x = \tfrac{1}{2}\sin\varphi_0\,\Delta\varphi_0 \qquad (\Delta\varphi_0 \text{ in radians})`}</Eq>
      <p>
        Set 1 covers small amplitudes, for <M>{String.raw`T_0`}</M> and <M>{String.raw`\alpha`}</M>:
      </p>
      <div className="guide-table">
        <table>
          <thead>
            <tr>
              <th>
                <M>{String.raw`\varphi_0`}</M> (°)
              </th>
              <th>
                <M>{String.raw`t_5`}</M> (ms)
              </th>
              <th>
                <M>{String.raw`T`}</M> (s)
              </th>
              <th>
                <M>{String.raw`x`}</M>
              </th>
              <th>
                <M>{String.raw`\Delta x`}</M>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr><td>7</td><td>7108</td><td>1.4216</td><td>0.00373</td><td>0.00053</td></tr>
            <tr><td>10</td><td>7114</td><td>1.4228</td><td>0.00760</td><td>0.00076</td></tr>
            <tr><td>14</td><td>7128</td><td>1.4256</td><td>0.01485</td><td>0.00106</td></tr>
            <tr><td>18</td><td>7145</td><td>1.4290</td><td>0.02447</td><td>0.00135</td></tr>
            <tr><td>22</td><td>7167</td><td>1.4334</td><td>0.03641</td><td>0.00163</td></tr>
            <tr><td>26</td><td>7193</td><td>1.4386</td><td>0.05060</td><td>0.00191</td></tr>
            <tr><td>30</td><td>7225</td><td>1.4450</td><td>0.06699</td><td>0.00218</td></tr>
            <tr><td>35</td><td>7270</td><td>1.4540</td><td>0.09042</td><td>0.00250</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        Set 2 covers the whole range, for <M>{String.raw`\beta`}</M>:
      </p>
      <div className="guide-table">
        <table>
          <thead>
            <tr>
              <th>
                <M>{String.raw`\varphi_0`}</M> (°)
              </th>
              <th>
                <M>{String.raw`t_5`}</M> (ms)
              </th>
              <th>
                <M>{String.raw`T`}</M> (s)
              </th>
              <th>
                <M>{String.raw`x`}</M>
              </th>
              <th>
                <M>{String.raw`\Delta x`}</M>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr><td>10</td><td>7114</td><td>1.4228</td><td>0.00760</td><td>0.00076</td></tr>
            <tr><td>20</td><td>7155</td><td>1.4310</td><td>0.03015</td><td>0.00149</td></tr>
            <tr><td>30</td><td>7225</td><td>1.4450</td><td>0.06699</td><td>0.00218</td></tr>
            <tr><td>40</td><td>7324</td><td>1.4648</td><td>0.11698</td><td>0.00280</td></tr>
            <tr><td>50</td><td>7454</td><td>1.4908</td><td>0.17861</td><td>0.00334</td></tr>
            <tr><td>60</td><td>7621</td><td>1.5242</td><td>0.25000</td><td>0.00378</td></tr>
            <tr><td>70</td><td>7826</td><td>1.5652</td><td>0.32899</td><td>0.00410</td></tr>
            <tr><td>77</td><td>7997</td><td>1.5994</td><td>0.38752</td><td>0.00425</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        Look at the top of set 1. Between 7° and 10° five periods change by only 6 ms, and every{' '}
        <M>{String.raw`T`}</M> moves in steps of 0.2 ms — the gate’s millisecond, shared over five
        periods. That is the scatter these graphs have to live with.
      </p>

      <h3>Stage one: T₀ and α</h3>
      <p>At small amplitudes the β term is negligible, and</p>
      <Eq>{String.raw`T = T_0 + T_0\alpha\,x`}</Eq>
      <p>
        is a straight line: <M>{String.raw`T`}</M> against <M>{String.raw`x`}</M>, with intercept{' '}
        <M>{String.raw`T_0`}</M> and gradient <M>{String.raw`T_0\alpha`}</M>.
      </p>
      <GuideQ q="Plot T against x for all of set 1, with ±0.2 ms and ±Δx error bars. What do the lines give for T₀ and α?">
        <p>
          The best line, through the middle of the points, is{' '}
          <M>{String.raw`T = 1.41993 + 0.3747\,x`}</M>. The steepest and shallowest lines that still
          pass through every error bar are
        </p>
        <Eq>{String.raw`T = 1.41973 + 0.3916\,x \qquad T = 1.42055 + 0.3578\,x`}</Eq>
        <p>
          so the gradient is <M>{String.raw`0.375 \pm 0.017\ \text{s}`}</M> (half the difference of
          the extremes) and the intercept is{' '}
          <M>{String.raw`T_0 = 1.4199 \pm 0.0004\ \text{s}`}</M>. Then <M>{String.raw`\alpha`}</M> is
          gradient over intercept, and its relative uncertainty is the two relative uncertainties
          added:
        </p>
        <Eq>{String.raw`\alpha = \frac{0.3747}{1.41993} = 0.264, \qquad \frac{\Delta\alpha}{\alpha} = \frac{0.017}{0.375} + \frac{0.0004}{1.420} = 4.5\%`}</Eq>
        <p>
          so <M>{String.raw`\alpha = 0.264 \pm 0.012`}</M>.
        </p>
      </GuideQ>

      <Fig
        num="5.1"
        id="fig-partb-stage-one"
        caption="Stage one. T against x for set 1. The best line, and the steepest and shallowest lines that still pass through every error bar, all drawn through the five points below 22°. The intercept is T₀, the gradient is T₀α. The hollow points sit above the line — that is the curvature, visible from the data alone."
      >
        <PartBStageOne />
      </Fig>

      <h3>Stage two: β</h3>
      <p>
        With <M>{String.raw`T_0`}</M> in hand, divide it out and divide by <M>{String.raw`x`}</M>:
      </p>
      <Eq>{String.raw`y = \frac{T/T_0 - 1}{x} = \alpha + \beta x + \cdots`}</Eq>
      <p>
        Another straight line: <M>{String.raw`y`}</M> against <M>{String.raw`x`}</M> has gradient{' '}
        <M>{String.raw`\beta`}</M>, and its intercept is <M>{String.raw`\alpha`}</M> again — a check
        on stage one for free.
      </p>
      <GuideQ q="Where do the error bars on y come from, and why are they so big at small angles?">
        <p>
          Three places: the timing (0.2 ms in <M>{String.raw`T`}</M>), the angle (through{' '}
          <M>{String.raw`\Delta x`}</M>), and <M>{String.raw`T_0`}</M> itself, which is only known to
          0.4 ms. All three are divided by <M>{String.raw`x`}</M>, and at 10°{' '}
          <M>{String.raw`x`}</M> is 0.0076 — so a 0.4 ms doubt in <M>{String.raw`T_0`}</M> becomes
          0.038 in <M>{String.raw`y`}</M>, bigger than the whole rise of the line. Adding the three,
          for set 2 with <M>{String.raw`T_0 = 1.41993\ \text{s}`}</M>:
        </p>
        <div className="guide-table">
          <table>
            <thead>
              <tr>
                <th>
                  <M>{String.raw`\varphi_0`}</M> (°)
                </th>
                <th>10</th>
                <th>20</th>
                <th>30</th>
                <th>40</th>
                <th>50</th>
                <th>60</th>
                <th>70</th>
                <th>77</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <M>{String.raw`y`}</M>
                </td>
                <td>0.266</td>
                <td>0.259</td>
                <td>0.264</td>
                <td>0.270</td>
                <td>0.279</td>
                <td>0.294</td>
                <td>0.311</td>
                <td>0.326</td>
              </tr>
              <tr>
                <td>
                  <M>{String.raw`\Delta y`}</M>
                </td>
                <td>0.083</td>
                <td>0.027</td>
                <td>0.015</td>
                <td>0.010</td>
                <td>0.008</td>
                <td>0.006</td>
                <td>0.005</td>
                <td>0.005</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          The low points are almost uninformative, and the error bars say so. That is what they are
          for: the lines get pinned by the points that can pin them.
        </p>
      </GuideQ>
      <GuideQ q="Draw the lines through all of set 2. What is β?">
        <p>
          Best <M>{String.raw`y = 0.248 + 0.210\,x`}</M>; steepest{' '}
          <M>{String.raw`y = 0.230 + 0.263\,x`}</M>; shallowest{' '}
          <M>{String.raw`y = 0.260 + 0.158\,x`}</M>. So
        </p>
        <Eq>{String.raw`\beta = 0.210 \pm 0.052, \qquad \text{intercept: } \alpha = 0.248 \pm 0.015`}</Eq>
      </GuideQ>

      <Fig
        num="5.2"
        id="fig-partb-stage-two"
        caption="Stage two. The same readings as y = (T/T₀ − 1)/x. The intercept is α and the gradient is β. The 70° and 77° points, hollow, climb above the fan."
      >
        <PartBStageTwo />
      </Fig>

      <h3>Are the lines straight?</h3>
      <p>
        The true values are <M>{String.raw`\alpha = 1/4`}</M> and{' '}
        <M>{String.raw`\beta = 9/64 = 0.141`}</M>, the real coefficients of the pendulum’s period.
        Neither interval above contains its true value: <M>{String.raw`0.264 \pm 0.012`}</M> stops
        short of 0.25, and <M>{String.raw`0.210 \pm 0.052`}</M> stops short of 0.141. Nothing was
        mismeasured. Both lines are bent, and a student without the answer can see it in their own
        data.
      </p>
      <GuideQ q="Stage one assumed that (T/T₀ − 1)/x is a constant, α. Is it, across set 1?">
        <p>
          Work it out for the top of set 1: at 35°, <M>{String.raw`y = 0.265`}</M>. Stage two’s
          intercept says that as <M>{String.raw`x \to 0`}</M> it is 0.248. So by 35° the{' '}
          <M>{String.raw`\beta x`}</M> term is already 7% of <M>{String.raw`\alpha`}</M> — more than
          the 4.5% uncertainty stage one claimed. Stage one’s straight line is really a gentle curve,
          and its gradient has absorbed part of <M>{String.raw`\beta`}</M>.
        </p>
        <p>
          The cure is to keep only the points where the neglected term is small next to the
          uncertainty. With <M>{String.raw`\beta \approx 0.2`}</M>, keeping{' '}
          <M>{String.raw`\beta x/\alpha`}</M> under about 3% means <M>{String.raw`x < 0.037`}</M> —
          release angles up to 22°.
        </p>
      </GuideQ>
      <GuideQ q="Is the stage-two graph a straight line?">
        <p>Take the slope between each pair of neighbouring points:</p>
        <div className="guide-table">
          <table>
            <thead>
              <tr>
                <th>between</th>
                <th>20–30°</th>
                <th>30–40°</th>
                <th>40–50°</th>
                <th>50–60°</th>
                <th>60–70°</th>
                <th>70–77°</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>slope</td>
                <td>0.14</td>
                <td>0.13</td>
                <td>0.15</td>
                <td>0.20</td>
                <td>0.22</td>
                <td>0.26</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          (10–20° comes out negative, but those two bars are wide enough to allow almost anything.)
          From 50° up the slope climbs steadily: the points curve upwards. That is the{' '}
          <M>{String.raw`\cdots`}</M> in the formula — the next term of the series — and a straight
          line drawn through it reads too steep. Drop 70° and 77°. Stopping at 50° instead would
          remove more of the curve, but it also throws away the points that pin the gradient, and the
          uncertainty in <M>{String.raw`\beta`}</M> nearly doubles. 60° is the compromise.
        </p>
      </GuideQ>

      <h3>The second pass</h3>
      <p>
        Stage one again, set 1 up to 22° only: best <M>{String.raw`T = 1.42015 + 0.3635\,x`}</M>,
        steepest <M>{String.raw`T = 1.41970 + 0.3998\,x`}</M>, shallowest{' '}
        <M>{String.raw`T = 1.42075 + 0.3271\,x`}</M>, so
      </p>
      <Eq>{String.raw`T_0 = 1.4202 \pm 0.0005\ \text{s}, \qquad \alpha = \frac{0.3635}{1.42015} = 0.256 \pm 0.026`}</Eq>
      <p>
        The uncertainty in <M>{String.raw`\alpha`}</M> has doubled — five points over a short range
        pin a gradient less well than eight over a long one — and that is the honest price of a line
        that is actually straight.
      </p>
      <p>
        Stage two again, set 2 up to 60°, with the new <M>{String.raw`T_0`}</M>: best{' '}
        <M>{String.raw`y = 0.247 + 0.179\,x`}</M>, steepest{' '}
        <M>{String.raw`y = 0.224 + 0.309\,x`}</M>, shallowest{' '}
        <M>{String.raw`y = 0.274 + 0.049\,x`}</M>, so <M>{String.raw`\beta = 0.18 \pm 0.13`}</M>.
      </p>
      <p>Reported to the precision the uncertainties support:</p>
      <Eq>{String.raw`T_0 = 1.4202 \pm 0.0005\ \text{s}, \qquad \alpha = 0.26 \pm 0.03, \qquad \beta = 0.18 \pm 0.13`}</Eq>
      <p>
        The simulation’s true values are{' '}
        <M>{String.raw`T_0 = 2\pi\sqrt{L/g} = 1.4202\ \text{s}`}</M>, <M>{String.raw`\alpha = 0.25`}</M>{' '}
        and <M>{String.raw`\beta = 0.141`}</M>, and all three intervals contain them. The first pass
        gave narrower intervals that did not. A tight answer that misses is worse than a wide one
        that brackets the truth.
      </p>

      <h3>What limited β</h3>
      <p>
        Not the timing. At 60° the bar on <M>{String.raw`y`}</M> is 0.0066, and 0.0044 of it comes
        from the angle — a half-degree doubt in <M>{String.raw`\varphi_0`}</M>. Timing ten periods
        instead of five would shrink the smallest part of the bar; reading the angle more finely,
        through the lens, would shrink the biggest.
      </p>
      <p>
        And there is a window. Below about 30° the <M>{String.raw`\beta x`}</M> term is too small
        next to the bars to measure; above about 60° the next term bends the line. Finding that
        window from your own data, rather than taking it on trust, is most of what this part of the
        experiment is for.
      </p>
    </>
  ),

  // Every number in this example comes from scripts/worked-example-microwave.mjs
  // at its fixed seed (2006), Part A of its output; Fig. 5.3 is its Table A.
  // Rerun it before changing any figure here. The seed was fixed before the
  // first run and not chosen for the result.
  'two-minima': (
    <>
      <p>
        Part A of the microwave experiment reflects the beam from a polymer slab of thickness{' '}
        <M>{String.raw`t`}</M> and asks for its refractive index. Part of the wave reflects from the
        front surface and part from the back, and the two interfere. The receiver output{' '}
        <M>{String.raw`S`}</M> is recorded against the angle of incidence{' '}
        <M>{String.raw`\theta`}</M>, from 30° to 70° in the goniometer’s 0.5° steps.
      </p>

      <h3>The readings</h3>
      <p>
        The caliper reads 0.005 cm with its jaws closed and 10.035 cm on the slab, so{' '}
        <M>{String.raw`t = 10.030 \pm 0.005\ \text{cm}`}</M>. The wavelength is given:{' '}
        <M>{String.raw`\lambda = 2.850 \pm 0.005\ \text{cm}`}</M>. At each angle the meter is read
        three times and the readings averaged. All 81 angles are in Fig. 5.3. Here are the
        readings around the two places where the output falls lowest:
      </p>
      <div className="guide-table">
        <table>
          <thead>
            <tr>
              <th>
                <M>{String.raw`\theta`}</M> (°)
              </th>
              <th>
                <M>{String.raw`S_1`}</M> (mA)
              </th>
              <th>
                <M>{String.raw`S_2`}</M> (mA)
              </th>
              <th>
                <M>{String.raw`S_3`}</M> (mA)
              </th>
              <th>
                mean <M>{String.raw`S`}</M> (mA)
              </th>
            </tr>
          </thead>
          <tbody>
            <tr><td>35.0</td><td>0.119</td><td>0.124</td><td>0.118</td><td>0.1203</td></tr>
            <tr><td>35.5</td><td>0.080</td><td>0.084</td><td>0.087</td><td>0.0837</td></tr>
            <tr><td>36.0</td><td>0.045</td><td>0.051</td><td>0.045</td><td>0.0470</td></tr>
            <tr><td>36.5</td><td>0.016</td><td>0.014</td><td>0.013</td><td>0.0143</td></tr>
            <tr><td>37.0</td><td>0.051</td><td>0.055</td><td>0.053</td><td>0.0530</td></tr>
            <tr><td>37.5</td><td>0.095</td><td>0.098</td><td>0.093</td><td>0.0953</td></tr>
            <tr><td>38.0</td><td>0.133</td><td>0.135</td><td>0.136</td><td>0.1347</td></tr>
            <tr><td>57.5</td><td>0.225</td><td>0.218</td><td>0.219</td><td>0.2207</td></tr>
            <tr><td>58.0</td><td>0.154</td><td>0.155</td><td>0.158</td><td>0.1557</td></tr>
            <tr><td>58.5</td><td>0.095</td><td>0.096</td><td>0.094</td><td>0.0950</td></tr>
            <tr><td>59.0</td><td>0.026</td><td>0.024</td><td>0.031</td><td>0.0270</td></tr>
            <tr><td>59.5</td><td>0.066</td><td>0.063</td><td>0.061</td><td>0.0633</td></tr>
            <tr><td>60.0</td><td>0.135</td><td>0.136</td><td>0.141</td><td>0.1373</td></tr>
            <tr><td>60.5</td><td>0.208</td><td>0.206</td><td>0.208</td><td>0.2073</td></tr>
          </tbody>
        </table>
      </div>

      <Fig
        num="5.3"
        id="fig-microwave-parta"
        caption="The whole scan. The output falls to a sharp minimum at 36.5° and again at 59.0°. The sides are straight rather than rounded because the meter reads amplitude, the square root of intensity, so each minimum can be read to the nearest division."
      >
        <MicrowavePartA />
      </Fig>

      <p>
        Each minimum is the lowest reading, with its neighbours on both sides well above it, so
        the true minimum lies within one division:{' '}
        <M>{String.raw`\theta_1 = 36.5 \pm 0.5^\circ`}</M> and{' '}
        <M>{String.raw`\theta_2 = 59.0 \pm 0.5^\circ`}</M>.
      </p>

      <GuideQ q="There are two minima, and the order of neither is known. How do you get n?">
        <p>
          The beam reflected from the front surface picks up an extra half wavelength, so a minimum
          is where the path difference is a whole number of wavelengths. Moving to a larger angle
          shortens the path difference, so if the first minimum has order <M>{String.raw`m`}</M>,
          the second has order <M>{String.raw`m - 1`}</M>:
        </p>
        <Eq>{String.raw`2t\sqrt{n^2 - \sin^2\theta_1} = m\lambda, \qquad 2t\sqrt{n^2 - \sin^2\theta_2} = (m-1)\lambda`}</Eq>
        <p>
          Two equations, two unknowns. Square both and subtract, and <M>{String.raw`n`}</M>{' '}
          disappears:
        </p>
        <Eq>{String.raw`\sin^2\theta_2 - \sin^2\theta_1 = \frac{(2m-1)\,\lambda^2}{4t^2}`}</Eq>
      </GuideQ>

      <p>
        With these readings, <M>{String.raw`\sin^2\theta_1 = 0.35381`}</M> and{' '}
        <M>{String.raw`\sin^2\theta_2 = 0.73474`}</M>, a difference of 0.38092, and{' '}
        <M>{String.raw`4t^2/\lambda^2 = 49.5418`}</M>. So
      </p>
      <Eq>{String.raw`2m - 1 = 18.872 \pm 0.567`}</Eq>

      <GuideQ q="18.872 is not an integer, and 2m − 1 must be odd. What do you do with it?">
        <p>
          Round it to the nearest odd integer, 19. So <M>{String.raw`m = 10`}</M> at the first
          minimum and 9 at the second. The order is exact: it has no uncertainty of its own.
        </p>
        <p>
          The rounding is safe because the uncertainty, ±0.567, is well inside the ±1 that would
          reach the next odd integer.
        </p>
      </GuideQ>

      <h3>The result</h3>
      <p>
        With the order known, either minimum gives <M>{String.raw`n`}</M>:
      </p>
      <Eq>{String.raw`n = \sqrt{\sin^2\theta + \left(\frac{m\lambda}{2t}\right)^2}`}</Eq>
      <p>
        That is 1.54023 from the first minimum and 1.53939 from the second. The uncertainty takes
        the general partial-derivative formula, one term each for <M>{String.raw`\theta`}</M>,{' '}
        <M>{String.raw`t`}</M> and <M>{String.raw`\lambda`}</M>:
      </p>
      <div className="guide-table">
        <table>
          <thead>
            <tr>
              <th></th>
              <th>36.5°, order 10</th>
              <th>59.0°, order 9</th>
              <th>mean</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>n</td><td>1.54023</td><td>1.53939</td><td>1.53981</td></tr>
            <tr><td>angle term</td><td>0.00271</td><td>0.00250</td><td>0.00184</td></tr>
            <tr><td>thickness term</td><td>0.00065</td><td>0.00053</td><td>0.00059</td></tr>
            <tr><td>wavelength term</td><td>0.00230</td><td>0.00186</td><td>0.00208</td></tr>
            <tr><td>in quadrature</td><td>0.00361</td><td>0.00316</td><td>0.00284</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        The mean is <M>{String.raw`1.53981 \pm 0.00284`}</M>, reported as
      </p>
      <Eq>{String.raw`n = 1.540 \pm 0.003`}</Eq>
      <p>The simulation’s true value is 1.54.</p>

      <h3>Which term dominates</h3>
      <p>
        For either minimum on its own, the angle term is the largest: 0.00271 and 0.00250. For the
        mean, the wavelength is: 0.00208, ahead of 0.00184 for the angle and 0.00059 for the
        thickness. The two angle readings are independent, so their terms combine in quadrature
        and halve. The thickness and the wavelength are the same numbers in both minima, so their
        terms simply average, and taking a second minimum does nothing to reduce them. At ±0.25°
        instead of ±0.5° the angle terms would halve, and the wavelength would lead everywhere.
      </p>
    </>
  ),

  // Every number in this example comes from scripts/worked-example-microwave.mjs
  // at its fixed seed (2006); the cross-seed figures from the same script
  // with SWEEP=1. Rerun it before changing any figure here. The seed was fixed
  // before the first run and not chosen for the result. This is the worked
  // example only: the dark current is on the experiment's deliberately-not-
  // provided list, so none of this goes in data/microwaveGuide.js.
  'straight-and-wrong': (
    <>
      <p>
        Part B of the microwave experiment sends the beam through two wax prisms with an air gap
        of width <M>{String.raw`d`}</M> between them, and asks for the refractive index of the
        wax. Across the gap the transmitted intensity falls as
      </p>
      <Eq>{String.raw`I_t = I_0\, e^{-2\gamma d}, \qquad \gamma = \frac{2\pi}{\lambda}\sqrt{n^2\sin^2\theta - 1}`}</Eq>
      <p>
        with <M>{String.raw`\theta = 60^\circ`}</M>, fixed by the prisms’ shape. The meter reads
        the amplitude of the wave, so the intensity is the square of the reading:{' '}
        <M>{String.raw`I = S^2`}</M>.
      </p>

      <h3>The readings</h3>
      <p>
        The gap runs from 0.6 cm to 1.4 cm in 0.1 cm steps, measured with the caliper after
        checking its zero. Two runs, each the mean of three meter readings. Before either, the beam
        is blocked and the meter read three times: 0.008, 0.009 and 0.011 mA. That is the dark
        current, <M>{String.raw`0.0093 \pm 0.0015\ \text{mA}`}</M>, and it is in every reading, so
        it is subtracted before squaring. The uncertainty in each <M>{String.raw`S`}</M> is half the
        difference between the two runs plus the dark current’s own, and{' '}
        <M>{String.raw`\Delta(\ln I) = 2\,\Delta S / S`}</M>.
      </p>
      <div className="guide-table">
        <table>
          <thead>
            <tr>
              <th>
                <M>{String.raw`d`}</M> (cm)
              </th>
              <th>run 1 (mA)</th>
              <th>run 2 (mA)</th>
              <th>
                <M>{String.raw`S`}</M> (mA)
              </th>
              <th>
                <M>{String.raw`\ln I`}</M>
              </th>
              <th>
                <M>{String.raw`\Delta(\ln I)`}</M>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr><td>0.600</td><td>0.3917</td><td>0.3890</td><td>0.3810</td><td>−1.930</td><td>0.015</td></tr>
            <tr><td>0.700</td><td>0.3323</td><td>0.3267</td><td>0.3202</td><td>−2.278</td><td>0.027</td></tr>
            <tr><td>0.800</td><td>0.2903</td><td>0.2817</td><td>0.2767</td><td>−2.570</td><td>0.042</td></tr>
            <tr><td>0.900</td><td>0.2383</td><td>0.2400</td><td>0.2298</td><td>−2.941</td><td>0.020</td></tr>
            <tr><td>1.000</td><td>0.2057</td><td>0.2163</td><td>0.2017</td><td>−3.202</td><td>0.068</td></tr>
            <tr><td>1.100</td><td>0.1770</td><td>0.1813</td><td>0.1698</td><td>−3.546</td><td>0.043</td></tr>
            <tr><td>1.200</td><td>0.1530</td><td>0.1513</td><td>0.1428</td><td>−3.892</td><td>0.033</td></tr>
            <tr><td>1.300</td><td>0.1330</td><td>0.1307</td><td>0.1225</td><td>−4.199</td><td>0.044</td></tr>
            <tr><td>1.400</td><td>0.1133</td><td>0.1150</td><td>0.1048</td><td>−4.511</td><td>0.045</td></tr>
          </tbody>
        </table>
      </div>

      <GuideQ q="The intensity falls exponentially with the gap. What do you plot to get a straight line, and what does its gradient give you?">
        <p>Take the natural log of both sides:</p>
        <Eq>{String.raw`\ln I_t = \ln I_0 - 2\gamma\, d`}</Eq>
        <p>
          So <M>{String.raw`\ln I`}</M> against <M>{String.raw`d`}</M> is a straight line of
          gradient <M>{String.raw`-2\gamma`}</M>. Plotting <M>{String.raw`\ln S`}</M> instead gives
          a line too, but half as steep, and a <M>{String.raw`\gamma`}</M> half the size.
        </p>
      </GuideQ>

      <p>
        Through every error bar: steepest gradient <M>{String.raw`-3.336`}</M>, shallowest{' '}
        <M>{String.raw`-3.147`}</M>, best <M>{String.raw`-3.242 \pm 0.094\ \text{cm}^{-1}`}</M>.
        Then
      </p>
      <Eq>{String.raw`\gamma = 1.621 \pm 0.047\ \text{cm}^{-1}, \qquad n = \frac{\sqrt{k^2 + \gamma^2}}{k\sin\theta}, \quad k = \frac{2\pi}{\lambda}`}</Eq>
      <p>
        The steepest and shallowest lines give 1.4480 and 1.4187, so
      </p>
      <Eq>{String.raw`n = 1.433 \pm 0.015`}</Eq>
      <p>
        The simulation’s true value is 1.434, inside the interval. The wavelength’s own uncertainty
        would add only 0.0009, so the lines are what limit this.
      </p>

      <h3>The same readings, dark current left in</h3>
      <p>
        Skip the blocked-beam readings and carry the same two runs through without subtracting
        anything. The log-linear plot is still straight. Over the near half of the range, 0.6 to
        1.0 cm, the gradient is <M>{String.raw`-3.076`}</M>; over the far half, 1.0 to 1.4 cm, it
        is <M>{String.raw`-3.071`}</M>. There is no bend to see.
      </p>
      <p>
        It is the wrong line. End to end it gives <M>{String.raw`n = 1.4075`}</M>, 1.6% below the
        corrected readings’ 1.4308 over the same span, and 1.9% below the true value. The dark
        current adds more to <M>{String.raw`\ln I`}</M> where the signal is small, and over this
        range the extra grows steadily with <M>{String.raw`d`}</M>, from 0.048 at 0.6 cm to 0.171 at
        1.4 cm, so it tilts the line rather than visibly curving it.
      </p>

      <Fig
        num="5.4"
        id="fig-microwave-partb"
        caption="Both sets of readings, ln I against d: filled with the dark current subtracted, hollow with it left in. Gradients −3.24 ± 0.09 and −3.07 per cm, giving n = 1.433 ± 0.015 and n = 1.408. The lower panel is the difference between them: it grows across the range, so the red line is tilted rather than bent, and its two halves give −3.08 and −3.07."
      >
        <MicrowavePartB />
      </Fig>
      <p>
        With this data, something does object. Without the dark current’s uncertainty the bars are
        narrower, and no straight line passes through all of them: they would have to be 1.60 times
        wider to admit one. But that is all the test reports — that the line is inconsistent with
        the scatter. It does not say the zero is wrong, and it does not say what to do about it.
      </p>
      <p>
        Nor can it be relied on to say even that much. Run the same experiment thirteen times, each
        with its own dark current and its own noise, and the uncorrected data fails the test in nine
        and passes cleanly in four. Where it passes, <M>{String.raw`n`}</M> is still 1.9% to 3.3%
        low. The failures do not follow the size of the dark current: one run at 0.0102 mA passes,
        while this one, at 0.0114 mA, fails. And correctly handled data fails the test once in the
        thirteen (by a factor of 1.16) on noise alone.
      </p>
      <p>
        That is a limit on the method, not a flaw in it. The every-bar test asks whether a line is
        consistent with the scatter of the points, and a wrong zero is consistent with itself: it
        shifts every reading the same way, run after run. Passing the test is not evidence that the
        answer is right. The only defence is measuring the zero, here by blocking the beam and
        reading the meter, before taking anything else.
      </p>
    </>
  ),
  // Every number in this example comes from scripts/disk-verify.mjs: check 11
  // for its own table, both fits, the zero check, Part B's value and the
  // propagation; check 4 for Part B's spread; check 5 for the intercept test's
  // false-positive rate; check 8 for the corner the addition is judged at;
  // check 9 for how the total moves with the student's sampling. The seed
  // (24001) and the rim zero (+0.65 deg) were fixed before the check's first
  // run and not chosen for the result.
  // Rerun the check before changing any figure here. The 5 deg set is the
  // reference sampling, and the answer states it because check 9 shows the
  // total moves with the student's choice. No figure: check 11 measures the
  // offset's residual curve at 1.1e-3 against a 0.9e-3 scatter, so a residual
  // plot would show the screen's rounding, not the zero.
  'hidden-zero': (
    <>
      <p>
        Part A of the glass disk experiment sends a laser beam into the edge of a glass disk and
        follows the beam that leaves on its third encounter with the rim. The entry point is set on
        the disk’s graduated rim, where the angle of incidence <M>{String.raw`\alpha`}</M> is read;
        the exit beam is caught on a remote screen, where its deviation{' '}
        <M>{String.raw`\delta`}</M> is read. Both scales are read to half a degree. Here is one
        session’s thirteen readings, every five degrees from 15° to 75°. The spot is followed as
        the disk is translated, so the deviation is counted cumulatively and may pass a full turn:
        the last row reads 363.0°, three degrees beyond 360°, not 3.0°.
      </p>

      <h3>The readings</h3>

      <GuideQ q="The screen measures δ, but Snell’s law needs the angle inside the glass, β. How do you get β?">
        <p>The experiment gives two relations, the deviation and the refraction:</p>
        <Eq>{String.raw`\delta = 2\alpha + (N - 1)(180^\circ - 2\beta), \qquad \sin\alpha = n\sin\beta`}</Eq>
        <p>
          With <M>N = 3</M> the first becomes{' '}
          <M>{String.raw`\delta = 2\alpha + 360^\circ - 4\beta`}</M>, so
        </p>
        <Eq>{String.raw`\beta = \frac{2\alpha + 360^\circ - \delta}{4}`}</Eq>
        <p>
          That gives <M>{String.raw`\beta`}</M> for every row from the two readings alone, before
          anything is fitted.
        </p>
      </GuideQ>

      <div className="guide-table">
        <table>
          <thead>
            <tr>
              <th><M>{String.raw`\alpha`}</M> (°)</th>
              <th><M>{String.raw`\delta`}</M> (°)</th>
              <th><M>{String.raw`\beta`}</M> (°)</th>
              <th><M>{String.raw`\sin\alpha`}</M></th>
              <th><M>{String.raw`\sin\beta`}</M></th>
            </tr>
          </thead>
          <tbody>
            <tr><td>15.0</td><td>353.5</td><td>9.13</td><td>0.25882</td><td>0.15859</td></tr>
            <tr><td>20.0</td><td>351.5</td><td>12.13</td><td>0.34202</td><td>0.21005</td></tr>
            <tr><td>25.0</td><td>350.0</td><td>15.00</td><td>0.42262</td><td>0.25882</td></tr>
            <tr><td>30.0</td><td>348.0</td><td>18.00</td><td>0.50000</td><td>0.30902</td></tr>
            <tr><td>35.0</td><td>347.0</td><td>20.75</td><td>0.57358</td><td>0.35429</td></tr>
            <tr><td>40.0</td><td>346.5</td><td>23.38</td><td>0.64279</td><td>0.39675</td></tr>
            <tr><td>45.0</td><td>346.5</td><td>25.88</td><td>0.70711</td><td>0.43641</td></tr>
            <tr><td>50.0</td><td>347.0</td><td>28.25</td><td>0.76604</td><td>0.47332</td></tr>
            <tr><td>55.0</td><td>348.5</td><td>30.38</td><td>0.81915</td><td>0.50566</td></tr>
            <tr><td>60.0</td><td>350.5</td><td>32.38</td><td>0.86603</td><td>0.53546</td></tr>
            <tr><td>65.0</td><td>353.5</td><td>34.13</td><td>0.90631</td><td>0.56100</td></tr>
            <tr><td>70.0</td><td>357.5</td><td>35.63</td><td>0.93969</td><td>0.58248</td></tr>
            <tr><td>75.0</td><td>363.0</td><td>36.75</td><td>0.96593</td><td>0.59832</td></tr>
          </tbody>
        </table>
      </div>

      <GuideQ q="What do you plot, and what should the plot show?">
        <p>
          Snell’s law is <M>{String.raw`\sin\alpha = n\sin\beta`}</M>, so plot{' '}
          <M>{String.raw`\sin\alpha`}</M> against <M>{String.raw`\sin\beta`}</M>. The points should
          lie on a straight line through the origin, with gradient <M>n</M>.
        </p>
      </GuideQ>

      <p>The thirteen points lie on a line. A least-squares fit gives</p>
      <Eq>{String.raw`\sin\alpha = 0.0046 + 1.6078\,\sin\beta`}</Eq>
      <p>
        with a standard error of 0.0021 on the gradient. The points sit close to the line, and the
        intercept is 0.0046. Reported as the fit supports,
      </p>
      <Eq>{String.raw`n = 1.608 \pm 0.002`}</Eq>

      <p>
        It is wrong. Part B, the mean of its N = 4 and N = 5 answers in the same session on the same
        disk, gives <M>{String.raw`n = 1.6202 \pm 0.0014`}</M>. The two answers differ by 0.0124,
        nearly five times the combined standard error they quote, so they cannot both be right. The
        Part A fit gives no warning: the line is straight, the scatter is small, and the gradient’s
        standard error is 0.0021 against a shift of 0.012. The disagreement is the only sign that
        anything is wrong.
      </p>

      <h3>The zero</h3>

      <GuideQ q="Part A and Part B share the disk but not this reading. Which reading could carry a constant offset, and what would check it?">
        <p>
          <M>{String.raw`\alpha`}</M> is an absolute reading. The disk is set by the rim’s own scale,
          so wherever that scale’s zero sits, every <M>{String.raw`\alpha`}</M> carries it.{' '}
          <M>{String.raw`\delta`}</M> is not: it is the angle between the exit beam and the screen’s
          axis, and the axis is set by the undeviated beam. A rotation of the printed scale moves
          every <M>{String.raw`\alpha`}</M> and no <M>{String.raw`\delta`}</M>.
        </p>
        <p>
          The check is to take the disk out and let the beam cross the rim undeviated, where the
          scale should read 0°. It reads +0.5°, so every{' '}
          <M>{String.raw`\alpha`}</M> in the table is half a degree too large.
        </p>
      </GuideQ>

      <p>
        Subtract 0.5° from each <M>{String.raw`\alpha`}</M>, recompute{' '}
        <M>{String.raw`\beta`}</M> from the same <M>{String.raw`\delta`}</M>, and refit:
      </p>
      <Eq>{String.raw`n = 1.6181 \pm 0.0019, \qquad \text{intercept } 0.0008`}</Eq>
      <p>
        The line is as straight as it was. The intercept has fallen from 0.0046 to 0.0008, so the
        offset was showing there too; but that is a clue in hindsight, not a test, because with no
        offset at all a two-standard-error test on the intercept fires in about a third of sessions.
        The answer now sits 0.00186 from the true index, 1.62 — only 0.00005 inside the fit’s own
        standard error of 0.00191. That is luck, and the interval has to cover the session that
        draws a worse one.
      </p>

      <h3>The propagation</h3>

      <p>
        The check is read to the rim’s half division, so the 0.5° it found could itself be out by a
        quarter of a degree. The fit’s error says nothing about that: it measures the scatter of the
        thirteen points about their line, while the quarter degree is a possible fixed offset in
        every <M>{String.raw`\alpha`}</M>, shifting the line without widening it.
      </p>

      <GuideQ q="How far does a quarter degree of leftover offset move n, and how does it combine with the fit error?">
        <p>
          At this sampling the gradient moves 0.02101 per degree of rim offset, so a quarter of a
          degree moves it
        </p>
        <Eq>{String.raw`0.02101 \times 0.25^\circ = 0.0053`}</Eq>
        <p>
          That is a bound, not a standard uncertainty: the leftover is one fixed offset somewhere in
          ±0.25°, and a session can sit at the end of it. It adds to the fit error rather than
          combining in quadrature:
        </p>
        <Eq>{String.raw`n = 1.6181 \pm (0.0019 + 0.0053) = 1.6181 \pm 0.0072`}</Eq>
      </GuideQ>

      <p>
        Quadrature is the guide’s usual rule, and it is the wrong tool here. This residual is a
        bound on one fixed unknown, not a scatter of independent readings, and the guide’s{' '}
        <Link href={guideHref('error-analysis')}>error analysis</Link> is where that distinction is
        drawn. At the far end of the check — a full 0.25° left, with the smallest fit error a session
        at this sampling produces, 0.0013 — the corrected answer sits 0.0064 from the true index.
        Against that:
      </p>
      <div className="guide-table">
        <table>
          <thead>
            <tr>
              <th>combination</th>
              <th>quoted</th>
              <th>against 0.0064</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>the fit error alone</td><td>0.0013</td><td>short by 0.0051</td></tr>
            <tr><td>fit and bound in quadrature</td><td>0.0054</td><td>short by 0.0009</td></tr>
            <tr><td>fit and bound added</td><td>0.0066</td><td>covers by 0.0002</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        Quadrature adds only a second-order 0.0002 to the bound; adding brings the fit error itself,
        0.0013, and that is what covers the corner. A session does not sample this term: it sits
        wherever the rim’s zero leaves it, and the answer has to hold at the far end.
      </p>

      <p>So, from thirteen readings at five-degree steps:</p>
      <Eq>{String.raw`n = 1.618 \pm 0.007`}</Eq>
      <p>
        The bench’s offset here was +0.65°, so the check’s 0.5° left 0.15° in the data, inside the
        quarter degree the check can leave.
      </p>

      <h3>What the interval does not cover</h3>

      <p>
        Even that interval is not a guarantee. With no offset at all, the rim’s and the screen’s
        rounding still move the fitted gradient by 0.0008 — 1.6208 against 1.6200 — and neither term
        above contains it. A fit’s standard error measures scatter about its own line, so it does not
        grow to cover a fixed bias, and the bound is half a rim division of the offset, not of the
        rounding. Nothing in the procedure reveals it. The same calculation, repeated for the other
        reading sets the task allows, finds three of the eight where the sum falls short of the worst
        corner (six, nine and twenty-five readings) by up to 0.0004; the five-degree set above clears
        it by 0.0002. A student can do every step correctly and still quote an interval that misses.
        That is what a systematic in the instruments does, and the write-up should name it rather
        than widen the bar after the fact.
      </p>

      <p>
        Part B is the last word. It measures <M>{String.raw`\beta`}</M> from the positions of the
        spots around the rim, so it never reads <M>{String.raw`\alpha`}</M> and never meets the zero:
        1.6202 in the session where Part A first said 1.608. Part A’s first answer was wrong, and its
        error bar said otherwise; the corrected answer is nearly right; Part B is right.
      </p>
    </>
  ),
  // Every number in this example comes from scripts/disk-verify.mjs: check 12
  // for the scans, vertices, spot positions, regressions and both answers;
  // check 4 for the session-to-session spread and the ±20° comparison. Check 12
  // is check 11's session continued: Part A's rows draw from seed 24001 and the
  // Part B draws that follow from 24002, so this pair is the one Part A's
  // example quotes. The rim zero is the same +0.65 deg. Rerun the check before
  // changing a figure here.
  // One figure, Fig. 5.5: the scan earns it because the coarse bottom is flat
  // to the screen's division and the fine scan is what locates the vertex.
  // The positions against k stay in the text: their residuals are only the
  // rim's half division (check 12), so a plot would show a straight line and
  // nothing else.
  'minimum-window': (
    <>
      <p>
        Part B of the glass disk experiment sends the same beam into the same disk and follows the
        beams that leave on its fourth and fifth encounters with the rim. It never reads the angle
        of incidence <M>{String.raw`\alpha`}</M>. Instead it scans the deviation{' '}
        <M>{String.raw`\delta`}</M> against the rim reading <M>r</M>, finds the minimum of that
        curve, and at the minimum records where the spots sit around the rim. The answer comes from
        the spacing of those spots. This is the same session as Part A's worked example, with the
        rim's printed zero at +0.65°.
      </p>

      <h3>The scan</h3>

      <p>
        The coarse scan takes the rim reading in 5° steps from 5° to 85°. For <M>N = 4</M> the
        deviation falls from 532.5° at 5° to 466.0° at 60°, then rises to 481.0° at 85°. For{' '}
        <M>N = 5</M> it falls from 708.0° at 5° to 576.5° at 70° and rises to 585.0° at 85°. Both
        curves are smooth and both have a minimum.
      </p>

      <GuideQ q="The coarse scan puts the minimum somewhere between two readings. Why is that not enough?">
        <p>
          Because the bottom is flat. At <M>N = 4</M> the readings at 60° and 65° are both 466.0°;
          at <M>N = 5</M> the readings at 70° and 75° differ by half a degree, which is the screen's
          own resolution. A parabola through the coarse points would put the vertex wherever that
          rounding left it. The screen reads <M>{String.raw`\delta`}</M> to 0.5°, so the scan has to
          be fine enough that the curvature is larger than the rounding.
        </p>
      </GuideQ>

      <p>
        The fine scan takes 1° steps over a 20° span centred where the coarse scan flattened: 53° to
        73° for <M>N = 4</M>, where 60° and 65° tied, and 60° to 80° for <M>N = 5</M>. A parabola
        fitted to each set gives vertices at 63.55° and 71.27°. The bench is set to the nearest half
        degree, 63.5° and 71.5°, because that is what the rim can be read to.
      </p>

      <Fig
        num="5.5"
        id="fig-disk-scan"
        caption="Deviation δ against the rim reading r, for N = 4 and N = 5. The upper panel in each column is the coarse 5° scan; the lower panel zooms in on the 1° scan near the minimum, with the screen's half-degree reading as an error bar. The dashed line is the fitted vertex, 63.55° and 71.27°; the answer uses the settings 63.5° and 71.5°. The coarse bottom is flat to a screen division, which is why the fine scan is needed."
      >
        <DiskScan />
      </Fig>

      <p>
        The vertices are not the true minima: those are 63.87° and 71.44° on the rim, so the fitted
        vertex is 0.31° and 0.17° low. That does not matter for <M>n</M>, because the vertex only
        says where to stop and record the spots. The value of <M>n</M> comes from the spots
        themselves.
      </p>

      <h3>The spots</h3>

      <GuideQ q="How do seven positions around the rim give the angle inside the disk?">
        <p>
          Every chord inside the disk meets the rim at the same angle{' '}
          <M>{String.raw`\beta`}</M>, so each encounter advances the impact point by the same angle{' '}
          <M>{String.raw`\gamma = 180^\circ - 2\beta`}</M>. The seven readings are therefore{' '}
          <M>{String.raw`\alpha + k\gamma`}</M> for <M>k = 0</M> to 6, and a straight line through
          them against <M>k</M> has gradient <M>{String.raw`\gamma`}</M>.
        </p>
        <p>
          At 63.5° the <M>N = 4</M> readings are 63.5°, 177.0°, 290.0°, 403.5°, 516.5°, 630.0° and
          743.0°. The gradient is <M>{String.raw`113.25^\circ \pm 0.028^\circ`}</M>, so{' '}
          <M>{String.raw`\beta = (180^\circ - 113.25^\circ)/2 = 33.375^\circ`}</M>. At 71.5° the{' '}
          <M>N = 5</M> readings are 71.5°, 180.0°, 289.0°, 397.5°, 506.0°, 614.5° and 723.0°;
          their gradient is <M>{String.raw`108.59^\circ \pm 0.031^\circ`}</M>, so{' '}
          <M>{String.raw`\beta = 35.705^\circ`}</M>.
        </p>
      </GuideQ>

      <p>
        The readings pass a full turn because the spot is followed around the rim, so the line is
        fitted to the unwrapped positions, not to the readings modulo 360°. The largest residual is
        0.143° at <M>N = 4</M> and 0.232° at <M>N = 5</M>, both inside the rim's half division. A
        plot of the positions against <M>k</M> would therefore show a straight line and nothing
        else, which is why the figure is the scan and the positions stay in the text.
      </p>

      <h3>The index from β alone</h3>

      <GuideQ q="At the minimum, how do you get n from β without using α?">
        <p>
          Differentiate <M>{String.raw`\delta = 2\alpha + (N - 1)(180^\circ - 2\beta)`}</M> at the
          minimum. <M>{String.raw`d\delta/d\alpha = 0`}</M> gives{' '}
          <M>{String.raw`d\beta/d\alpha = 1/(N - 1)`}</M>; differentiating Snell's law gives{' '}
          <M>{String.raw`\cos\alpha = n\cos\beta/(N - 1)`}</M>. Square both and add, and{' '}
          <M>{String.raw`\alpha`}</M> disappears:
        </p>
        <Eq>{String.raw`\frac{1}{n^2} = \sin^2\beta + \frac{\cos^2\beta}{(N - 1)^2}`}</Eq>
        <p>
          So <M>n</M> follows from <M>{String.raw`\beta`}</M> and <M>N</M> alone. For{' '}
          <M>N = 4</M>, <M>{String.raw`\beta = 33.375^\circ`}</M> gives{' '}
          <M>{String.raw`n = 1.62197 \pm 0.00042`}</M>; for <M>N = 5</M>,{' '}
          <M>{String.raw`\beta = 35.705^\circ`}</M> gives{' '}
          <M>{String.raw`n = 1.61834 \pm 0.00051`}</M>. The errors are the regressions' own,
          propagated through <M>{String.raw`\beta`}</M>.
        </p>
      </GuideQ>

      <p>
        The two answers differ by 0.00363 and their mean is 1.62016. The mean's fit error is
        0.00033, but that is not the uncertainty to quote: it measures the scatter of the seven
        spots about their line, not the spread of the whole experiment from session to session.
        Repeating the whole procedure 2000 times gives a spread of 0.00138, so the answer is
      </p>
      <Eq>{String.raw`n = 1.6202 \pm 0.0014`}</Eq>
      <p>
        Quoting the fit error alone would claim a precision the method does not have. The
        simulation's true index is 1.6200, inside the interval.
      </p>

      <h3>The window</h3>

      <GuideQ q="The scan could be twice as wide. What would that buy, and what would it cost?">
        <p>
          Rescan the same session over ±20° instead of ±10°: 41 points per order, vertices at
          63.03° and 70.83°, and <M>{String.raw`n = 1.62660`}</M> and <M>1.62513</M>. In this
          session that moves <M>n</M> by +0.00463 at <M>N = 4</M> and +0.00678 at <M>N = 5</M>,
          and their mean, 1.62586, is 0.00571 above the ±10° answer. It is not this session's bad
          luck: across 2000 sessions the wider window's bias is 0.0061 higher at <M>N = 4</M> and
          0.0038 higher at <M>N = 5</M>, and the average's bias grows from +0.0019 to +0.0069.
        </p>
        <p>
          The spread does not fall. At <M>N = 5</M> it stays at 0.0017; for the average it moves
          from 0.0014 to 0.0012, not enough to buy back the bias. The spread is set by the rounding
          of the seven spots, not by how many scan points locate the vertex. Widening the window
          only fits the parabola over a range where <M>{String.raw`\delta(\alpha)`}</M> is no longer
          symmetric, so the vertex moves and the answer shifts with it.
        </p>
      </GuideQ>

      <h3>Why the zero does not reach this answer</h3>

      <p>
        The rim's printed zero is +0.65° in this session, so every reading in the scan and every
        spot position is 0.65° high. The scan's minimum is therefore at 63.87° on the rim rather
        than 63.22°, and the vertex moves with the zero. But the seven positions move with it too,
        and <M>{String.raw`\gamma`}</M> is a difference of positions, so the zero cancels: the
        regression's intercept absorbs it and the gradient does not change. The index comes from{' '}
        <M>{String.raw`\beta`}</M>, which comes from <M>{String.raw`\gamma`}</M>, not from the
        vertex's reading. The zero never enters the answer.
      </p>
      <p>
        That is the contrast with{' '}
        <Link href={guideHref('worked-examples', 'hidden-zero')}>Part A's worked example</Link>. Part
        A reads <M>{String.raw`\alpha`}</M> on the same rim, so the zero shifts every{' '}
        <M>{String.raw`\alpha`}</M> and tilts its <M>{String.raw`\sin\alpha`}</M> against{' '}
        <M>{String.raw`\sin\beta`}</M> line. Part B reads only differences of rim positions, and
        uses the screen only to find where to stop. In this session Part A's uncorrected fit gave{' '}
        <M>{String.raw`n = 1.608 \pm 0.002`}</M> and its corrected answer{' '}
        <M>{String.raw`1.6181 \pm 0.0072`}</M>; Part B gives <M>{String.raw`1.6202 \pm 0.0014`}</M>.
        The zero check that rescued Part A is not needed here, and the answer is more precise
        without it.
      </p>
    </>
  ),

  // The four stages the dispersion experiment's problem pane used to carry.
  // Method belongs in the guide, so they live here and are generic; each has a
  // screenshot slot for the drawing to be added later.
  'worked-measurement': (
    <>
      <p>
        A worked example starts with readings, not with a graph. Read each instrument to its own
        resolution, write the unit in the heading, and put down the uncertainty at the same time —
        not afterwards, from memory. Where a reading is a difference of two marks, or where the
        instrument has a zero you can check, make that check before the main run and record what
        it read.
      </p>
      <p>
        A repeat at one setting is cheap and tells you how well you can place a reading. It says
        nothing about a fixed offset: only a zero check or a second method can do that.
      </p>
      <p>
        More in the guide: <Link href={guideHref('measurement')}>Measurement and devices</Link>.
      </p>
      <GuideSlot caption="A reading taken from the bench, with its uncertainty written beside it." />
    </>
  ),

  'worked-data': (
    <>
      <p>
        Give each reading its own row and keep the raw value as it came off the instrument;
        calculated columns come after the raw ones, never instead of them. Put the symbol and the
        unit in the heading and keep the same precision down a column. Repeats go in adjacent
        columns with the mean beside them, so the spread is visible rather than hidden inside one
        number.
      </p>
      <p>
        More in the guide: <Link href={guideHref('tabulation')}>Tabulation</Link>.
      </p>
      <GuideSlot caption="A results table with raw readings, units in the headings and calculated columns." />
    </>
  ),

  'worked-plotting': (
    <>
      <p>
        Choose the axes from the relation you are testing, not from the columns you happen to
        have. If the relation is not a straight line, linearise it first and plot the quantity
        that should be linear. Every point whose uncertainty you can estimate gets error bars,
        and the line is drawn through the bars, not through the points alone.
      </p>
      <p>
        More in the guide: <Link href={guideHref('graphing')}>Graphing</Link>.
      </p>
      <GuideSlot caption="A graph with error bars, the line of best fit and the worst acceptable lines." />
    </>
  ),

  'worked-data-analysis': (
    <>
      <p>
        Read the gradient and intercept from the line, with the steepest and shallowest lines
        giving the uncertainty. Carry that uncertainty through the relation to the result, add
        the terms that are independent, and quote the result to the precision the uncertainty
        supports. Say which term dominates, and name any systematic the check left behind.
      </p>
      <p>
        More in the guide:{' '}
        <Link href={guideHref('error-analysis')}>Error analysis</Link>.
      </p>
      <GuideSlot caption="One quantity carried through to a result with its uncertainty." />
    </>
  ),
};
