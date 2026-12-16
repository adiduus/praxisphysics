# Praxis — project conventions

How this codebase is put together and the rules it holds to: the file map,
the design constraints, how simulations and measurement experiments are
built, how much an experiment tells the student, the bench layout rules, the
audits, and where every generated number comes from. Keep it current when a
convention changes — it's the shared reference for everyone working here.

## What this is

Praxis — free, interactive physics simulations and past-paper archives for students, "Physics Lab, Simulated." Marketing/product site today (homepage + category/collection shells); the simulations themselves are the product being built out incrementally, one canvas at a time.

## Stack

Next.js 15 (App Router) + React 19, plain JS (no TypeScript), no CSS framework — everything lives in `app/globals.css` with CSS custom properties at the top. No test setup, no linter config. `@/*` path alias resolves to the repo root (see `jsconfig.json`).

## Commands

```
npm run dev      # start dev server, http://localhost:3000
npm run build    # production build
npm run start    # serve the production build
```

Deploys on push to `main` via Vercel (auto-detects Next.js, no config needed).

## Design constraints (non-negotiable)

- **Palette**: near-black ink background (`--ink #060A0F`, panels `--panel #0B1219`) with a single light-blue accent (`--trace #4EC5FF`) used for interactive/live elements, highlights, and glow. Text is off-white (`--chalk`) or muted gray (`--muted`). No other hues — new UI must work within this two-tone system.
  - **`--muted` is the floor for readable text**: 5.4:1 on `--panel`, 5.7:1 on `--ink`, still 4.7:1 on the faintly trace-tinted active backgrounds — WCAG AA (4.5:1) with little room to spare. Never dim text below it with `opacity` or an alpha colour (half-opacity `--muted` is 2.2:1); dim decoration instead. Every control needs an explicit style — an unstyled `<button>` falls back to the browser's bright default chrome and outshines everything beside it. Text a student works with — the plot's labels, notes, readout and buttons, the bench notes, the problem pane's guide links — is `--chalk`, not `--muted`; `--muted` is for secondary labelling only.
  - **Exception — plot line colours**: `components/Plot.js` needs up to four saved student-drawn lines to stay visually distinct from each other *and* from the data points/axes, which a single accent can't do. It uses a small fixed palette (`LINE_COLORS` in `lib/experiment/usePlotConfig.js`) of four hues at the same saturation/lightness as `--trace`, reserved for saved/current lines only — points, axes, and everything else on the plot still key off `--trace` alone. This is a deliberate, scoped exception; don't extend the palette to other UI or collapse it back to monochrome.
  - **Exception — oscilloscope screen**: `components/Oscilloscope.js`'s scope screen is green phosphor on black, not `--trace` on `--ink` — a scope is green because phosphor is green, and every real one looks like this. Colors (`SCOPE_BG`/`SCOPE_GRATICULE`/`SCOPE_CH1_COLOR`/`SCOPE_CH2_COLOR`) live in `lib/circuits/oscilloscopeControls.js`. The green also appears once outside the canvas itself: the `OSCILLOSCOPE` nameplate (`.circuit-scope-nameplate` in `globals.css`, hardcoded to match `SCOPE_CH1_COLOR` since CSS can't import the JS constant) — an instrument's case label reads as part of the instrument, not as UI chrome. Everything else in the scope's own panel (section headings, buttons, sliders, control labels) still keys off the normal palette. Channel 2 is a second, distinct hue (amber) rather than a second shade of green, so the two traces stay distinguishable at a glance. Same deliberate-and-scoped rule as the plot line colours above — don't spread the green any further than the screen and its nameplate.
  - **Exception — wrong data in guide figures**: `--warn` (`#FF8A80`, the same red as the start-over confirm) marks readings carried through wrongly, beside correct ones in `--trace`, in a guide figure — so far only Fig. 5.4 (`content/guide/figures/MicrowavePartB.js`), where the dark current left in is drawn in it and the figure's own text calls it the red line. Not for UI, and not for a second correct data set. The colour never carries the distinction alone: the corrected readings are filled markers and the uncorrected ones hollow, and that redundancy is what makes the exception acceptable rather than merely convenient, so any future use of `--warn` in a figure must pair it with a shape or fill difference the same way.
- **Type**: IBM Plex Sans for prose/headings, IBM Plex Mono for labels/eyebrows/data readouts/nav — the mono face is what signals "instrument panel" and should be used for anything numeric or tag-like, not for body copy.
  - **Guide pages** (`.guide`/`.prose` in `globals.css`) are for reading rather than operating an instrument, so their typography differs in scale and rhythm instead of using a new typeface: larger body text, longer leading, a ~68ch measure, and a solid background so the grid and cursor field don't run behind the text. The one addition is a real Plex Sans italic, loaded only on `/guide` routes.
- **Mobile-first, metered-data-first**: the audience is students in Bangladesh, often on phones with capped/slow data and modest batteries. Concretely this means:
  - Fonts self-hosted through `next/font` (never fetched from Google at request time).
  - Canvas animations pause off-screen (`IntersectionObserver`) and on tab-hide (`visibilitychange`) — see `DiffractionGrating.js`.
  - `FieldBackground` only runs when `(pointer: fine)` matches (skips touch devices) and is fully gated behind `prefers-reduced-motion`.
  - Respect `prefers-reduced-motion: reduce` everywhere motion is added (global CSS rule kills animations/transitions; simulations must check it themselves too, per `DiffractionGrating.js`'s `reduce` flag).
  - Keep interactions touch-friendly (`touch-action:none`, pointer events over mouse events) since canvases are dragged directly on phones.

## File map

```
app/
  layout.js              fonts (self-hosted via next/font, not Google-fetched at runtime),
                          metadata, mounts Header/Footer/FieldBackground
  page.js                homepage: hero + sims grid + papers grid + community band
  globals.css             all styling; CSS vars at the top define the palette/type/spacing
  simulations/[slug]/    one page per category (data-driven, see data/simulations.js)
  papers/[slug]/         one page per collection (data-driven, see data/papers.js)
  instruments/caliper/   the vernier caliper alone on a bench page, for its layout audit
                          before a bench mounts it; unlinked and noindex
  instruments/goniometer/ the microwave goniometer alone, the same way, held to a bench
                          column's width (952px)
  simulations/microwave/ the microwave optics experiment (MicrowaveExperiment), listed under
                          'waves-optics' in data/simulations.js
  simulations/disk/      Experiment 1's glass disk (DiskExperiment), listed under
                          'waves-optics' in data/simulations.js
  guide/                 long-form practical-skills guide: page.js is the contents,
                          [slug]/ one page per section (outline from data/guide.js, prose
                          from content/guide/<slug>.js). layout.js loads Plex Sans italic
                          for these routes only
components/
  Header.js / Footer.js
  Maths.js                KaTeX via react-katex: <M> inline, <Eq> display. Rendered to HTML
                          on the server (no maths JS shipped); imports katex.min.css itself
                          so only pages using it carry the stylesheet. Bad TeX throws, so a
                          typo fails `next build`. It would work inside a 'use client' tree
                          too, but that ships KaTeX's JS; render it in a server module and
                          pass the elements down instead (see PendulumExperiment.js)
  Fig.js                  numbered, captioned figure for guide prose (distinct from
                          Figures.js's card drawings)
  FieldBackground.js     fixed-canvas cursor "charge field" that warps the page's grid lines
  DiffractionGrating.js  the original canvas demo (not in the catalogue) — canonical
                          example for how a sim is built
  Figures.js             small inline-SVG line drawings used on the category cards
  ExperimentWorkspace.js  reusable lab shell (generalized from the pendulum's original
                          workspace): tabs on narrow screens, a two-column split with
                          draggable divider on wide ones (see the min-width breakpoint in
                          globals.css), plus a part pill switch at the top of the left
                          column. Takes `experimentId`, a one- or two-element `parts` array (problem
                          statement/formulae/task/answer/hints/notes per part — see
                          data/pendulumGuide.js for the shape), a `Bench` component to
                          render in the right panel (given `dataTable`, `experimentId` and
                          `showPane` — the last switches the narrow-screen tab), and
                          optionally `symbols` (the table's symbol bar), `DataTools` (above
                          the table: QuickEntry) and `ProblemTools` (top of the problem
                          pane: the pendulum's phone walkthrough offer). A part's `notes.table`/`notes.plot` (the
                          bench explaining its own controls) render directly above the table
                          and the plot, not with the problem. Also holds each part's
                          useCommittedAnswer, and a part's `startOver` clears its table,
                          plot and answer together (never the answer alone, never the
                          other part's), re-keying that part's guide/table/plot.
                          Layout: see "Bench layout" below.
                          Holds one useDataTable/usePlotConfig instance per part (both
                          always mounted, so both parts' data stay live and independently
                          saved regardless of which is on screen — only two parts are
                          supported, one named hook-call site each; with a single part the unused site gets a private key and is never rendered, and the part pill switch is hidden) and hands the active
                          part's down to DataTable/Plot; `Bench` is the one thing that
                          doesn't change with part. CSS classes keep their original
                          "pendulum-" prefix (shared presentational styles, not
                          experiment-specific — renaming them is a separate cosmetic change)
  ExperimentGuide.js      renders a part's problem statement/formulae/task/hints from the
                          plain data definition it's given — no method; owns no content of
                          its own. A `task` (pendulum Part A's A1–A3) says what to produce,
                          never how; `answer` adds an AnswerBox under it. A part's
                          `equipment` (a sentence) renders under its own heading before the
                          task. `experiment` is the main title (Pendulum, Microwave Optics,
                          …) and is the same across a part switch; `title` is the part's own
                          focus, a smaller line beneath it. The introduction is `body`, plus
                          an optional `context` block (a paragraph or two and an optional
                          external link) for background; both render under an explicit
                          INTRODUCTION heading at the top of the pane. Method content does
                          not live here — it belongs in the guide (see content/guide/
                          worked-examples.js)
  GuideSlot.js            a visible, captioned SCREENSHOT SLOT placeholder for a drawing
                          still to come; used by the worked examples' method subsections
  AnswerBox.js            commit-once value ± uncertainty answer; after commit, reveals the
                          simulation's true value and states flatly whether the interval
                          contains it — coverage only, never closeness or praise. A spec with
                          `integer: true` (an order of interference) has no ± field, takes a
                          whole number, and checks equality; `accept` lists every value that
                          counts (either order), in place of `trueValue` alone
  StartOver.js            quiet "Start Part A over" text button with an inline confirm
                          naming what goes; a rare destructive action, not a control
  BenchHint.js            a bench's how-to note as a strip under the apparatus until
                          dismissed (praxis:bench-hint-<id>), then only a "?" laid over
                          the pinned region's corner — no height once read. `collapse`
                          dismisses it from outside (the walkthrough starting)
  AnchoredPopover.js      the one positioned popover (instrument notes, walkthrough coach
                          marks): beside a `box` with a tail on an `anchor`, portaled and
                          fixed, a side with room, scrolls the box into view, never over
                          .bench-pinned, never off screen. Box/anchor are refs or functions;
                          an anchor function may return a viewport point for something drawn
                          on a canvas (PendulumCanvas.js's worldToClient, the scene's own
                          transform via viewRef). A target inside the apparatus uses the
                          apparatus itself as the box. Sticky-aware: a pinned box stops
                          moving once stuck. Don't write a second positioning implementation
  PendulumWalkthrough.js  GUIDED mode for the pendulum (SELF is the default; offered by the
                          "New to this bench? Take the walkthrough" button over the canvas's
                          bottom-left corner — no dialog, no height — and, below 900px where
                          the page opens on PROBLEM, by WalkthroughProblemOffer at the top of
                          the problem pane via ExperimentWorkspace's `ProblemTools`; it reads
                          "Back to the walkthrough" while GUIDED, so the pane keeps its
                          height). Mode + step persist at praxis:<experimentId>-mode, in a
                          module-level store both offers share. A GUIDED / SELF toggle
                          (`.mode-switch`) above the apparatus, as on main — "MODE:" and
                          two .btn buttons, the active one .btn-fill — reads and sets the
                          same store, so it shows the mode and switches it whether or not a
                          walkthrough is running (Part A only). It scrolls away above the
                          pinned region like the page title. Escape = SWITCH TO SELF
                          (unless an instrument note is open, which takes Escape itself).
                          A twelve-step tutorial through one way of doing Part A, Part A
                          only (`pendulumWalkthroughPart`): no offer and no marks on Part B,
                          which the student does unaided. Steps/text in
                          data/pendulumWalkthrough.js; a step that turns on an idea asks
                          first (`q`), with its answer (`a`) behind GuideQ's disclosure, never
                          printed beside the question. Conditions are read from existing
                          bench state, the part's table (the `dataTable` Bench prop), one
                          flag (lensUsedRef) and the stopwatch's `onStop` reports; a
                          condition advances when it becomes true during the step, a step
                          whose condition already held at entry offers NEXT instead, and the
                          last step's condition ends the walkthrough. Step 12's "length
                          column" is any column headed with a lone L or "length" — a guess
                          at the student's naming, so the last step always offers NEXT too,
                          and finishing never depends on it. Every mark
                          has BACK, a step counter and SWITCH TO SELF. Starting it collapses
                          the bench's how-to strip (BenchHint's `collapse`) — on a phone the
                          strip leaves the marks no room — and instrument notes hold their
                          first-use open while a mark is up (benchHintState, key
                          'walkthrough'). Needs ExperimentWorkspace's `experimentId`/`part`/
                          `showPane` Bench props (phone tabs: steps 9–12 are DATA)
  DataTable.js            student-defined table (add/delete row & column, rename headers,
                          free-typed cells) — controlled by the table state in
                          ExperimentWorkspace, not owned here. A symbol bar above it — a
                          shared base (Δ ± ° ² ³ ₀) plus the experiment's own `symbols`
                          from its data file (pendulumSymbols, circuitsSymbols, …) —
                          inserts at the caret of the last focused cell or
                          header, through the same setCell/renameColumn a keystroke uses;
                          buttons preventDefault on pointerdown so the cell (and a phone's
                          keyboard) keeps focus. Pure input convenience — still free text.
                          Display only, never stored: a header's raw source (T_0^2) shows
                          rendered (T₀²) when not focused, and a cell that is wholly a
                          number with an exponent (1e2) shows as 1×10², via a view laid
                          over the still-mounted input (Field). The renderer is
                          lib/experiment/tableText.js — sub/superscripts and Greek names
                          only, no KaTeX on the client. Plot draws axis titles with its
                          drawLabel; <select>s (Plot, QuickEntry) show foldLabel's Unicode
                          form, falling back to _{…}/^{…} where Unicode has no glyph
  QuickEntry.js           compact one-line strip above the table, passed as
                          ExperimentWorkspace's `DataTools`: [column ▾][value] [column ▾]
                          [value] [ENTER READING], the dropdowns listing the student's own
                          columns; the button appends a row by column id (named so it isn't
                          confused with the table's "+ ROW"). Knows nothing about any
                          experiment — never names, creates or calculates a column or
                          touches the plot; with no columns it says so and points at the table
  Plot.js                 plot for the table's data: student picks x/y columns and types
                          axis min/max (no auto-scaling), drags a line's two endpoints
                          freely to set gradient/intercept (never a fit), saves up to four
                          lines in distinct colours — see the palette exception under Design constraints.
                          Each editable endpoint shows a dashed ring that is exactly its
                          grab radius (GRAB_R_FINE/GRAB_R_COARSE by `(pointer: coarse)`, one
                          value for hit-test and drawing); data points get no ring.
                          Optional x/y error bars (capped, point colour, drawn under the
                          lines, clipped at the axes), each from a table column or one
                          typed constant. Drawn exactly as given — the plot never
                          estimates, propagates or derives an uncertainty; a leading ± or +
                          is stripped (the symbol bar offers ±), and a blank, non-numeric
                          or negative value just means no bar for that point
  PendulumExperiment.js   the pendulum as a consumer of ExperimentWorkspace rather than
                          being the shell itself: wires data/pendulumGuide.js's part
                          definitions and PendulumLab together and renders the shell.
                          Unlike CircuitsExperiment.js, it receives the parts as a prop from
                          app/simulations/pendulum/page.js (a Server Component), so their
                          KaTeX is rendered on the server and no KaTeX JS ships with the
                          bench (~76 KB gzipped). Functions can't cross that boundary, so a
                          bench-dependent true value is named by `trueValueOf` in the data
                          and resolved here (`trueValueResolvers`)
  PendulumLab.js / PendulumCanvas.js / PendulumLens.js
                          canonical example of a measurement-driven experiment: physics
                          engine + drag/release, decoupled from the instrument panels.
                          PendulumLens is the press-and-hold magnifier — a floating
                          `position:fixed` overlay, not part of the bench canvas, so it
                          isn't clipped by the frame's `overflow:hidden`
  instruments/            generic digital instruments (Stopwatch; Photogate's trigger-log
                          panel) — each takes a true value and applies its own resolution/
                          error, reusable across experiments. Not every instrument is
                          digital: the vertical scale, angle plate, and photogate itself are drawn as
                          objects on the bench (lib/pendulum/scene.js), toggled on/off from
                          the same instrument menu (InstrumentMenu: one sideways-scrolling row).
                          A panel's description of its device is an InstrumentNote popover
                          (placed by AnchoredPopover.js)
                          beside the panel (fixed, portaled to <body>, so the panel's height
                          is the same open or closed), opened on first placement and from
                          a "?" in the panel header. The automatic open waits while the
                          bench's BenchHint strip is up (lib/experiment/benchHintState.js)
                          and fires when it's dismissed, if still placed and unseen; only
                          dismissing a note that showed sets the flag. Dismissal is remembered per instrument,
                          not per experiment (praxis:instrument-<id>-seen). It never covers
                          the bench's .bench-pinned apparatus or leaves the screen, and
                          describes the device only, never the method (that's
                          content/guide/measurement.js).
                          VernierCaliper is a panel that spans the panels grid's whole
                          row: the whole caliper drawn true to scale (lib/instruments/
                          caliperScene.js), the sliding jaw dragged (or moved with the arrow
                          keys) continuously, and no readout. Its MAGNIFIER is an
                          AnchoredPopover beside the panel, tail on the vernier, holding
                          the same drawCaliper at 200 px/cm. It has no outside-press
                          dismiss, because dragging the jaw while watching the scales is
                          the point. It follows the slider, and a sideways drag inside it
                          looks along the scales. Where the panel has room beside it (a
                          bench column, the problem column to its left) the magnifier is
                          sized to open there: below, under a pinned apparatus, a laptop
                          screen has no room for both. On a phone its foot row is hidden.
                          The bench offers it `holdables` ({ key, label, kind, cm }): a
                          solid the main jaws close onto ('outside', the slab) or a gap the
                          inside jaws, drawn above the beam, open onto ('inside', the
                          prisms' gap); held, the jaws can't pass it.
                          MetreRule is a full-row panel too: the rule, a magnifier at
                          120 px/cm placed as the caliper's is, and `holdables` laid
                          against its 0 (no readout).
                          Multimeter is a digital meter's panel: the reading the bench hands
                          it (already through the meter's noise and offset) and READ, which
                          takes the next; it never averages
  Goniometer.js           the microwave bench's pinned apparatus, seen from above: the
                          graduated circle (0.5°, numbered every 10°, its 0 on the beam
                          axis), the fixed source arm with transmitter and
                          lens, the detector arm with the receiver, and the table. No beam,
                          no animation: redrawn when the table turns or the canvas resizes.
                          The arm is geared to the table at 2:1 (docs/microwave-bench.md);
                          dragging the table, the arm, or the arrow keys turns the table,
                          whose pointer stops on printed half-degree divisions from 15° to
                          80° (the arm stays 20° off the straight-through beam, where the
                          receiver sees nothing). `inLine` (Part B) releases the gearing:
                          arm straight through, table clamped, nothing turns. It draws what
                          the bench says is mounted (the slab, the prisms with their gap,
                          the beam block) true size, and the meter's display beside the
                          receiver. Controlled by MicrowaveBench (`table`, `onTable`); on
                          its audit page it keeps its own. Drawn by
                          lib/microwave/goniometerScene.js
  MicrowaveExperiment.js / MicrowaveBench.js
                          the microwave optics experiment: ExperimentWorkspace with QuickEntry
                          and the parts from app/simulations/microwave/page.js, as the
                          pendulum's. MicrowaveBench owns the goniometer's state, the
                          session's meter, the gap and each part's menu (Part A: SLAB,
                          MULTIMETER, CALIPER, METRE RULE, BEAM BLOCK; Part B: PRISMS,
                          MULTIMETER, CALIPER, BEAM BLOCK).
                          The receiver's signal comes only from lib/microwave/model.mjs —
                          the slab's reflectance at the true angle, the gap's transmission,
                          the whole beam with the arms in line and nothing mounted, nothing
                          with the beam blocked or nothing reflecting — and the meter reads
                          its amplitude. A reading is taken on any change and on READ. The
                          gap adjuster (GAP, Part B, prisms on) is a bare slider: no value,
                          not even for a screen reader; the caliper measures the gap
  DiskExperiment.js / DiskBench.js / DiskLens.js
                          the glass disk experiment: ExperimentWorkspace with QuickEntry and
                          the parts from app/simulations/disk/page.js, as the microwave's.
                          DiskBench owns the beam's height above the disk's centre in cm,
                          the encounter order (N = 3, 4, 5) and whether the disk is in its
                          ring; one apparatus for both parts, so a part switch doesn't
                          remount it. Its pinned canvas is drawn by lib/disk/diskScene.js:
                          the disk and its ring are fixed at the centre and the laser rides
                          a vertical stage at their left, so dragging the laser (or the
                          arrow keys) sets the offset, which is never shown as an angle.
                          DiskLens is the press-and-hold magnifier, a floating
                          `position:fixed` overlay that draws the same scene at a larger
                          scale. The Remote Screen is the only instrument panel: it is placed
                          from the menu, brings itself under the pinned apparatus, and
                          collapses the how-to strip. It reads the
                          selected encounter's deviation only on READ, through createScreen;
                          nothing is logged and the table is QuickEntry's
  RemoteScreen.js
                          the disk bench's instrument panel: the remote screen's reading
                          and READ. The stage has no panel; it is the canvas drag and the
                          arrow keys. Device notes in data/diskDevices.js.
  MeasuringTape.js        the dispersion bench's instrument panel: the tape's reading and
                          READ, in the RemoteScreen shape. One distance, blind to the
                          experiment; the bench hands it the length already through
                          lib/prism/instruments.mjs's createTape (0.1 cm). Device note in
                          data/prismDevices.js
  PrismExperiment.js / PrismBench.js / PrismLens.js
                          the dispersion experiment: ExperimentWorkspace in its single-part
                          mode, with QuickEntry and the part from data/prismGuide.js.
                          PrismBench owns the table's rotation (never shown as an angle),
                          the selected mercury line and whether the prism is mounted.
                          The whole left half of the canvas is the table's grab zone, at
                          0.12 deg a drag pixel, so the turn-back flat can be swept by
                          hand; the arrow keys step 0.25 deg, or 0.05 deg with Shift. A
                          press-and-hold anywhere raises PrismLens, a floating magnifier
                          that draws lib/prism/prismScene.js at a larger scale with
                          `detail` set, and dragging while it is raised moves it across
                          the whole bench. The Measuring Tape is the only panel; it also
                          prints its graduation on the bench itself, from the table's axis
                          to the screen plane. The bench's own note covers the prism and
                          the screen (data/prismDevices.js)
  CircuitBench.js         the circuit-building bench: owns board state (placed components,
                          undo history, armed inventory item) and lib/circuits/
                          useCircuitPhysics's continuous solve loop; renders CircuitCanvas,
                          CircuitInventory, a capacitor panel with an explicit DISCHARGE
                          button per instance (see lib/circuits/model.mjs's persistent-charge
                          design) — deliberately status only (ON BOARD/IN STOCK), no voltage
                          readout, since that would let a student read a capacitor's charge
                          without ever placing a voltmeter — and a Meters panel: a range pill
                          switch per placed voltmeter/ammeter (see lib/circuits/scene.js's
                          VOLT_RANGES/AMP_RANGES), the visible "not hidden" control the spec
                          calls for. Takes `inventory`/`rows`/`cols` as props, plus an optional
                          `dataTable` (the active part's useDataTable() return value) forwarded
                          straight through to Oscilloscope — CircuitsExperiment.js is what
                          actually supplies all of these, since ExperimentWorkspace hands
                          `Bench` only `dataTable`, `experimentId` and `showPane`
  CircuitsExperiment.js   the circuits experiment as a consumer of ExperimentWorkspace: binds
                          data/circuitsGuide.js's parts and data/circuitsInventory.js's shared
                          stock into a module-level `Bench` wrapper around CircuitBench (module-
                          level, not defined inside the component — a fresh function identity
                          every render would remount CircuitBench, and with it the board and
                          every capacitor's charge, on every re-render; ExperimentWorkspace's
                          own `dataTable` prop update doesn't have this problem, since it's a
                          plain prop change on the same stable `Bench` reference, and is simply
                          forwarded into CircuitBench). Same consumer-not-shell relationship,
                          and same JSX-content caveat, as PendulumExperiment.js
  CircuitCanvas.js        canvas + pointer mechanics for the board, mirroring
                          PendulumCanvas.js's conventions (refs for gesture state, rAF loop
                          paused off-screen, ResizeObserver, pointer events) — see the
                          "Circuit bench" note below for the placement gesture and why
                          nothing here is reduced-motion-gated
  CircuitInventory.js     one-row tray of compact tiles beside UNDO, scrolling sideways
                          (schematic symbol via lib/circuits/scene.js drawn at 64×34 and
                          shown smaller, label, remaining count) — tap to arm for
                          placement, disabled at zero stock
  Oscilloscope.js         two-channel scope panel rendered by CircuitBench when at least one
                          probe is placed: collapsed by default (OPEN SCOPE), expands into a
                          large in-page panel. Expanded, its header and screen are portaled
                          (`pinnedSlot`) into CircuitBench's pinned region in place of the
                          board's frame — a swap of what's pinned, not a hide — with the
                          screen capped at 45vh tall (square divisions kept), while the
                          HORIZONTAL/VERTICAL/TRIGGER controls stay in the panel beneath,
                          spread across its width on wide screens and stacked on narrow. Captures live via lib/circuits/useOscilloscope.js
                          (its own slow interval, independent of useCircuitPhysics's real-time
                          loop) and draws the trace itself here. Mirrors the active part's
                          `dataTable` (see CircuitBench.js) into a DATA TABLE section below the
                          panel when one exists — the same live state DataTable already
                          renders elsewhere in ExperimentWorkspace, not a copy of it — so
                          nothing appears on the circuit-builder sandbox, which has none
data/
  simulations.js         categories[] (fixed 6: mechanics, thermodynamics, electromagnetism,
                          waves-optics, modern-physics, mixed-bag) + simulations{} keyed by
                          category slug — add a sim by pushing into the right array
  papers.js               collections[] for past-paper archives
  guide.js                guideSections[] — the guide's sections and every subsection's
                          anchor id, plus guideHref(slug, id), which throws on an unknown id.
                          These ids are the deep-link contract experiment hints point at —
                          don't rename one without updating its links. Kept free of prose so
                          a client component can import guideHref cheaply. A subsection's
                          optional `group` labels a run of them (the worked examples, by
                          experiment, then the four method stages); the page prints the label
                          where it changes, in the sidebar and the body, without renumbering
                          or moving an anchor
content/guide/            the guide's prose, one file per section: `intro` + `bodies` keyed by
                          data/guide.js's subsection ids (missing key → "Not written yet."
                          stub). Authoring conventions in content/guide/README.md.
                          The worked examples' numbers are generated — see "Where the
                          numbers come from" below
  pendulumGuide.js        pendulumParts[] — the pendulum's own problem statement/formulae/
                          hints, in the shape ExperimentGuide/ExperimentWorkspace expect.
                          Imported by the pendulum's page (server) and passed to
                          PendulumExperiment as a prop, so its maths uses Maths.js's <M>
                          and renders on the server. Everything in it must cross the
                          Server/Client boundary: JSX and plain values, no functions
                          (`trueValueOf` names a resolver instead), and nothing imported
                          from a 'use client' module (G lives in lib/pendulum/model.mjs
                          for that reason). An answer's `symbol`/`unit` stay plain strings,
                          since they key the stored answer; `label`/`unitLabel` are the
                          KaTeX shown in their place. Formulae symbols the student must
                          find are \textcolor'd with --trace's hex (KaTeX rejects var())
  microwaveGuide.js       microwaveParts[] — same shape and caveats as pendulumGuide.js, plus
                          `equipment` (what each part puts on the bench, the measuring tool
                          left unnamed where choosing it is the task, the beam block listed
                          with no reason), an answer's `accept` (every value that counts,
                          for A3's order: 9 or 10) and `integer` (an exact answer with no
                          ± field). True values from lib/microwave/model.mjs
  microwaveDevices.js     microwaveDevices: each instrument's note, device only, plain
                          strings, so the bench can import them without the guide's KaTeX
                          (microwaveGuide.js re-exports it)
  diskGuide.js            diskParts[] — Experiment 1's two parts, same shape and JSX-content
                          caveat as pendulumGuide.js, plus diskSymbols for the table's
                          symbol bar. True value from lib/disk/model.mjs. The task fixes
                          N and Part A's range, and asks for a scan around Part B's
                          minimum, but not the step, count, plot axes, scan window, the
                          rim's zero, or what the rim spots are for. Part A's worked
                          solution is the guide's 'hidden-zero' example (Part B's is
                          drafted but not inserted), so the footer links the worked
                          examples and error analysis
  diskDevices.js          diskDevices: each disk-bench instrument's note, device only, plain
                          strings, so the bench can import them without the guide's KaTeX
  prismGuide.js           prismParts[] — Experiment 2's single part, same shape and
                          JSX-content caveat as pendulumGuide.js, plus prismSymbols. True
                          values from lib/prism/model.mjs. The part carries `context` for
                          its background paragraph and external link; the method scaffold
                          (Measurement, Data, Plotting, Data Analysis) lives in the guide's
                          worked examples, not here. The method text does not say the
                          screen's zero is offset or that removing the prism finds it
  prismDevices.js         prismDevices: the prism/table, screen and tape notes, device
                          only, plain strings, so the bench can import them without the
                          guide's KaTeX
  circuitsGuide.js        circuitsParts[] — same shape and same JSX-content caveat as
                          pendulumGuide.js, imported by CircuitsExperiment.js. Part A/B share
                          one circuit built up across both — see the "Circuit bench" note
                          below on persistence
  circuitsInventory.js    circuitsInventory[] — the one stock list both parts draw from (a
                          student modifies their Part A circuit rather than rebuilding for
                          Part B), in the shape CircuitBench/expandInventory expect
lib/
  pendulum/model.mjs      ground-truth physics (accel/verletStep), verified against the exact
                          AGM period — see docs/pendulum-plan.md. Plain ESM so the same file
                          runs under Next and under plain Node (scripts/pendulum-verify.mjs)
  pendulum/usePendulumPhysics.js
                          wraps model.mjs in a wall-clock fixed-step accumulator; see the
                          background-continuity exception below
  pendulum/scene.js       pure canvas draw functions (pivot, string, bob, vertical scale, angle plate,
                          photogate) shared verbatim between the bench and its press-and-
                          hold lens — see below
  microwave/model.mjs     microwave optics ground truth: slab reflectance (s-polarised, exact
                          Airy sum) and frustrated TIR across a gap. The detector reads
                          amplitude, sqrt(I), not intensity. Verified by
                          scripts/microwave-verify.mjs
  microwave/instruments.mjs
                          the microwave bench's multimeter (noise, session-seeded dark
                          current), goniometer, caliper and metre rule. Session systematics
                          come from rng.js and can be overridden, for the verify script.
                          The goniometer has no printed-zero offset: it doesn't cancel
                          in n (docs/microwave-bench.md)
  disk/model.mjs          Experiment 1's glass disk ground truth (docs/optics-plan.md):
                          n = 1.62, R = 6 cm; Snell, IPhO's deviation 2α + (N−1)(180 − 2β),
                          the minimum (N−1)cos α = n cos β, n from β alone, the rim
                          impact points and the internal reflectance that dims them.
                          Rendered by lib/disk/diskScene.js. Verified by
                          scripts/disk-verify.mjs
  disk/instruments.mjs    the rim scale (1° divisions read to 0.5°, session zero 0.5°–1°
                          either sign, keyed 'disk-rim-zero-*') and the remote screen
                          (deviation to 0.5°, so ±0.25°, no zero)
  disk/diskScene.js       pure canvas drawing for DiskBench.js and DiskLens.js, in world
                          centimetres with the origin at the disk's centre: the fixed
                          glass disk and its graduated ring printed through the session
                          zero, the laser on its vertical stage at the left, the internal
                          chords and all seven impact spots, the exit beam run straight to
                          the canvas edge with a soft fade, and the stubs of the encounters
                          the bench is not following. DiskLens calls it at a larger scale
                          with `view.detail` (the caliper's one-function-two-scales pattern)
  prism/model.mjs         Experiment 2's ground truth (docs/optics-plan.md): Cauchy
                          A_c/B_c, the four mercury lines, Snell at both faces, deviation,
                          incidence at minimum, index from minimum deviation, the TIR
                          window and h = L tan δ. Verified by scripts/prism-verify.mjs
  prism/instruments.mjs   the screen's session zero h0 (1.5–4.0 cm, keyed
                          'prism-screen-zero'), the ruled screen (0.1 cm) and the tape
                          (L 85–112 cm, 0.1 cm). Both quantizers can be overridden, for
                          the verify script
  prism/prismScene.js     pure canvas drawing for PrismBench.js and PrismLens.js, in world
                          centimetres with the table's axis at the origin: the ungraduated
                          rotating table, the 60° prism, the mercury lamp and collimator,
                          the ruled screen at the session's L, the four dispersed beams
                          (one sharp, three soft), the undeviated reference with the prism
                          removed, and the TIR badge, plus - when the tape panel is out -
                          a graduated tape from the table's axis to the screen plane.
                          PrismLens calls it at a larger scale with `view.detail`
  microwave/goniometerScene.js
                          pure canvas drawing for Goniometer.js, in units of the circle's
                          radius; directions are true angles from the source arm (0, left)
                          through the top (90) to straight through (180)
  crystallography/model.mjs
                          the 1D crystal (a grating) bench's ground truth: a = 25.0 µm,
                          b = 7.2 µm, λ = 630.0 nm; a sin θ_h = h λ, x_h = x0 + L tan θ_h,
                          the Fraunhofer envelope I(h) = I0 sinc²(π h b/a) and the sinc
                          inverse that turns I1/I0 into a/b. a/b = 3.4722… is not an
                          integer, so no order is exactly missing. Verified by
                          scripts/crystallography-verify.mjs
  crystallography/instruments.mjs
                          the 1 mm graph-paper screen (session beam centre 1.5–3.5 cm
                          either side of the printed origin, keyed
                          'crystallography-centre-*'), the 0.1 cm tape (L 50–80 cm, keyed
                          'crystallography-screen-distance'), the photodiode meter
                          (120 nA at I = 1, 0.1 nA display, session dark current 2–8 nA
                          keyed 'crystallography-dark-current') and the slide toggle. The
                          screen's beam centre is not an instrument zero: it is where the
                          undeviated beam lands, read with the slide out
  instruments/rng.js      session-seeded PRNG for instrument zero-offsets (sessionStorage-
                          backed seed, deterministic per key — stable across reloads)
  instruments/reading.js  quantize(value, resolution) — shared by every instrument
  instruments/caliper.mjs the vernier caliper: 15 cm, a 20-division vernier over 39 mm
                          (0.005 cm), and a session jaw zero of ±0.01 cm keyed
                          'caliper-zero' — one caliper on every bench, so not keyed to an
                          experiment. microwave/instruments.mjs re-exports it, so the
                          microwave scripts read the same instrument
  instruments/rule.mjs    the metre rule: 100 cm, half-millimetre divisions (0.05 cm), 0 at
                          the end, no zero error. `read` is reading to the nearest division,
                          as the verify script models choosing it; re-exported by
                          microwave/instruments.mjs
  instruments/ruleScene.js
                          pure canvas drawing for the rule, shared by its panel and its
                          magnifier. What it holds is drawn true size, so a face falls
                          between divisions where it really does
  instruments/caliperScene.js
                          pure canvas drawing for the caliper, shared by its panel and its
                          magnifier (the scene.js/lens pattern). The vernier is drawn at the
                          quantized reading and the jaws at the true opening; they differ by
                          the zero error
  circuits/model.mjs      DC circuit solver via modified nodal analysis — see the file's own
                          header comment and scripts/circuits-verify.mjs for the physics this
                          is verified against (RC discharge, charge sharing, charge cycling)
                          before it's the basis of anything drawn. Also a voltage-dependent
                          capacitor (capacitanceFn instead of a fixed value) and a thermistor
                          (thermistorResistance, the B-parameter equation) — see
                          scripts/circuits-nonlinear-verify.mjs, and the note below on why a
                          nonlinear capacitor needs its own charge-integral machinery
  circuits/mna.mjs        the dense linear solver model.mjs's stamps feed into
  circuits/grid.js        pure grid geometry for the circuit bench — node ids ARE the
                          solver's node ids (no translation layer), edges are the
                          (row,col)-adjacent pairs a two-terminal component can occupy
  circuits/scene.js       pure canvas draw functions, one per component symbol, shared
                          between the real board and its ghost preview — same idea as
                          lib/pendulum/scene.js
  circuits/useCircuitPhysics.js
                          drives model.mjs continuously via a wall-clock fixed-step
                          accumulator, same reasoning as usePendulumPhysics.js: a capacitor
                          mid-charge is a real-time transient, so this keeps running
                          off-screen/backgrounded while CircuitCanvas's render loop pauses
  experiment/useDataTable.js
                          a part's table state + localStorage persistence, keyed by
                          `praxis:<experimentId>-<partId>-table` — the single source of
                          truth shared by DataTable and Plot. ExperimentWorkspace holds one
                          instance per part rather than re-keying a single instance, so
                          `experimentId`/`partId` are read once and never expected to change
                          under a given instance
  experiment/useCommittedAnswer.js
                          a part's committed answer at `praxis:<experimentId>-<partId>-answer`.
                          Final once committed: a reload restores it and its reveal rather
                          than offering a fresh attempt; `clear` is called only by the
                          part's start-over, alongside the table and plot resets
  experiment/revealBelowPinned.js
                          revealBelowPinned(panel): scrolls a just-placed instrument panel's
                          own scroller (the bench column, or the page on a phone) down until
                          the panel is wholly on screen, never so far that it passes under
                          .bench-pinned. Called by PendulumLab when the stopwatch or
                          photogate is placed
  experiment/usePlotConfig.js
                          a part's plot state (column choices, axis bounds, current/saved
                          lines) + localStorage persistence at
                          `praxis:<experimentId>-<partId>-plot`, plus parseBounds/lineStats
                          helpers. Column choices are keyed by role (`PLOT_ROLES`), not
                          hardcoded x/y fields; the `error: true` roles (xErr/yErr) also
                          accept ERR_CONSTANT, with the typed value in `errConst`. A stored
                          config from before a role existed is merged over the defaults on
                          load (withDefaults), not discarded
```

Routes are static/data-driven: `generateStaticParams` reads `data/*.js`, and `notFound()` fires for unknown slugs. There's no CMS or DB — content changes are code changes to the `data/` files.

## Building a simulation

Follow `components/DiffractionGrating.js` as the template:

1. Register it in `data/simulations.js` — add to the category's array with `slug`, `title`, `blurb`, `status`.
2. Client component (`'use client'`), a single `<canvas>` behind a `ref`, all drawing and the animation loop inside one `useEffect`.
3. Two-canvas trick for glow effects: draw fringes/lines to an off-screen canvas, then `drawImage` it back with `ctx.filter = 'blur(...)'` at decreasing radii — see the bloom pass in `DiffractionGrating.js`.
4. Handle resize by reading `getBoundingClientRect()`, capping `devicePixelRatio` at 2, and calling `ctx.setTransform(dpr,0,0,dpr,0,0)`.
5. Stop animating when off-screen (`IntersectionObserver`) or the tab is hidden — required, not optional, given the target devices.
6. Gate any continuous animation behind `prefers-reduced-motion`.
7. Clean up every listener and `cancelAnimationFrame` in the `useEffect` return.
8. Use pointer events (`pointerdown`/`pointermove`/`pointerup` + `setPointerCapture`) rather than mouse events so drag works on touch.
9. Colors for anything glowing should key off `--trace` (`#4EC5FF`, rgba variants at low alpha), composited with `globalCompositeOperation = 'lighter'` for additive light effects — see the beam/fringe rendering.

### Measurement-driven experiments (instruments, timing)

Follow `components/PendulumLab.js` / `lib/pendulum/usePendulumPhysics.js` for anything where a student takes a *reading* of a running simulation, rather than just watching one. Two deliberate departures from the rules above:

- **The physics accumulator must not pause off-screen or backgrounded, even though rendering still does.** Split the two: drive physics on a `setInterval`-based wall-clock accumulator that catches up on real elapsed time (fixed `dt`, no dependence on frame rate — see `usePendulumPhysics.js`), and keep it running for the whole duration of a run regardless of visibility; keep the `requestAnimationFrame` render loop and its `IntersectionObserver` pause exactly as in rule 5. If the physics loop paused with the render loop, a student could background the tab and return to a frictionless, already-finished reading instead of actually timing the thing — that defeats the experiment.
- **Don't gate the simulation's own motion behind `prefers-reduced-motion`.** That rule is for decorative animation (idle "breathing", the cursor field); a pendulum's swing is the experiment's content, not decoration, so it always runs. Idle/decorative flourishes layered on top of an experiment should still be gated as normal.

Instruments (`components/instruments/*`) are generic and experiment-agnostic: each takes a `trueValue*` prop and applies its own resolution (`lib/instruments/reading.js`'s `quantize`) and, where the experiment calls for it, a fixed session zero-offset (`lib/instruments/rng.js`'s `sessionUniform`, seeded once via `sessionStorage` so it's stable across reloads but not hard-coded). Keep instruments blind to anything but the value they're handed — e.g. the stopwatch must never be given pendulum state, or its "reaction time" error stops being real. Information may leave an instrument (the stopwatch's optional `onStop(seconds)`, which the walkthrough uses to know a timing was taken); nothing about the experiment goes in.

Not every instrument is a digital readout. Physical ones (vertical scale, angle plate) are drawn as objects on the bench at true scale — same pixels-per-metre conversion as the pendulum itself — which means their finest graduations are legitimately sub-pixel there; that's the point, not a bug. Reading them needs the press-and-hold lens. Their systematics are geometric, not a hidden random number added to a digital value: the vertical scale's printed "0" sits a session-seeded 1–2 mm below its physical top (which is level with the pivot), and the angle plate's printed degree scale sits at a session-seeded angular offset from true vertical (`lib/instruments/rng.js`'s `sessionUniform`/`sessionRandom`, consumed by the draw code instead of a component's readout) — 0.3°–1° with a random sign, so it's never negligible and a student reading the string at rest through the lens can catch it not sitting on 0°. The photogate is physical too but doesn't need the lens — it's a coarse mechanical object (posts + beam), sized to be legible at bench scale directly; only its trigger *log* is a digital panel (`components/instruments/Photogate.js`).

All bench-object tools start off — `open` in `PendulumLab.js` is `{}`, so the bench is empty until the student brings something in from the instrument menu. Bringing the photogate onto the bench (toggling it on) resets it to a fixed sensible pose near the pendulum, not wherever it was left before being toggled off — see the `toggleInstrument` callback.

The angle plate and vertical scale are the exception to all of that positioning: they're part of the apparatus, and the student toggles whether each is mounted, never where it sits — neither has a ref, a pose, a handle, or anything to drag. The angle plate follows the APhO 2023 apparatus, a large semicircular scale mounted behind the pendulum and centred on the pivot (`ANGLE_PLATE_RADIUS_M`, sized so its graduated arc crosses the string above the bob at every length). It reads the displacement angle directly (0° straight down, 90° at the horizontal each side, 1°/5°/10° graduations, numerals every 10°), with no numeric readout anywhere. The vertical scale is fixed beside the hanging string (`SCALE_EDGE_X_M`, graduated edge facing the string just clear of the bob at rest), physical top level with the pivot, running down past the bob's lowest point at full length; 1/5/10 mm graduations, centimetre numerals, and "cm" printed after every tenth numeral so the unit is in view wherever the lens is. The ticks and centimetre numerals are true scale and need the lens (a centimetre is ~5 px at bench zoom, ~3 px on a phone, so no per-centimetre numeral can read without it); large bold decimetre numerals (10–50, like a metre stick's) are the exception, drawn at max(10 px, true 6 mm) so they read at bench zoom, on a tab in the scale's colour wherever that's wider than the scale body (`printOnScale` in scene.js). The lens is 240 px across (`LENS_RADIUS_PX` in PendulumLens.js, which also sets its CSS size), narrower than the smallest bench canvas; its magnification is set separately in PendulumCanvas.js. Where a length runs to — string end or bob centre — is left entirely to the student. Both are drawn before the pendulum so the string swings in front (the scale in front of the plate, hiding the plate's ~8°–14° graduations on the right; the left half stays fully readable), and the stretch of string over either is redrawn as dark thread (`drawStringOverBackdrops`) since the light bench string would vanish against them. Pressing on either only ever raises the lens: moving before the hold delay cancels rather than dragging. Because the scale sits inside the bob's generous touch margin, `onDown` checks a press directly on the bob first, then the scale, and only then the bob's margin — so holding the scale at the bob's height reads it instead of grabbing the bob. On top of that order, wider zones make the lens easy to reach, checked only after the bob's margin so they never take a press meant for the bob: with the scale on, within 1.5 cm of the scale, within 8 cm of its edge, or within 120 px of the bob; with the angle plate on, 1.5 cm beyond its own margin, or within 120 px of the bob.

### How much an experiment tells the student (three tiers)

Every experiment part follows the pendulum's tiers of help. All of it is fields on the part's data definition (`data/pendulumGuide.js`), rendered by `ExperimentGuide`/`AnswerBox` — neither component owns any of the content.

1. **Always visible — the task.** `body`/`formulae`/`task` say what to produce, never how: the governing relation unrearranged, no axes, no method, and no sentence in the prose that restates the hint (the pendulum's Part B body once said different linearisations were needed for different ranges — that's the hint, printed where nobody has to choose to read it). No "Before you start, consider" questions either (`hints`, still rendered for the circuits experiments): a Socratic question is a hint everyone reads whether they wanted one or not.
2. **Opened deliberately — one hint.** `stuckHint`, collapsed in a native `<details>` whose summary ("Stuck? Show a hint") makes opening it a choice. Give one only where a part has a genuine stall point, and keep it to the *structure* of the solution: the pendulum's Part B hint says α and β need two ranges of release angle and two linearisations, and stops there — not which ranges, not what goes on either axis, not where T₀ comes from. Part A has none: T² against L is a single step with nothing to stall on. If a hint names an axis or a method, it has become the solution.
3. **The worked solution — linked, with a nudge to try first.** `footer` closes the problem pane at body-text size (not the bench notes' small muted size — these are meant to be found), the same on every part: "To see a worked solution, go to Worked examples. It is highly recommended to first try the experiment yourself.", then the Error analysis guide link. `answer.afterCommit` remains for anything that should appear only beside the reveal.

Outside the tiers, Part A alone has an opt-in GUIDED walkthrough (`components/PendulumWalkthrough.js`): a tutorial through one way of doing it, offered and never imposed, asking before telling. Part B has none and never shows the offer — carrying Part A's method to a different deliverable unaided is that part's point. A walkthrough never fixes a number of oscillations or repeats beyond what its own text says.

Answers: a task item's `answer` may be one spec or several (Part B's B3 has α and β). A true value that depends on the bench — Part B's T₀ = 2π√(L/g) on the current length — is a function evaluated once at commit (`lib/pendulum/benchLength.js` carries the length out of PendulumLab), with a `trueNote` saying what it was taken at. Links in any tier use `guideHref` so they survive a slug change.

### Shared draw functions at different scales (bench + lens)

`lib/pendulum/scene.js` exports one `drawScene(ctx, view, state)`. `PendulumCanvas.js` calls it every frame for the full bench (`view.showGuides: true`, its own `pxPerM`). The press-and-hold lens is **not** drawn inside the bench canvas — it's a separate small `<canvas>` in `PendulumLens.js`, positioned via `position:fixed` (escapes any ancestor's `overflow:hidden`, including the bench frame's) so it can extend past the bench's own edges — which matters, since a lens confined to the bench canvas gets clipped exactly where a student is likely to be reading, e.g. the angle plate's scale near the pivot at the top of the frame. `PendulumCanvas` never draws the lens itself; on a hold it only writes into two refs owned by `PendulumLab.js` — `sceneStateRef` (the same state object passed to its own `drawScene` call, refreshed every frame) and `lensRef` (`{active, clientX, clientY, worldX, worldY, pxPerM}`, viewport coordinates for CSS positioning plus the lens's own view transform) — and `PendulumLens` reads both every rAF frame and calls `drawScene` itself with that different view. Same function, two independent callers, zero duplicated drawing logic. `state.visible.{scale,anglePlate,photogate}` gates whether each is drawn at all — check the same flags in `PendulumCanvas`'s hit-testing so an invisible tool can't still be grabbed. The lens paints its own background *under* the scene afterwards (`destination-over`), because `drawScene` starts with a `clearRect`; a fill painted first is wiped, and the full-scale bench then shows through every gap. World space is meters with the origin at a fixed point (the pendulum pivot); every object's position is stored in those world coordinates, and each caller supplies its own `{ originX, originY, pxPerM }` to project world → canvas pixels. When a simulation needs a "zoomed" or "magnified" view of the same scene, extend `drawScene` and pass a different `view` — never duplicate the drawing logic into a second component/canvas.

The draggable bench object (the photogate) lives in a ref owned by the parent (`PendulumLab.js`), not React state — nothing outside the canvas needs to react to it, so mutating `ref.current` from `PendulumCanvas`'s pointer handlers and reading it every rAF frame avoids needless re-renders. Reading a fixed scale is a press-and-hold (`HOLD_DELAY_MS`/`HOLD_MOVE_CANCEL_PX` in `PendulumCanvas.js`, one `pendingHold` state for both the scale and the plate) rather than a mode switch the student has to know about. The photogate has no fine scale, so it skips the hold gesture entirely — grabbing it is always a plain drag.

Physics that depends on a draggable bench object's position (the photogate's beam) reads it straight from that object's ref inside the fixed-step accumulator — see `photogateRef`/`photogateVisible` in `usePendulumPhysics.js`. The beam is treated as a fixed point at a given angle from the pivot; "the string crosses the beam" reduces to the same interpolated angle-crossing technique used for turning points and the old fixed-position photogate, just against that point's angle instead of a hardcoded one, and gated on the beam being within the string's current reach.

### Circuit bench (grid, placement, persistent charge)

`components/CircuitBench.js` / `CircuitCanvas.js`, on top of `lib/circuits/model.mjs`. Grid intersections are the solver's nodes (a node id here — `"row,col"` — literally *is* the id `stepCircuit` sees, no translation layer); every two-terminal component occupies the edge between two adjacent nodes, and its orientation (horizontal/vertical) falls straight out of which edge it's on, so there's no separate rotate state. `lib/circuits/grid.js` is the pure geometry (`buildEdges`, `nearestEdge`); `lib/circuits/scene.js` is the pure per-symbol draw functions, shared verbatim between a placed component and its ghost preview.

- **Placement is arm-then-place, not drag-and-drop.** Tap an inventory card to arm it; a ghost then tracks the pointer to the nearest edge (dimmed/red if that edge is already occupied). Mouse users get this for free from real hover (`pointermove` fires without a button down), so a single click after hovering commits. Touch has no hover, so the same rule — *"does this release land on the edge that was already ghosted before this gesture began"* — degrades gracefully into a two-tap flow: the first tap has nothing to match against yet (just previews), the second tap on the same edge matches and commits. `CircuitCanvas` implements this with one rule (`wasGhostEdge` captured on `pointerdown`, compared on `pointerup`), not two separate code paths for mouse vs. touch.
- **Every inventory slot is a numbered physical instance** (`expandInventory` in `CircuitBench.js`), not a fungible count — two capacitors of the same value are two independent objects with independent charge histories. This is what makes "remove a charged capacitor, it keeps its charge in stock, place it back down elsewhere" fall out for free: the solver's persistent per-id state (see `model.mjs`) simply doesn't get touched by whether an id currently appears in the elements array a given tick, and instance identity is stable across arm/place/remove/undo.
- **Switch toggle, meter range, and capacitor discharge are experiment operations, not build actions** — none of them push an undo entry, only place/remove do. A placed switch is disambiguated with the same hold-delay/move-cancel pattern as the pendulum bench's press-and-hold (`HOLD_DELAY_MS`/`HOLD_MOVE_CANCEL_PX` in `CircuitCanvas.js`): a quick tap toggles it, a press-and-hold removes it — since a plain tap on any other placed component already means "remove." A meter's range lives in the placed component's own state (`comp.range`) exactly like a switch's `closed`, and resets to that type's default range on every fresh placement rather than persisting per-instance — switches here already reset on placement rather than remembering their old position, so range follows the same convention for consistency.
- **Solving is continuous**, via `useCircuitPhysics` — same wall-clock fixed-step accumulator as `usePendulumPhysics.js`, and for the same reason: a capacitor mid-charge is a real-time transient, so it must keep running off-screen/backgrounded while `CircuitCanvas`'s `requestAnimationFrame` render loop pauses normally. Nothing here is gated behind `prefers-reduced-motion` either, for the same reason the pendulum's swing isn't: a live meter reading and the placement ghost are the experiment's content and direct manipulation, not decorative animation.
- **The ammeter goes in series and is modeled as its own named shunt resistance**, not an ideal branch-current unknown — the solver is plain nodal analysis (see `model.mjs`'s header), so an ammeter is stamped exactly like a resistor of `el.shuntOhms`, and its reading is recovered afterward as ΔV/shuntOhms (`ammeterReading`). `shuntOhms` is a real property of the inventory item/placed component (e.g. `data/circuitsInventory.js`), not a buried constant — the point being a real ammeter's small non-zero resistance is a systematic error a later experiment might want to use deliberately, not just hide. Contrast the voltmeter (`type: 'meter'`), which taps two nodes without joining them (infinite impedance, no stamp at all) since it sits in parallel, not in series.
- **Voltmeter/ammeter readings are ranged, not auto-scaled** (`VOLT_RANGES`/`AMP_RANGES` in `lib/circuits/scene.js`): the student picks mV/V or µA/mA (Meters panel in `CircuitBench.js`), and the reading always displays in that range's own unit at that range's own fixed resolution — never a unit picked to make the number look nice. A value beyond the selected range's max reads `OL` (drawn in the danger color, not the reading color) instead of a number, exactly like a real meter that needs re-ranging. This doubles as the noise floor: every range's resolution (1e-4 V finest, 1e-7 A finest) sits five-plus orders of magnitude above the solver's GMIN leak (~1e-13 A for a node at a few volts — see `GMIN` in `model.mjs`), so leakage always rounds to a clean zero rather than a meaningless tiny decimal — no separate floor constant needed once ranges exist.
- **The board has no ground/earth component.** `stepCircuit` needs *some* reference node, so `CircuitBench` always passes a fixed sentinel (`'__ground__'`) that's never a real grid intersection — it just picks up model.mjs's GMIN leak like every other node. Only voltage *differences* (what a voltmeter reads) are physical, so which node this constant names is arbitrary and invisible to the student.
- **A meter on a section with no path to any source reads a dash, not a number.** GMIN keeps a fully isolated node's voltage numerically well-defined (that's the whole point of GMIN — see above), but that value is a numerical accident of an arbitrary regularization, not a measurement: two open switches isolating a voltmeter-tapped section from both the source and the rest of the circuit can read a confident-looking but meaningless value (e.g. 13.92 V from a 6 V source). `stepCircuit` runs a *second*, separate union-find (`connUf` in `model.mjs`, distinct from the one used for MNA node-identity reduction) that also unions across resistors/capacitors/vsources/the ammeter's own shunt — real conducting paths, just not same-potential ones — and returns `floatingNodes`: every node whose group contains no voltage-source terminal. `CircuitCanvas` checks a placed voltmeter/ammeter's two nodes against it and draws `---` (muted, not the danger color — this isn't an out-of-range error) instead of computing a reading. Deliberately a *second* union-find rather than extending the first: merging a resistor's two ends for MNA purposes would be wrong (they're genuinely at different potentials), but excluding resistors/capacitors from the *reachability* check would false-positive on any ordinary series circuit whose junctions aren't independently wire-tied to a source (see the regression case in `scripts/circuits-verify.mjs`'s Test 5).
- **The board persists across a part switch — it's not per-part state.** `CircuitsExperiment.js` renders one `CircuitBench` as `ExperimentWorkspace`'s `Bench`, and `Bench` is never re-mounted when the part pill switches (see `ExperimentWorkspace.js`: `<Bench dataTable={dataTable} … />` sits outside the per-part table/plot instances — `dataTable` itself changes with the part, but that's a prop update on the same stable `Bench` reference, not a remount). Placed components and every capacitor's charge — real React/solver state, not persisted to storage — survive a part switch the same way they survive a tab switch on mobile. This is deliberate for the circuits experiment specifically: Part B's whole framing is bringing back the capacitor characterized in Part A, still charged, without rebuilding.
- **A voltage-dependent capacitor's charge is the integral of C(U), never capacitanceFn(U)*U.** `stepCircuit` still uses the same trapezoidal-with-backward-Euler-restart companion model as a fixed capacitor, linearized each step around the previous step's own voltage (`vPrev`) — "evaluate C at the current voltage" means at that linearization point, re-read fresh every step, not cached from further back. What's persisted in `state.capacitorCharge` is real charge either way, so recovering `vPrev` from it means inverting the integral (`invertCharge`, safeguarded Newton/bisection, using `capacitanceFn` itself as the derivative) — there's no shortcut through "divide by C" once C isn't constant. A thermistor (`thermistorResistance`, the standard B-parameter equation) is the easy version of the same idea: no history at all, just re-evaluate R from `el.temperature` every step, exactly like a resistor. Neither is wired into the bench/inventory yet — verified independently in `scripts/circuits-nonlinear-verify.mjs` by recovering C(U) from simulated meter-style samples via I/(dU/dt), the same method a student would use, specifically to know an experiment built on this is soluble (and where a fixed sampling interval stops being able to resolve it — near the rail a capacitor charges toward, not near where C(U) itself peaks, a real and easy-to-get-backwards distinction) before any UI exists.

## Bench layout

Instrument panels render above the pinned apparatus when they overlap it, so their readings remain usable instead of being hidden by the apparatus background.

The experiment pages render `ExperimentWorkspace` outside `.wrap` in a `.bench-wrap` (full viewport width less a small gutter — the 1160px cap is for prose). On wide screens the bench column is its own sticky, viewport-high panel that scrolls internally; inside it (and under the header on narrow screens) the bench's `.bench-pinned` region — the apparatus frame — stays put while the bench's panels scroll beneath. The pin is sticky within the bench, so it lets go where the bench ends and the plot scrolls up into the whole column — nobody needs the apparatus while plotting; the plot canvas is capped so the whole plot block fits that column height. The workspace uses `overflow:clip`, not `hidden`, which would break that sticky. Canvases are 4:3 from width but capped at 45vh (min 280px), the lab pane at 900px content; both canvases already fit their drawing to any box. The pages are `section.bench-page`: a compact title and no lede (each part's problem statement is the opening context), so the bench starts ~70px under the header and pins almost from load. Nothing permanent sits between the apparatus and the readings: the how-to note is a dismissible BenchHint, and stock/instrument pickers are one-row trays that scroll sideways, never wrap.

Popovers never take layout height and never cover the apparatus. Every
positioned popover — an instrument's note, a walkthrough coach mark — goes
through `components/AnchoredPopover.js`: portaled to `<body>`, `position:fixed`,
on a side with room, scrolling its box into view if it must (and out from
under the apparatus, if the box is hit-tested as covered by it — the menu
row under a phone's pinned bench), never over `.bench-pinned`, never off
screen. It watches its own size too: when its content grows or shrinks (a
coach mark's answer opened) it is placed again as on open, and if no side
has room for all of it even after a scroll, its height is capped to the
room below its box and a `min-height:0; overflow-y:auto` child scrolls
inside it (the coach mark's `.coach-body`; BACK / NEXT / SWITCH TO SELF
stay in view). It never slides over the box it points at to fit. Don't
write a second positioning implementation. Things that must cost no height either are positioned over
empty space rather than laid out: BenchHint's dismissed "?" over the pinned
region's corner, the walkthrough offer over the canvas's bottom-left corner.
The one laid-out addition, the walkthrough offer at the top of the problem
pane on narrow screens, keeps a single line in both modes so the pane's height
doesn't change with the mode.

Instrument panels sit under the pinned region, not beside it. Once the
pinned region sticks, the first panel starts only the menu row and two gaps
(~69 px) below it. On the pendulum, the column scrolls ~96 px from where
the pinned region starts riding up before the panel passes under: less
than one wheel notch. With the how-to strip still up (85–210 px more of
pinned region), a laptop or phone had no room for a whole panel at all. So
placing a panel brings it into view for the student
(`lib/experiment/revealBelowPinned.js`), and placing the first one
collapses the strip to its "?" (BenchHint's `collapse`, as the walkthrough
does). After placing, every panel, the one placed before it and the menu
row above them are wholly on screen and clear of the pinned region at
1920×1080; at the smaller sizes the menu row (and, at 375×667, the
stopwatch once the photogate is placed) goes under it — the layout
baseline records which. Scrolling on past that still takes them under;
that is what a pinned region does, and the data pane below needs the
scroll.

On a short phone (under 900 px wide and 700 px tall; 375×667 is the
audit's) the pendulum canvas's floor drops from 340 px to 200 px: at that
width the drawing's scale is set by the width, so the extra height was
empty, and with it the pinned region left no room for the menu row and a
coach mark beside it. The instrument menu is one row that scrolls
sideways, and the table's + COL is sticky at its right edge, so neither
wraps or scrolls out of reach.

Check layout changes with the audits below rather than by eye.

## Audits and baselines

```
node scripts/layout-audit.mjs --base http://localhost:3000
node scripts/walkthrough-audit.mjs --base http://localhost:3000
```

Run against a server (`npm run build && npm run start`, or `npm run dev`).
Both drive a headless Chromium over the DevTools protocol — Edge at its
default Windows path, or `--edge <path>` / `$AUDIT_BROWSER` for anything else;
no Playwright dependency. Options: `--sizes` (comma-separated, e.g.
`1280x800,390x844`), `--out`, `--json`.

- `layout-audit.mjs` (default sizes 1920×1080, 1440×900, 1280×800, 390×844,
  375×667 — the commonest small phone, and the only one under 844 tall)
  renders the pendulum, circuits problem 2 and the circuit builder's expanded
  scope in use, and measures rather than eyeballs: panel heights, what's on
  screen from load, whether a reading can be scrolled into view without the
  pinned apparatus covering it, and where each instrument note opens. Its
  `pendulum-panels-<size>` pass starts from a fresh load with the how-to
  strip up, places the stopwatch and then the photogate, and checks each
  new panel, the panel before it and the menu row are wholly on screen
  and clear of the pinned region with no scrolling, then records how far
  the bench can scroll on before the stopwatch passes under
  (`scrollWhileClear`). It also checks the GUIDED / SELF toggle: where it
  is at load and once scrolled to (on screen, painted on top, not
  overlapping the pinned region), and that GUIDED and SELF set the stored
  mode and show or clear the coach mark (`modeToggleReach`, `modeToggle`).
  The toggle sits above the apparatus, so once a panel is placed it has
  scrolled off the top at 1440×900, 1280×800 and 390×844 (`afterPanels`);
  the student scrolls back up to it. With the taller pendulum canvas from
  main's CSS (min 340px, max 52vh) and the toggle's row above it, placing
  a panel leaves no room for the menu row above it at 1440×900, 1280×800
  and 390×844, so the row goes under the pinned region until the student
  scrolls back up; the baseline records that. The older `reach` checks only ask whether a
  panel appears when scrolled to, which passed throughout the two months
  the panels could not be read with the strip up.
- `layout-audit.mjs --pages caliper` audits the vernier caliper on its own
  page (`/instruments/caliper`) at session seed 2006, so its jaw zero is the
  same every run. It covers the note and the magnifier opening on screen and
  clear of the panel, the panel's height unchanged with either open, the
  jaws dragged shut, the magnifier panned, and the jaws opened to 10 cm under
  it. Write it to its own JSON (`--json
  scripts/audit-output/layout-audit-caliper.json`) and compare with
  `scripts/layout-audit.caliper.baseline.json`.
- `layout-audit.mjs --pages goniometer` does the same for the goniometer
  (`/instruments/goniometer`, seed 2006): the frame's height with the note
  open and closed, the note on screen and clear of it, and the table's
  printed reading (the canvas's `data-table`) after a table drag, an arm
  drag, three arrow keys and a drag past each stop (45 → 30 → 60 → 61.5 →
  80 → 15). Its JSON goes to `scripts/audit-output/layout-audit-goniometer.json`,
  compared with `scripts/layout-audit.goniometer.baseline.json`.
- `layout-audit.mjs --pages microwave` takes the microwave experiment
  (`/simulations/microwave`, seed 2006) through both parts: the hint and
  each note (goniometer, multimeter, caliper) on screen and clear of the
  apparatus; Part A's meter with nothing mounted, at six printed angles
  with the slab, three READs, and with the beam block; the caliper on the
  slab, dragged shut onto it, and its magnifier; the metre rule against the
  slab and its magnifier; Part B's meter in line,
  at five gaps on the bare slider (and that the slider shows no value), and
  the caliper opened onto a 2.0 cm gap; the answer boxes' fields and
  QuickEntry. Panels are scrolled to just under the pinned apparatus before
  a drag or a popover, as a student would; `panelClear` records that the
  caliper stays in view with its magnifier open. The meter's noise isn't
  seeded, so its readings vary in the last digit run to run; compare their
  size, not their digits. JSON to
  `scripts/audit-output/layout-audit-microwave.json`, baseline
  `scripts/layout-audit.microwave.baseline.json`. The default run covers
  the three pages above and keeps its own baseline.
- `layout-audit.mjs --pages disk` takes the glass disk
  (`/simulations/disk`, seed 24002, so the rim's session zero is +0.65° every
  run) through its one panel: the disk's note and the panel's note on screen
  and clear of the apparatus; the remote screen's READ at the load position;
  a drag of the laser and four arrow keys; READ at N = 3, 4 and 5; a
  press-and-hold on the entry rim that raises the magnifier, moves it with the
  pointer and releases it; the stage set to 0.000 by drag and keys and the disk
  lifted out for the zero check (the undeviated beam, and READ disabled); then
  back to the working angle with a reading for the screenshots. It records
  whether the panel, menu and canvas sit under the pinned region without a
  scroll at each size, and whether the panel can be scrolled into view. JSON to
  `scripts/audit-output/layout-audit-disk.json`, baseline
  `scripts/layout-audit.disk.baseline.json`.
- `layout-audit.mjs --pages prism` takes the dispersion bench
  (`/simulations/prism`, seed 27001, so the screen's zero and the tape's L are
  the same every run) through its one panel: the prism's note and the tape's
  note on screen and clear of the apparatus; the tape's READ; each mercury line
  selected and its screen reading recorded; the table turned by keys (a
  quarter-degree step, a 0.05° Shift step) and by a drag; the TIR state past the
  critical window; the turn-back, with the reading flat either side of it; the
  prism lifted out (undeviated reference, no line readings); the tape panel out
  with its graduation drawn on the bench; a press-and-hold anywhere that raises
  the magnifier, moves it and releases it;
  then the turn-back frame for the screenshots. It records whether the panel,
  menu and canvas sit under the pinned region without a scroll at each size,
  and whether the panel can be scrolled into view. JSON to
  `scripts/audit-output/layout-audit-prism.json`, baseline
  `scripts/layout-audit.prism.baseline.json`.
- `walkthrough-audit.mjs` (default the same five sizes) takes the pendulum's
  GUIDED walkthrough end to end, doing each step's action as a student would,
  with the how-to strip up and dismissed: every coach mark on screen and clear
  of the apparatus; the control each step names (SCALE, the slider, the
  scale and the bob on the canvas, RELEASE, START, + COL, + ROW…) still
  pressable with the mark up — its centre hit-tested with
  `elementFromPoint` must land on it, with the share of it under the mark
  recorded (`reach`; failures under the mark in `controlsCovered`, and
  any control that can't be pressed for any reason — under the
  apparatus, the header, off screen — in `controlsUnreachable`), since a
  mark can be on screen and clear of the apparatus and still sit on the
  button it names, and the audit's own `.click()`s go straight through it;
  at each question step, the answer opened and the mark still wholly on
  screen with its actions in view, capped or not, and the control still
  reachable (`withAnswer`, failures in `answerOffScreen`); each question shown with its answer closed, no instrument
  note opening, panel heights unchanged from step 1 to the end, the last step
  offering NEXT before its condition holds and returning to SELF when it does, Part B showing no offer and no marks, BACK, SWITCH TO
  SELF, Escape, and on a phone the PROBLEM tab's offer. A separate pass, from
  a fresh load at each size, commits a Part B T₀ and checks the reveal's true
  value is a number (`<size>-t0Reveal`), so a walkthrough that fails can't
  hide it: a
  PendulumLab that stops publishing the bench length (`lib/pendulum/
  benchLength.js`) commits NaN and marks every T₀ wrong, as one deployed
  build did. Run it against any PendulumLab before it ships, not only this
  tree's: a lab that renders its own walkthrough, rather than
  PendulumWalkthrough, fails at its first step.

Output (JSON and screenshots) goes to `scripts/audit-output/`, which is
gitignored. Compare a run's JSON with `scripts/layout-audit.baseline.json` /
`scripts/walkthrough-audit.baseline.json`; replace a baseline only when a
layout change is deliberate, and say so in the commit.

## Where the numbers come from

Nothing a student or reader sees as a measured or "true" number is typed in
by hand.

- **Worked examples.** Every reading in the guide's worked examples, and
  every number carried through them, is generated. Part A comes from
  `scripts/worked-example-parta.mjs`: stopwatch timings with real
  press-to-press reaction jitter, five repeats at one length, half the range
  carried to single timings elsewhere — a fixed seed, and its result misses g,
  which the example explains. Part B and its Figs. 5.1–5.2
  (`content/guide/figures/PartBStageOne.js` / `PartBStageTwo.js`) come from
  `scripts/worked-example-partb.mjs`: the exact AGM period at L = 0.500 m,
  photogate-quantised. The microwave examples, Part A (`two-minima`) and
  Part B (`straight-and-wrong`), come from
  `scripts/worked-example-microwave.mjs` at seed 2006, and Part B's
  cross-seed figures from the same script with `SWEEP=1`; Fig. 5.3
  (`content/guide/figures/MicrowavePartA.js`, the scan) and Fig. 5.4
  (`content/guide/figures/MicrowavePartB.js`) are drawn from that seed's
  output. Every line in them is drawn with `scripts/lib/lines.mjs` —
  best, steepest and shallowest lines through every error bar, never a
  regression. The disk examples come from `scripts/disk-verify.mjs`: Part A
  (`hidden-zero`) from check 11 at seed 24001 and a rim zero of +0.65°, with
  its corner figures from check 8 and its sampling spread from check 9; Part B
  (`minimum-window`) from check 12, the same session's Part B draws (seed
  24002) at the same rim zero, with its session-to-session spread and ±20°
  comparison from check 4. Fig. 5.5
  (`content/guide/figures/DiskScan.js`) is drawn from check 12's coarse and
  fine readings. Regenerate from the scripts; never hand-edit the numbers.
- **The simulations' true values.** The pendulum's g is `G` in
  `lib/pendulum/model.mjs` (9.787 m s⁻², a plausible local value, not the
  textbook 9.81). Part B's α = 1/4 and β = 9/64 are the true series
  coefficients of the exact period, which the simulation reproduces because it
  integrates the full equation of motion. Part B's T₀ = 2π√(L/g) is computed at
  the moment of commit from the length on the bench
  (`lib/pendulum/benchLength.js`).
- **Physics models are verified before anything is drawn on them**:
  `scripts/pendulum-verify.mjs` and `pendulum-partb-verify.mjs` (against the
  exact AGM period), and `scripts/circuits-verify.mjs`,
  `circuits-nonlinear-verify.mjs`, `circuits-inductor-verify.mjs`,
  `circuits-capture-verify.mjs` and `circuits-generator-verify.mjs` for the
  circuit solver, `microwave-verify.mjs`, and `disk-verify.mjs` for
  Experiment 1's disk, `crystallography-verify.mjs` for the 1D crystal.
  Plain Node: `node scripts/<name>.mjs`.
- **A verify script must model the same procedure the task asks for and the
  worked example teaches.** `microwave-verify.mjs` subtracted `gon.read(0)`,
  a zero check the worked example never makes. It passed every check while
  the bench gave a wrong answer in roughly two sessions out of three. A
  verification that models a more careful student than the guide teaches
  verifies nothing. Where a script checks only physics (an integrator
  against the exact period, the solver against an analytic decay), say so
  in its header. Then nobody reads it as proof that the task is soluble.
- **A bound on a fixed unknown is added to the uncertainty, not combined with
  it in quadrature.** The disk rim's half-degree leftover survives the zero
  check and is a limit on a fixed unknown, not a standard uncertainty of a
  random one: `scripts/disk-verify.mjs` check 8 adds it to the fit error and
  judges it at the bound, with the residual pinned at 0.25°, because the
  residual is uniform on ±0.25° rather than Gaussian and a coverage fraction
  describes typical behaviour only. Quadrature everywhere else in the guide;
  this is the one place it is the wrong tool.
- **Instrument systematics** (the angle plate's offset, the disk's rim
  zero, the caliper's jaw zero, the multimeter's dark current) are session-seeded through
  `lib/instruments/rng.js` — fixed for a session, never hard-coded.
- **Which instruments carry a session zero.** A zero error goes on an
  instrument only where the student can find it with a check the guide
  teaches, and where an answer either survives it or the check is part of
  the task. Otherwise it is a trap no procedure gets out of. Keep this list
  and the guide in step: content/guide/measurement.js tells students to
  check zeros, and an instrument it names must have one to find.

  | instrument | session zero | why |
  | --- | --- | --- |
  | pendulum angle plate | yes, 0.3°–1°, random sign (`angle-plate-offset-*`, PendulumLab.js) | visible through the lens with the string hanging at rest |
  | vernier caliper | yes, ±0.01 cm (`caliper-zero`, lib/instruments/caliper.mjs) | the closed-jaw check; the guide's example of finding a zero |
  | multimeter (microwave) | dark current, not a zero offset (lib/microwave/instruments.mjs) | measured by blocking the beam, as the worked example does |
  | photodiode meter (crystallography) | dark current, not a zero offset (lib/crystallography/instruments.mjs) | measured with the laser blocked, and it must be subtracted from both peaks or the sinc ratio and so a/b go high |
  | pendulum vertical scale | no — removed; printed 0 level with the pivot (lib/pendulum/scene.js) | it would cancel in Part A's gradient and Part B never reads the scale, but the Part A worked example is generated without it and explains its intercept as a timing; the guide no longer tells students to look for one |
  | disk rim scale (Experiment 1) | yes, 0.5°–1°, random sign (`disk-rim-zero-*`, lib/disk/instruments.mjs) | found by reading the undeviated beam with no disk mounted, which nothing asks for; Part A's gradient carries it and Part B, using only differences, doesn't, so the two disagree by 2σ or more in essentially every session (scripts/disk-verify.mjs, checks 5–7). Never under 0.5°: at −0.3° 29% of sessions fall short; the ±0.25° the check itself leaves is a bound, so Part A quotes it added to the fit error, not in quadrature (check 8; check 9 reports how the total moves with the student's sampling) |
  | goniometer | no — removed (docs/microwave-bench.md) | it does not cancel in n |
  | metre rule | no, never had one (lib/instruments/rule.mjs) | 0 at the end |
- **Layout numbers** come from the audits above, against their baselines.

## Notes

- Dependency versions in `package.json` are floors (`^`), not pins — bump deliberately, don't assume the installed version is exactly what's declared.
- Content for simulations/papers pages is currently stubbed ("Nothing here yet...") — building out `simulations/[slug]/page.js` and `papers/[slug]/page.js` content is expected future work, not a bug.
