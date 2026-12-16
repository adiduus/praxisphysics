# Waves and optics — three experiments

One quantity, six methods. Every experiment determines a refractive index, and
each does it a different way, so the series answers a real question: how many
ways can you measure one number, and which is best?

| | method | skill it teaches |
|---|---|---|
| 1A | disk, Snell's law | straight-line gradient; a zero error that biases the answer without widening the uncertainty |
| 1B | disk, minimum deviation | locating a minimum by fitting a scan; eliminating the worst-measured quantity; the same zero error cancelling; more data is not always better: widening the fitting window buys no spread and costs bias |
| 2 | prism, dispersion | angle inferred from two lengths; arctan propagation; Cauchy fit |
| 3A | thin film interference | eliminating an unknown by squaring and subtracting; an integer order as a constraint; which uncertainty term dominates |
| 3B | frustrated total internal reflection | exponential decay on a log-linear plot; a systematic with no graphical signature |

Nothing repeats except the straight-line fit in 1A, which is the deliberate
warm-up. Experiments 1 and 3 each pair two methods on one apparatus, the
second better than the first; experiment 2 stands alone.

---

## Build order

**Experiment 3 first**, then 1, then 2 — which is the opposite of what the
physics difficulty suggests.

Microwaves are not drawn. There is no beam to render: the student sees a
goniometer, a sample, and a number on a multimeter. The physics is a formula
evaluated at whatever geometry is set. Experiment 1 needs a beam drawn inside
glass and multiple internal reflections fading around a rim; experiment 2 needs
four spectral lines at four deviations. So experiment 3 is the most physics per
unit of rendering work, and it reuses the existing digital-readout instrument
pattern directly.

For each one, the order within it is the same as the pendulum: model and verify
script first, then the guide content and the task, then the bench. Steps one to
three need no rendering and can be finished and checked before any component
exists.

## New instrument classes

- **Multimeter** — a digital readout of an arbitrary signal, with resolution and
  noise. Closest existing thing is the circuits voltmeter.
- **Vernier caliper** — reading a vernier is a classic olympiad skill and no
  instrument on the site has one. Needed for the slab thickness in 3A and the
  air gap in 3B, and it carries a session-seeded jaw zero in both.
- **Goniometer** — two arms rotating independently about a common centre, each
  against the same angular scale.
- **Measuring tape** — long-range length reading against a distant screen, with
  the spot locatable to a couple of millimetres.
- **Remote screen** — a millimetre-ruled screen at a fixed distance, reading the
  deviation of an exit beam. Experiment 1's Part B is impossible without it: at
  the rim the deviation is good to about 4 degrees, at the screen to a quarter
  of a degree (read to 0.5°; a millimetre rule at 50 cm would allow about
  0.1°), and Part B lives near a stationary point where that is the whole
  difference.

The graduated circular table in experiment 1 is the pendulum's angle plate at a
different scale, including its session-seeded printed-zero offset.

---

# Experiment 1 — the refractive index of a disk

Fixed laser, a glass disk on a translation stage, a graduated circle printed
around the disk's rim, and a remote screen. One apparatus, two methods. The
second is the more precise at the sampling the worked example uses (±0.0014
against ±0.0019) and, unlike the first, unaffected by the rim's zero. Part A's
fit error shrinks as the student takes more readings (check 9); its zero does
not.

Adapted from IPhO 2019 (Israel), experimental problem, Part A.

**The disk.** n = 1.6200 (dense flint), radius 6 cm. Critical angle 38.12°.

**The rim scale.** 1° divisions, numbered every 10°, with 0° where the beam
axis meets the rim, so a point's reading *is* the angle of incidence there:
α = the entry point's position, and b = R sin α. There is no separate
protractor. It carries a session-seeded printed-zero offset of 0.5° to 1.0°,
sign random, as the pendulum's angle plate does.

**The zero check.** With no disk mounted, the undeviated beam crosses the rim
where the scale should read 0°. Reading it there gives the offset, to the rim's
half degree, exactly as the caliper's closed jaws and the goniometer's
source-arm index do. The bench allows it; nothing says to do it.

The offset is never under 0.5° so that Part A and Part B disagree by 2σ or more
in essentially every session, and that disagreement is what should send a
student looking. Rechecked with the 0.5° screen: at −0.3° the gap is 2.3σ on
average but under 2σ in 29% of sessions, and 6% of all negative-zero sessions
over 0.3°–1.0° fall short. At 0.5°–1.0° every session clears 2σ (95% at
exactly −0.5°).

**The remote screen.** Carries a millimetre scale and reads the deviation δ of
the exit beam. It is what makes Part B work: read off the rim instead and δ is
good to about ±4°, which is useless near a stationary point. The screen is read
to 0.5°, so δ is good to ±0.25°. That is conservative: a millimetre rule at
50 cm would read δ to about 0.1°. The screen must present δ cumulatively, not
modulo 360°: Part A's worked example ends at 363.0°, because the spot is followed while
the disk is translated and the count carries past a full turn. A screen that
showed 3.0° would make that row's β nonsense, so the example's table cannot be
taken on a bench that wraps.

**Spot brightness.** B3 reads seven spots at each order, and the bench has to
show them dimming outwards. The physics sets the falloff: the beam meets the
rim from inside at β, below the critical angle (38.12°), so nothing is totally
internally reflected — most of the light leaves at each encounter and the
reflected fraction carries on. That fraction is the internal reflectance: 0.202
at the N = 5 minimum (β = 35.65°) and 0.127 at N = 4's (β = 33.44°). The seven
spots therefore fall by that factor each time — at N = 5, 0.80, 0.16, 0.032,
0.0065, 0.0013, 0.00027, 0.00005, the last about 1/15000 of the first; at
N = 4 the same seven span about five orders. Four orders is already more
contrast than a canvas shows literally, so the renderer compresses the dimming
rather than drawing the ratios. Each order is compressed on its own, all seven
spots findable and each visibly dimmer than the last. Nothing is clamped to a
common floor: a floor would invert the comparison between orders, because N = 4
falls faster and its outer spots would end up level with N = 5's. Brightness
here is indicative, not quantitative. Nothing in the experiment measures it —
B3 records where the spots are, not how bright — and every number the student
reports comes from positions. That is what makes the compression honest. It is
also a constraint on future work: no method on this bench may read intensity
off the compressed scale; a task that needs brightness as data needs an
instrument and an uncompressed scale first. From `scripts/disk-verify.mjs`,
check 10.

**The convention.** Following IPhO, N is the number of times the beam meets the
disk–air interface, so N − 2 internal reflections, and

    δ = 2α + (N − 1)(180° − 2β)

This is the textbook deviation plus a constant 180°. The constant drops out of
dδ/dα, so the minimum condition is unaffected. Use IPhO's form, because the
whole of Part B is built on differentiating it.

## Part A — Snell's law

Set a series of angles of incidence from about 15° to 75°. At each, read α off
the rim scale and δ off the screen for N = 3, then get β from the relation
above. Plot sin α against sin β: a straight line through the origin, gradient n.

**The systematic.** α is an absolute reading, so it carries the printed-zero
offset; δ is read against the beam axis on the screen, so it does not. The
offset therefore enters both axes unequally and the gradient moves. Nothing
says so.

**Expected:** ±0.0016 to ±0.0027 from the fit, depending on how many readings
the student takes (check 9), but if the offset is never found the gradient is
wrong in a direction set by its sign, and the sign is random, so half of all
sessions get each:

- a positive zero gives **1.605, low by 0.015** (1.607 at +0.65°);
- a negative zero gives **1.635, high by 0.015** (1.633 at −0.65°).

With no offset the method itself gives 1.6208, so the rounding of the rim and
screen costs under 0.001. The student's honest uncertainty does not contain
the true value — the same trap as the microwave's dark current, and the reason
this part exists.

**Expected after the check:** 1.6200 with the fit's own error at the bound, 0.0013
to 0.0019, and the 0.0053 bound the check leaves (half a rim division) — quoted
as the fit error *plus* the bound, ±0.0066 at the smallest fit error. Those are
the 5° reference sampling's numbers; check 9 shows both terms move with the
student's choice, and the total with them. Both terms appear in the answer, and
the second is not combined the way the guide combines uncertainties elsewhere;
see "The propagation is a step" below. Figures from `scripts/disk-verify.mjs`,
check 8.

**How it is found.** Not from the graph. Part B gives 1.622 whatever the
offset, and in one session the two answers disagree by 5.9σ on average for a
positive zero and 4.8σ for a negative one, with every session at 2σ or more;
the weakest point, −0.5°, averages 3.0σ. That disagreement is what sends a
student back to the rim, and the zero check is what they find there.

**What the zero check recovers.** The check is read to the rim's half degree,
so it leaves up to ±0.25° of offset behind, and the fit's error bar knows
nothing about it. Across the range in 0.05° steps the corrected Part A comes out
at 1.6151 to 1.6264 against a fit error of ±0.0015 to ±0.0019. It contains
1.6200 only when the offset happens to sit on a half-degree mark (1.6206 to
1.6208). At either end of the range it does not: 1.6151 is 3σ low and 1.6264 is
4σ high. Over sessions as they are actually drawn (check 8b) the corrected
answer is inside the fit error alone in 20% of them, inside fit plus bound in
quadrature in 76%, and inside fit plus bound added linearly in 87% — one-sigma
bars throughout, so 68% is a perfect Gaussian's score and the fit alone is far
below it. So making the check is not enough: the check's own ±0.25° has to be
carried into the answer.

The decision is made at the bound, not on average (checks 8c–8d). The residual
is a limit on a fixed unknown — uniform on ±0.25°, not Gaussian — so it is
judged at ±0.25°, both signs. n moves 0.02101 per degree of offset (the fitted
trend of check 5's ideal gradient), so the propagated term is
0.02101 × 0.25 = 0.0053 in n. The corrected answer at the worst corner sits
0.0064 from n: 0.0011 more than that term, because the instruments' rounding
still costs 0.0008 with no residual at all, and a single k cannot carry the
curve. Against the smallest fit error at the corner, 0.0013:

| combination | quoted | against 0.0064 |
|---|---|---|
| fit error alone | 0.0013 | short by 0.0051 |
| fit and bound in quadrature | 0.0054 | short by 0.0009 |
| fit and bound added linearly | 0.0066 | covers by 0.0002 |

Quadrature is not merely tight here, it is the wrong tool. Its whole increment
over the bound is 0.0002 (SE²/2B), where linear's increment is the fit error
itself, 0.0013, and 0.0011 has to be bridged. A bound on a fixed unknown belongs
in the sum, so linear is the right combination on principle, and it is the one
Part A quotes. At the worked example's sampling (the 5° set, 13 readings) it
clears the worst corner by 0.0002 with k from the ideal trend (0.02101 per
degree, the systematic itself); with k from the real-instrument trend (0.01990)
the same sum comes out 0.00005 short. It is not a general guarantee: check 9
finds sampling choices the task allows where the sum falls short by up to
0.0004.

**The margin is thin because of a term neither rule contains.** What thins it
is a bias that belongs to the instruments. At zero residual — no offset at all
— the rim's and the screen's rounding still move the fitted gradient by 0.0008
(1.6208 against 1.6200, check 5). A fit's standard error measures scatter about
its own line, so it does not grow to cover it; and the bound is half a rim
division of the *offset*, not of the rounding. No step in the procedure reveals
it and no interval the student can compute contains it, so it behaves exactly
as a systematic should: it shifts the answer without widening any error bar.
Neither the fit error nor the bound includes it; linear's 0.0002 of headroom is
what is left after it. Name it in the write-up as the hidden systematic it is.
Because the numbers are this tight, check 8's linear-covers assertion is a
statement about the reference sampling rather than a law: changing
`RIM_RESOLUTION` or `SCREEN_RESOLUTION`, or Part A's reading range, moves the
bound, the fit error and this bias together, and can flip it. If it flips, the
plan's sentence is wrong and must be rewritten — not the check.

**The total is sampling-dependent.** Check 9 runs the same propagation for
reading sets from 6 to 25 points across the task's 15°–75° range. The zero trap
survives every one (the gradient moves by at least four fit errors either way),
but fit + bound added linearly falls short of the worst corner for 6, 9 and 25
readings, by up to 0.0004: a smaller or luckier fit error leaves the 0.0008
hidden term less room. The worked example therefore states which sampling its
table used and quotes the total for that table; it must not present 0.0066 as
what every student will get.

**Part A's lesson is three-deep.** Left alone it is wrong with no warning: the
zero moves the answer by 0.015 while the fit's own error bar is an order of
magnitude too small to show it. Corrected and propagated it is much closer, but
still outside its own quoted interval in some sessions and under some of the
samplings the task allows, because of the 0.0008 the procedure never sees. Part
B is the third: it never reads the incidences, so it meets neither the zero nor
the shortfall. Confidently wrong, nearly right, right — that progression is the
experiment.

**The propagation is a step in the worked example.** Part A's answer is quoted
as the fit error and the bound added, and the example shows the addition for its
own table: how far n moves per degree of offset, times the half reading the check
leaves, plus the fit error. Quadrature appears everywhere else in the guide and
is the wrong combination for this one term, which is the point of the step. No
number in the example is hand-calculated; they come from `scripts/disk-verify.mjs`
— check 11 for the example's own table, fit and answer, check 8 for the corner
the addition is judged at — and the example states its sampling beside the
answer.

The example prints no figure. A sin α against sin β plot would show a straight
line whose intercept is too small a fraction of the axis to see, and a residual
plot about the uncorrected fit does not show the zero at this sampling either:
check 11 fits a parabola to the residuals and finds an arch of 0.0011 against a
scatter of 0.0009, about the size of the screen's rounding, so the plot would
look like noise. Neither earns its place; the table carries the lesson.

**The intercept is not the discovery mechanism.** The offset does pull the line
off the origin, by 0.0035 to 0.0074 over the range, which a 2-SE test catches in
every session. But the same test fires in 35% of sessions with no offset at
all, because the rim's own 0.5° rounding leaves a small intercept that becomes
significant once the screen's noise is low. An intercept therefore doesn't say
the zero is off. It is a consequence the worked example can point to
afterwards, once the offset has been found another way.

## Part B — minimum deviation

Four steps, each motivating the next.

**B1.** Scan δ against α and plot it. The curve has a minimum. That is the
whole reason for what follows, and the student should see it before being told
to use it.

**B2.** At the minimum dδ/dα = 0. Differentiating δ = 2α + (N − 1)(180° − 2β)
gives dβ/dα = 1/(N − 1); differentiating Snell's law gives
cos α = n cos β/(N − 1). Square both, add, and α disappears:

    1/n² = sin²β + cos²β/(N − 1)²

So n depends on β alone. This is why Part B beats Part A: it throws away α, the
quantity measured worst, and keeps only β.

**B3.** β comes from the impact points. Each chord advances the beam around the
rim by γ = 180° − 2β, so the points sit at α + kγ. Regress that against k for
k = 0 to 6 and the slope is γ. The points precess rather than coinciding — the
closest pair is 20.6° to 34° apart at every N used here — so all seven are usable.
It is a difference, so the printed-zero offset cancels completely. Part A is
ruined by the same systematic Part B does not notice.

**B4.** Repeat at N = 4 and N = 5 and average.

**The worked example and its figure.** `minimum-window` in
`content/guide/worked-examples.js` takes the session of Part A's example: Part
A's rows draw from seed 24001 and the Part B draws that follow from 24002, at
the same rim zero of +0.65°. It goes through the coarse 5° scan, the fine 1°
scan over a 20° span, the seven-position regression at N = 4 and N = 5, and
the ±20° comparison.
Every number is check 12 of `scripts/disk-verify.mjs`, except the
session-to-session spread and the ensemble bias, which are check 4. Fig. 5.5
(`content/guide/figures/DiskScan.js`) is the scan: the coarse curve and a zoom
on the fine points with the screen's half-degree bars. The positions-against-k
regression stays in the prose; check 12 finds residuals no larger than the
rim's half division, so a second figure would show a straight line and nothing
more.

**The scan window is a real choice.** δ(α) is not symmetric about its minimum,
so a parabola fitted over too wide a window puts the vertex in the wrong place.
A wider window does not cut the spread, which is set by reading the seven
impact points rather than by locating the vertex. It only raises the bias:

| N | α at minimum | β | window | n | spread | bias |
|---|---|---|---|---|---|---|
| 3 | 42.62° | 24.71° | ±10° | 1.6240 | 0.0209 | +0.0040 |
| 4 | 63.22° | 33.44° | ±10° | 1.6224 | 0.0022 | +0.0024 |
| 4 | 63.22° | 33.44° | ±20° | 1.6285 | 0.0020 | +0.0085 |
| 5 | 70.79° | 35.65° | ±10° | **1.6214** | **0.0017** | +0.0014 |
| 5 | 70.79° | 35.65° | ±20° | 1.6252 | 0.0017 | +0.0052 |
| 4 and 5 averaged (B4) | | | ±10° | 1.6219 | 0.0014 | +0.0019 |
| 4 and 5 averaged (B4) | | | ±20° | 1.6269 | 0.0012 | +0.0069 |

From `scripts/disk-verify.mjs`, check 4, 2000 sessions a row. The N = 3 row is
still the planning-stage estimate: the script does not run Part B at N = 3.

N = 3 is too flat to use for B — it is Part A's configuration, not Part B's.

**Part B's teaching point: more data is not always better.** Going from ±10° to
±20° doubles the scan and buys nothing: the spread stays at 0.0017 for N = 5.
It costs 0.004 of bias (0.006 at N = 4, 0.005 for the average). Nothing on the
site yet teaches that taking more points can make an answer worse, and this is
where it belongs.

## Deliberately not provided

- That sin α against sin β is Part A's plot.
- That the rim scale has a zero to check, or that reading the undeviated beam
  with no disk mounted checks it.
- That Part A and Part B disagreeing means something is wrong with Part A.
- That differentiating at the minimum eliminates α.
- That the impact points give β by regression, and that the offset cancels there.
- That the scan window's width biases the fitted vertex.

---

# Experiment 2 — dispersion

Mercury lamp with a collimator, 60° prism on a rotating table, a distant screen,
a measuring tape. No angular scale anywhere.

**Lines:** 404.7, 435.8, 546.1 and 579.1 nm, each at its own deviation, so the
prism separates them visibly.

**How the angle is measured.** Exactly as IPhO 2019 did it:

δ = arctan(h / L)

where L is the prism-to-screen distance and h is the displacement of the spot
from where the undeviated beam lands. The bench's tape runs from 85 to 112 cm
(0.1 cm) and its screen is ruled in millimetres, with h read against the
session's printed zero h0 (1.5–4.0 cm above the rule's zero). At L ≈ 1 m the
metre rule turns a millimetre into 0.057°, and the propagation in check 4
gives σ_δ = 0.0146° and σ_n = 0.00015 per line — an order of magnitude better
than a degree-divided scale, which is what makes this experiment possible at
all.

**The analysis.** For each line, rotate to minimum deviation, measure h and L:

n_λ = sin((A + δ_min)/2) / sin(A/2) = 2 sin((60° + δ_min)/2)

Then plot n against 1/λ². Cauchy's relation makes that a straight line:

n = A_c + B_c/λ²

Intercept A_c, gradient B_c.

**The propagation is the hardest on the site.** Δδ comes from Δh and ΔL through
an arctangent; Δn comes from Δδ through a ratio of sines of sums. Neither the
sum rule nor the power rule touches either step, so Section 2's general
partial-derivative formula has to be used for real.

**The apex angle** is 60.00°, given, since measuring it needs an angular scale
this bench does not have.

**The systematic:** the undeviated spot's position has to be found by removing
the prism. A student who never does that has no zero for h. Nothing says so.

**The turn-back.** The table has no scale: the student turns it by hand (or
with the arrow keys) and watches the spot. Each line's minimum is a turning
point of the image's position, and the bench's flat bottom is real — the spot
rises half a millimetre within 0.76–0.81° of the minimum, so 24 steps of 0.05°
tie at the lowest millimetre reading over a span of 1.15°. The table is turned
until the incidence falls through each line's i_min (54.98°, 54.71°, 54.09°,
53.97°, measured from the face normal). Turned too far the beam is totally
internally reflected: the emergent window begins at i = 38.568°, 38.128°,
37.135° and 36.943° for the four lines, and the bench shows that state.

**Recovered precision:** σ_n = 0.00015 per line, against a total dispersion of
0.02043 between 404.7 and 579.1 nm, so 138 resolution elements. A straight-line
Cauchy fit gives σ_A = 0.00027 and σ_B = 0.000057 (0.87%) from four lines.

**The trap.** A student who never removes the prism has no zero for h, so every
h is too large by the session's h0. The line still looks straight — it passes a
reduced-χ² < 3 test in 100% of sessions — but A_c comes out 0.0080 high
(1.60596 against 1.598) and B_c 3.54% low (0.006309 against 0.00654), both at
about 200σ. The honest procedure is unbiased in both constants at the 4σ level.

**True values:** A_c = 1.598, B_c = 0.00654 µm², giving n = 1.63793 at 404.7 nm
down to 1.61750 at 579.1 nm. Dense flint. Check 3's example session (seed
27001, h0 = 2.90 cm, L = 101.7 cm) recovers A_c = 1.59744 ± 0.00027 and
B_c = 0.00662 ± 0.00006 with χ²/dof = 0.32.

---

# Experiment 3 — microwave optics

Microwave transmitter at about 10.5 GHz, λ = 2.85 ± 0.005 cm (source stability,
not a measurement). Plano-cylindrical lens for a quasi-parallel beam, goniometer
with two arms, rotating table, receiver, multimeter, vernier caliper.

Adapted from IPhO 2006 (Singapore), experimental problem parts 2 and 3.

Nothing is drawn as a beam. The student sets a geometry and reads a number.

**The detector reads amplitude, not intensity.** S ∝ √I. This is stated on the
bench, because every other consequence in this experiment follows from it.

## Part A — thin film interference

A polymer slab acts as the film. Its thickness t is measured with the vernier
caliper, jaws closed first. The receiver output S is recorded against the angle
of incidence θ from 30° to 70° in the goniometer's 0.5° steps.

Path difference 2t√(n² − sin²θ), with a π shift at the first surface, so

minimum: 2t√(n² − sin²θ) = mλ

In that range there are two consecutive minima, orders m and m − 1. Squaring
both conditions and subtracting eliminates n outright:

sin²θ₂ − sin²θ₁ = (2m − 1) λ²/(4t²)

so 2m − 1 = 4t²(sin²θ₂ − sin²θ₁)/λ². That comes out 18.87 ± 0.57, which rounds
to the nearest odd integer 19, so m = 10 and the second minimum is order 9. The
uncertainty is comfortably inside ±1, so the rounding is safe and the student can
say why. n then follows from either condition.

**Why two minima and not a maximum and a minimum.** Minima are exact zeros of
sin²(δ/2) in the Airy reflectance, so their angles do not depend on the Fresnel
envelope at all. Maxima do, and in this geometry the envelope's growth with
angle removes the local maximum entirely. There is no maximum to find.

**The dips are sharp Vs, not rounded.** R goes as (θ − θ₀)² near a minimum, but
the meter reads √R, so S goes as |θ − θ₀|. Each minimum is pinned to the nearest
division without effort. Locating an extremum is therefore *not* a skill this
part teaches — an earlier draft of this plan claimed it did, on a wrong picture
of the dip shape.

**Skills:** seeing that squaring and subtracting eliminates n; using integrality
to fix m; and a three-term propagation in which the dominant term changes. The
angle term is largest for either minimum on its own, λ is largest for the mean,
because the two angle readings are independent and average down while t and λ
are shared by both minima and do not.

**True values:** n = 1.5400, t = 10.03 cm. The thickness deliberately misses the
metre rule's 0.05 cm divisions, so the caliper has to be used.

**Recovered in the worked example:** t = 10.030 ± 0.005 cm, minima at 36.5° and
59.0° against true zeros at 36.457° and 59.122°, n = 1.540 ± 0.003.

## Part B — frustrated total internal reflection

Two wax prisms face to face with an air gap d, measured with the caliper. The
beam enters normally and strikes the gap at θ = 60°. Transmitted intensity:

I_t = I₀ exp(−2γd),  γ = (2π/λ)√(n² sin²θ − 1)

Plot ln I_t against d. The slope is −2γ, and

n = √(1 + (γλ/2π)²) / sin θ

**Usable range:** γ = 1.62 /cm, so the intensity e-folds every 1/(2γ) = 0.31 cm.
Readings run from d = 0.6 cm to 1.4 cm — about 2.6 e-foldings, a factor of 13 in
intensity — before the signal approaches the meter's noise. That range is set by
the physics, and the student has to find it.

**The systematic: a dark current with no graphical signature.** The multimeter
reads a session-seeded 0.01–0.03 mA with the beam blocked. Over 0.6–1.4 cm,
leaving it in *tilts* the log-linear line rather than bending it: the offset in
ln I grows nearly linearly across this range, so the slope comes out shallow and
n low by 1.9% to 4.6% across the thirteen seeds checked. The line still looks
straight, and the half-range slopes agree to better than one per cent. An earlier
draft of this plan claimed a visible bend at the large-gap end; that is wrong at
these numbers, and forcing it would mean pushing d past 1.4 cm where the signal
is comparable to the noise.

**What the every-bar test does and does not catch.** Checked across thirteen
seeds, with each case carrying the error bars it has earned:

- Uncorrected data fails the test in 9 of 13 seeds and passes cleanly in 4
  (seeds 6, 7, 8, 9). Where it passes, n is still 1.9% to 3.3% low.
- Failures do not track the size of the dark current. Seed 7 at 0.0102 mA
  passes; seed 2006 at 0.0114 mA fails at ×1.60. Seeds 11 and 12 fail by ×1.06
  and ×1.08, so a few different readings would have flipped them.
- Correctly handled data fails once (seed 5, ×1.16) on noise alone.

So the test fires on noise and stays silent on a systematic. The precise
statement is that the every-bar test asks whether the line is consistent with
the scatter, and a wrong zero is consistent with itself. Passing it is not
evidence the answer is right. That bounds what the test is for rather than
casting doubt on it, and it is the one place on the site where that limit can be
demonstrated from a student's own data instead of asserted.

The only defence is measuring the zero with the beam blocked. Whether the data
warns you first is luck, and even when it does, it does not say what is wrong.

**Skills:** exponential decay on a log-linear plot — the one plotting skill the
site does not currently teach anywhere — and a systematic that the graph's shape
does not reveal.

**True value:** n = 1.4340 (paraffin wax).

**Recovered in the worked example:** dark current 0.0093 ± 0.0015 mA measured
against a true 0.0114; best slope −3.242 ± 0.094 /cm; γ = 1.6209 ± 0.0472 /cm;
n = 1.433 ± 0.015. With the dark current left in, n = 1.4075, which is 1.6% below
the corrected value and 1.9% below the true one.

## Deliberately not provided

- That squaring and subtracting the two minimum conditions eliminates n.
- That 2m − 1 must be an odd integer.
- That ln I_t against d is the plot.
- Where the usable range of d begins and ends.
- That the meter has a dark current worth measuring.

---

## Where the numbers came from

The IPhO figures (δ_min geometry, the FTIR range, the microwave wavelength) are
from the papers. Experiment 2's are no longer planning estimates: every figure
quoted above came out of `scripts/prism-verify.mjs`, which models the screen's
session zero, the tape, the turn-back and the Cauchy fit (checks 1–6), and its
`instruments.mjs` ranges (L 85–112 cm, h0 1.5–4.0 cm, 0.1 cm tape and screen).
Experiment 1's now come from `scripts/disk-verify.mjs`, which models the rim, the
screen and both parts' procedure; the one figure still a planning estimate says
so where it stands (the N = 3 row of Part B's window table). Experiment 3's are
no longer estimates: every figure quoted above came out of
`scripts/worked-example-microwave.mjs` at a fixed seed, and `microwave-verify.mjs`
checks the model itself. The true values are chosen to be real and non-round, so
none can be recognised from memory — the same reasoning as g = 9.787 on the
pendulum.

Every number quoted in a worked example must come from a generator script, as
the pendulum's Part B does, not from hand calculation.
