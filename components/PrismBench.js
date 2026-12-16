'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import BenchHint from './BenchHint';
import PrismLens from './PrismLens';
import InstrumentMenu from './instruments/InstrumentMenu';
import MeasuringTape from './instruments/MeasuringTape';
import { InstrumentNoteButton, InstrumentNotePopover, useInstrumentNote } from './instruments/InstrumentNote';
import {
  LINES_NM,
  PRISM_EXTENT,
  PRISM_FILL,
  TABLE_FINE,
  TABLE_MAX,
  TABLE_MIN,
  TABLE_START,
  TABLE_STEP,
  drawPrismScene,
  prismLineStates,
} from '@/lib/prism/prismScene';
import { TAPE_RESOLUTION, createScreen, createTape } from '@/lib/prism/instruments.mjs';
import { revealBelowPinned } from '@/lib/experiment/revealBelowPinned';
import { prismDevices } from '@/data/prismDevices';

// The dispersion bench: the apparatus pinned above, the instrument menu and
// the tape panel. One apparatus, one method (Experiment 2, docs/optics-plan.md).
//
// The prism sits on an ungraduated table at the centre of the canvas; the
// collimator's beam is the horizontal line y = 0. Dragging the table sideways
// (or the arrow keys) turns it, and the incidence with it — but the bench
// never displays an angle, because there is no angular scale: the deviation is
// measured from two lengths, the screen reading and the tape. The screen's
// printed zero is offset from the undeviated beam by a session h0
// (lib/prism/instruments.mjs), which the student finds by removing the prism.
//
// The spectral-line selector chooses which mercury line is bright; the other
// three stay visible softly, so the dispersion is seen rather than inferred.
// A press-and-hold anywhere on the bench raises the lens
// (components/PrismLens.js) that draws the same scene at a larger scale; a
// move before the hold delay turns the table if the press began on the left
// half, which is the disk's drag-or-hold precedence. The tape is the only
// instrument panel: it is placed from the menu, brings itself under the pinned
// apparatus, collapses the how-to strip, and prints its graduation on the
// bench from the table's axis to the screen.

const HOLD_DELAY_MS = 380; // press-and-hold threshold before the lens raises
const HOLD_MOVE_CANCEL_PX = 6; // moving more than this before the delay means "drag", not "hold"
const ROT_PER_PX = 0.12; // degrees per drag pixel; the left half is the grab zone
const MENU = [{ key: 'tape', label: 'MEASURING TAPE' }];
const PANELS = { tape: 'MEASURING TAPE' };

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

export default function PrismBench() {
  const note = useInstrumentNote('prism');
  const labRef = useRef(null);
  const canvasRef = useRef(null);
  const viewRef = useRef(null);
  const dragRef = useRef(null);
  const holdTimerRef = useRef(null);
  const lensRef = useRef({ active: false, clientX: 0, clientY: 0, worldX: 0, worldY: 0 });
  const sceneStateRef = useRef({
    tableDeg: TABLE_START,
    length: 100,
    h0: 2.5,
    screen: null,
    lineNm: LINES_NM[0],
    prismRemoved: false,
  });
  const [size, setSize] = useState(null);
  const [tableDeg, setTableDeg] = useState(TABLE_START);
  const [lineNm, setLineNm] = useState(LINES_NM[0]);
  const [prismRemoved, setPrismRemoved] = useState(false);
  const [screen, setScreen] = useState(null);
  const [tape, setTape] = useState(null);
  const [tapeReading, setTapeReading] = useState(null);
  const [open, setOpen] = useState({});
  const [panelPlaced, setPanelPlaced] = useState(false);

  // Session-seeded, so made on the client: the screen's printed zero and the
  // quantizers of the screen and tape. Both instruments are exact otherwise.
  useEffect(() => {
    setScreen(createScreen());
    setTape(createTape());
  }, []);

  const length = tape?.length ?? 100;
  const h0 = screen?.h0 ?? 2.5;
  const lines = screen ? prismLineStates({ tableDeg, length, screen }) : [];
  const active = lines.find((l) => l.lambdaNm === lineNm) ?? null;

  // What the lens draws, refreshed whenever the bench's state changes.
  useEffect(() => {
    sceneStateRef.current = { tableDeg, length, h0, screen, lineNm, prismRemoved, showTape: !!open.tape };
  }, [tableDeg, length, h0, screen, lineNm, prismRemoved, open.tape]);

  // The canvas's CSS box, for the DPR fit and the drag's cm-per-pixel.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const measure = () => {
      const r = canvas.getBoundingClientRect();
      setSize({ w: r.width, h: r.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size || !size.w || !screen || !tape) return;
    const { w, h } = size;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const E = PRISM_EXTENT;
    const pxPerCm = Math.min((w * PRISM_FILL) / (E.right - E.left), (h * PRISM_FILL) / (E.top - E.bottom));
    const view = {
      cx: w / 2 - ((E.left + E.right) / 2) * pxPerCm,
      cy: h / 2 + ((E.top + E.bottom) / 2) * pxPerCm,
      pxPerCm,
      width: w,
      height: h,
    };
    viewRef.current = view;
    drawPrismScene(ctx, view, {
      tableDeg,
      length: tape.length,
      h0: screen.h0,
      screen,
      lineNm,
      prismRemoved,
      showTape: !!open.tape,
    });
  }, [size, tableDeg, lineNm, prismRemoved, screen, tape, open.tape]);

  const pointerPx = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { px: e.clientX - r.left, py: e.clientY - r.top };
  };
  const worldAt = (px, py) => {
    const v = viewRef.current;
    return { x: (px - v.cx) / v.pxPerCm, y: (v.cy - py) / v.pxPerCm };
  };
  const clearHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };
  const showLens = (clientX, clientY, world) => {
    lensRef.current = {
      active: true,
      clientX,
      clientY,
      worldX: world.x,
      worldY: world.y,
    };
  };

  const onDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas || !viewRef.current) return;
    e.preventDefault();
    // A press is how the student reaches the keys: the canvas takes focus
    // without letting the press scroll the pinned bench.
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    const { px, py } = pointerPx(e);
    const world = worldAt(px, py);
    // The table's grab zone is the whole left half of the canvas, not the small
    // prism: a plain press-and-hold still raises the lens, but a press that
    // moves before the delay turns the table. The right half is lens-only.
    const onLeftHalf = px <= viewRef.current.width / 2;
    clearHold();
    dragRef.current = {
      target: 'pending',
      table: onLeftHalf,
      startX: e.clientX,
      startY: e.clientY,
      startPx: px,
      startPy: py,
      from: tableDeg,
    };
    const dx = e.clientX;
    const dy = e.clientY;
    holdTimerRef.current = setTimeout(() => {
      const d = dragRef.current;
      if (!d || d.target !== 'pending') return;
      d.target = 'lens';
      showLens(dx, dy, world);
    }, HOLD_DELAY_MS);
  };

  const onMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const { px, py } = pointerPx(e);
    if (d.target === 'pending') {
      if (Math.hypot(px - d.startPx, py - d.startPy) <= HOLD_MOVE_CANCEL_PX) return;
      clearHold();
      if (!d.table) {
        dragRef.current = null;
        return;
      }
      d.target = 'table';
      canvasRef.current?.classList.add('dragging');
    }
    if (d.target === 'table') {
      // Geared down so the 0.76-degree turn-back flat can be swept by hand:
      // whichever of the two drag axes moved further sets the angle, at
      // 0.12 degrees a pixel.
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      const delta = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
      setTableDeg(clamp(d.from + delta * ROT_PER_PX, TABLE_MIN, TABLE_MAX));
    } else if (d.target === 'lens') {
      if (!viewRef.current) return;
      showLens(e.clientX, e.clientY, worldAt(px, py));
    }
  };

  const onUp = () => {
    clearHold();
    if (lensRef.current.active) lensRef.current = { ...lensRef.current, active: false };
    dragRef.current = null;
    canvasRef.current?.classList.remove('dragging');
  };

  const onKey = (e) => {
    const step = e.shiftKey ? TABLE_FINE : TABLE_STEP;
    if (e.key === 'ArrowLeft') setTableDeg((t) => clamp(t - step, TABLE_MIN, TABLE_MAX));
    else if (e.key === 'ArrowRight') setTableDeg((t) => clamp(t + step, TABLE_MIN, TABLE_MAX));
    else return;
    e.preventDefault();
  };

  const readTape = useCallback(() => {
    if (tape) setTapeReading(tape.read());
  }, [tape]);

  const toggle = useCallback((key) => setOpen((o) => ({ ...o, [key]: !o[key] })), []);

  // A panel just placed is brought wholly into view under the pinned
  // apparatus, and the first one collapses the how-to strip to its "?" (the
  // disk's pattern: docs/conventions.md, Bench layout).
  const prevOpenRef = useRef(open);
  useEffect(() => {
    const placed = Object.keys(PANELS).filter((k) => open[k] && !prevOpenRef.current[k]);
    prevOpenRef.current = open;
    if (!placed.length) return undefined;
    setPanelPlaced(true);
    const name = PANELS[placed[placed.length - 1]];
    let raf = 0;
    let lastTop = null;
    let still = 0;
    let frames = 0;
    const tick = () => {
      const el = [...(labRef.current?.querySelectorAll('.instrument-panels .instrument') ?? [])].find(
        (e) => e.querySelector('.instrument-head b')?.textContent === name
      );
      const top = el?.getBoundingClientRect().top ?? null;
      still = top !== null && top === lastTop ? still + 1 : 0;
      lastTop = top;
      if (still >= 2 || ++frames >= 20) revealBelowPinned(el);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open]);

  return (
    <div className="pendulum-lab prism-bench" ref={labRef}>
      <div className="prism-frame bench-pinned" ref={note.panelRef}>
        <canvas
          ref={canvasRef}
          className="prism-canvas"
          data-rotation={tableDeg.toFixed(2)}
          data-line={lineNm}
          data-prism={prismRemoved ? 'out' : 'in'}
          data-tir={active?.tir && !prismRemoved ? '1' : '0'}
          data-h0={screen ? screen.h0.toFixed(3) : ''}
          data-length={tape ? tape.length.toFixed(3) : ''}
          data-q={active?.q == null || prismRemoved ? '' : active.q.toFixed(1)}
          tabIndex={0}
          aria-label="A mercury lamp and collimator at the left, a 60-degree prism on a rotating table at the centre, and a ruled screen at the right, seen from above. Drag across the left half, or use the left and right arrow keys, to turn the table; Shift makes a 0.05-degree step. Press and hold anywhere to raise the magnifier, and drag while it is raised to move it over the bench."
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKey}
        />
        <PrismLens lensRef={lensRef} sceneStateRef={sceneStateRef} />
        <div className="prism-controls">
          <b>DISPERSION</b>
          <div className="prism-lines" role="group" aria-label="Mercury spectral line">
            {LINES_NM.map((nm) => (
              <button
                key={nm}
                type="button"
                className={lineNm === nm ? 'active' : ''}
                aria-pressed={lineNm === nm}
                aria-label={`${nm.toFixed(1)} nanometre line`}
                onClick={() => setLineNm(nm)}
              >
                {nm.toFixed(1)}
              </button>
            ))}
            <span className="prism-unit">nm</span>
          </div>
          <button
            type="button"
            className="prism-mount"
            aria-pressed={!prismRemoved}
            onClick={() => setPrismRemoved((r) => !r)}
          >
            PRISM: {prismRemoved ? 'REMOVED' : 'IN'}
          </button>
          {!prismRemoved && active?.tir && (
            <span className="prism-tir" role="status">
              TOTAL INTERNAL REFLECTION
            </span>
          )}
          <span className="instrument-head-end">
            <span className="instrument-res">60.00°</span>
            <InstrumentNoteButton note={note} name="prism and screen" />
          </span>
        </div>
        <BenchHint id="prism" collapse={panelPlaced}>
          Drag across the left half, or use ←/→, to turn the prism; Shift makes a 0.05° step.
          Press and hold anywhere to raise the magnifier, then drag it over the rule or the
          tape. With the prism removed, the beam runs straight to the screen.
        </BenchHint>
        <InstrumentNotePopover note={note} name="prism and screen">
          {`${prismDevices.prism.note} ${prismDevices.screen.note}`}
        </InstrumentNotePopover>
      </div>

      <InstrumentMenu items={MENU} open={open} onToggle={toggle} />

      <div className="instrument-panels">
        {open.tape && (
          <MeasuringTape
            reading={tapeReading}
            resolution={TAPE_RESOLUTION}
            onRead={readTape}
            disabled={!tape}
            note={prismDevices.tape.note}
          />
        )}
      </div>
    </div>
  );
}
