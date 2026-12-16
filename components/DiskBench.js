'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import BenchHint from './BenchHint';
import DiskLens from './DiskLens';
import InstrumentMenu from './instruments/InstrumentMenu';
import RemoteScreen from './instruments/RemoteScreen';
import { InstrumentNoteButton, InstrumentNotePopover, useInstrumentNote } from './instruments/InstrumentNote';
import { DISK_EXTENT, DISK_FILL, drawDiskScene } from '@/lib/disk/diskScene';
import { DISK_R, beamOffset, deviation } from '@/lib/disk/model.mjs';
import {
  RIM_RESOLUTION,
  SCREEN_RESOLUTION,
  createRimScale,
  createScreen,
} from '@/lib/disk/instruments.mjs';
import { revealBelowPinned } from '@/lib/experiment/revealBelowPinned';
import { diskDevices } from '@/data/diskDevices';

// The glass disk bench: the apparatus pinned above, the instrument menu, and
// the panels. One apparatus for both parts (Experiment 1), so the bench is
// not remounted when the part changes; the order selector is the student's
// and starts at the Part A order.
//
// The disk and its graduated ring are fixed at the centre of the canvas; the
// laser rides a vertical translation stage to their left and its beam is
// always horizontal. Dragging the laser up or down (or the arrow keys) changes
// the height at which the beam enters, which is the incidence: the stage's
// position in cm is the beam's height above the disk's centre, and is never
// turned into an angle for display. The rim scale is drawn through the
// session zero (lib/disk/instruments.mjs), and the bench never says what that
// zero is: the student reads it off the scale.
//
// A press on the laser drags it. A press anywhere else that is held still
// raises the reading lens (components/DiskLens.js, the pendulum's pattern),
// which draws the same scene at a larger scale; moving before the hold delay
// cancels rather than starts something. The Remote Screen panel is the only
// place the deviation is shown, and only on READ, through createScreen. It is
// not a logger; the data table is the student's own (QuickEntry). The panel is
// placed from the menu like the microwave bench's instruments, and placing it
// brings it into view under the pinned apparatus
// (lib/experiment/revealBelowPinned.js).

const ORDERS = [3, 4, 5];
const STAGE_STEP = 0.005; // cm, the stage's finest step
const STAGE_COARSE = 0.05; // cm, with Shift or PageUp/PageDown
const START_OFFSET = beamOffset(45); // cm: a working angle on load, not an answer
const LASER_GRAB_X = -8.3; // cm: a press left of the ring and near the beam grabs the laser
const HOLD_DELAY_MS = 380; // press-and-hold threshold before the lens raises
const HOLD_MOVE_CANCEL_PX = 6; // moving more than this before the delay means "drag", not "hold"
const LENS_TICK_PX = 6; // a degree at the rim, in the lens: the half degree is then readable
const LENS_ZOOM_MIN = 3.5;
const LENS_ZOOM_MAX = 7.5;
const MENU = [{ key: 'screen', label: 'REMOTE SCREEN' }];
const PANELS = { screen: 'REMOTE SCREEN' };

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const RAD = Math.PI / 180;

export default function DiskBench() {
  const note = useInstrumentNote('disk');
  const labRef = useRef(null);
  const canvasRef = useRef(null);
  const viewRef = useRef(null);
  const dragRef = useRef(null);
  const holdTimerRef = useRef(null);
  const lensRef = useRef({ active: false, clientX: 0, clientY: 0, worldX: 0, worldY: 0, pxPerCm: 1 });
  const sceneStateRef = useRef({ offsetCm: START_OFFSET, zeroDeg: 0, order: 3, diskRemoved: false });
  const [size, setSize] = useState(null);
  const [offsetCm, setOffsetCm] = useState(START_OFFSET);
  const [order, setOrder] = useState(3);
  const [diskRemoved, setDiskRemoved] = useState(false);
  const [open, setOpen] = useState({});
  const [rim, setRim] = useState(null);
  const [screen, setScreen] = useState(null);
  const [reading, setReading] = useState(null);
  const [panelPlaced, setPanelPlaced] = useState(false);

  // Session-seeded, so made on the client: the rim's printed zero and the
  // screen's quantizer. Both are exact instruments otherwise.
  useEffect(() => {
    setRim(createRimScale());
    setScreen(createScreen());
  }, []);

  // What the lens draws, refreshed whenever the bench's state changes.
  useEffect(() => {
    sceneStateRef.current = { offsetCm, zeroDeg: rim?.zeroDeg ?? 0, order, diskRemoved };
  }, [offsetCm, order, diskRemoved, rim]);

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
    if (!canvas || !size || !size.w || !rim) return;
    const { w, h } = size;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const E = DISK_EXTENT;
    const pxPerCm = Math.min((w * DISK_FILL) / (E.right - E.left), (h * DISK_FILL) / (E.top - E.bottom));
    const view = {
      cx: w / 2 - ((E.left + E.right) / 2) * pxPerCm,
      cy: h / 2 + ((E.top + E.bottom) / 2) * pxPerCm,
      pxPerCm,
      width: w,
      height: h,
    };
    viewRef.current = view;
    drawDiskScene(ctx, view, { offsetCm, zeroDeg: rim.zeroDeg, order, diskRemoved });
  }, [size, offsetCm, order, diskRemoved, rim]);

  // Moving the stage, or measuring at a new order, makes the last reading
  // stale; the screen holds a reading until READ is pressed again.
  const changeOffset = useCallback((v) => {
    setOffsetCm(clamp(v, -DISK_R, DISK_R));
    setReading(null);
  }, []);
  const chooseOrder = useCallback((n) => {
    setOrder(n);
    setReading(null);
  }, []);
  const toggleDisk = useCallback(() => {
    setDiskRemoved((r) => !r);
    setReading(null);
  }, []);

  const pointerPx = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { px: e.clientX - r.left, py: e.clientY - r.top };
  };
  const worldAt = (px, py) => {
    const v = viewRef.current;
    return { x: (px - v.cx) / v.pxPerCm, y: (v.cy - py) / v.pxPerCm };
  };
  const lensScale = () => {
    const s = viewRef.current?.pxPerCm ?? 1;
    return s * clamp(LENS_TICK_PX / (RAD * DISK_R * s), LENS_ZOOM_MIN, LENS_ZOOM_MAX);
  };
  const clearHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };
  const showLens = (clientX, clientY, px, py) => {
    const world = worldAt(px, py);
    lensRef.current = {
      active: true,
      clientX,
      clientY,
      worldX: world.x,
      worldY: world.y,
      pxPerCm: lensScale(),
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
    // The laser's body, barrel, aperture and carriage; a press near the beam
    // at the left of the ring is still a press on the laser.
    const onLaser = world.x >= -11.9 && world.x <= LASER_GRAB_X && Math.abs(world.y - offsetCm) <= 1.5;
    clearHold();
    dragRef.current = {
      target: 'pending',
      laser: onLaser,
      startY: e.clientY,
      startPx: px,
      startPy: py,
      from: offsetCm,
    };
    const dx = e.clientX;
    const dy = e.clientY;
    holdTimerRef.current = setTimeout(() => {
      const d = dragRef.current;
      if (!d || d.target !== 'pending') return;
      d.target = 'lens';
      showLens(dx, dy, px, py);
    }, HOLD_DELAY_MS);
  };

  const onMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const { px, py } = pointerPx(e);
    if (d.target === 'pending') {
      if (Math.hypot(px - d.startPx, py - d.startPy) <= HOLD_MOVE_CANCEL_PX) return;
      clearHold();
      if (!d.laser) {
        dragRef.current = null;
        return;
      }
      d.target = 'laser';
      canvasRef.current?.classList.add('dragging');
    }
    if (d.target === 'laser') {
      const s = viewRef.current?.pxPerCm ?? 1;
      changeOffset(d.from + (d.startY - e.clientY) / s);
    } else if (d.target === 'lens') {
      showLens(e.clientX, e.clientY, px, py);
    }
  };

  const onUp = () => {
    clearHold();
    if (lensRef.current.active) lensRef.current = { ...lensRef.current, active: false };
    dragRef.current = null;
    canvasRef.current?.classList.remove('dragging');
  };
  const onKey = (e) => {
    const step = e.shiftKey ? STAGE_COARSE : STAGE_STEP;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') changeOffset(offsetCm + step);
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') changeOffset(offsetCm - step);
    else if (e.key === 'PageUp') changeOffset(offsetCm + STAGE_COARSE);
    else if (e.key === 'PageDown') changeOffset(offsetCm - STAGE_COARSE);
    else return;
    e.preventDefault();
  };

  const readScreen = useCallback(() => {
    if (!screen || diskRemoved) return;
    const alpha = Math.asin(clamp(offsetCm / DISK_R, -1, 1)) / RAD;
    setReading(screen.read(deviation(alpha, order)));
  }, [screen, diskRemoved, offsetCm, order]);

  const toggle = useCallback((key) => setOpen((o) => ({ ...o, [key]: !o[key] })), []);

  // A panel just placed is brought wholly into view under the pinned
  // apparatus, and the first one collapses the how-to strip to its "?" (the
  // pendulum's pattern: docs/conventions.md, Bench layout). Wait until the
  // panel has stopped moving for two frames; the strip's collapse is a render
  // of its own.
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
    <div className="pendulum-lab disk-bench" ref={labRef}>
      <div className="disk-frame bench-pinned" ref={note.panelRef}>
        <canvas
          ref={canvasRef}
          className="disk-canvas"
          data-offset={offsetCm.toFixed(3)}
          data-order={order}
          data-disk={diskRemoved ? 'out' : 'in'}
          tabIndex={0}
          aria-label="The glass disk in its graduated ring, seen from above, with the laser on a vertical translation stage to its left. Drag the laser up or down, or use the arrow keys, to set where the beam enters; press and hold anywhere on the bench to raise the magnifier and read the rim."
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKey}
        />
        <DiskLens lensRef={lensRef} sceneStateRef={sceneStateRef} />
        <div className="disk-controls">
          <b>GLASS DISK</b>
          <div className="disk-order" role="group" aria-label="Number of encounters with the rim">
            <span>N</span>
            {ORDERS.map((n) => (
              <button
                key={n}
                type="button"
                className={order === n ? 'active' : ''}
                aria-pressed={order === n}
                onClick={() => chooseOrder(n)}
              >
                {n}
              </button>
            ))}
          </div>
          <button type="button" className="disk-mount" aria-pressed={!diskRemoved} onClick={toggleDisk}>
            DISK: {diskRemoved ? 'REMOVED' : 'IN'}
          </button>
          <span className="instrument-head-end">
            <span className="instrument-res">{RIM_RESOLUTION}°</span>
            <InstrumentNoteButton note={note} name="glass disk" />
          </span>
        </div>
        <BenchHint id="disk" collapse={panelPlaced}>
          Drag the laser up or down to set where the beam enters the disk; ↑/↓ nudge it in 0.005 cm
          steps, and Shift makes a step 0.05 cm. Press and hold on the rim to zoom it and read a spot
          to half a degree. The remote screen catches the beam that leaves on the selected encounter.
        </BenchHint>
        <InstrumentNotePopover note={note} name="glass disk">
          {diskDevices.disk.note}
        </InstrumentNotePopover>
      </div>

      <InstrumentMenu items={MENU} open={open} onToggle={toggle} />

      <div className="instrument-panels">
        {open.screen && (
          <RemoteScreen
            reading={reading}
            resolution={SCREEN_RESOLUTION}
            onRead={readScreen}
            disabled={diskRemoved || !screen}
            note={diskDevices.screen.note}
          />
        )}
      </div>
    </div>
  );
}
