'use client';

import { useEffect, useRef } from 'react';
import { drawDiskScene } from '@/lib/disk/diskScene';

const LENS_RADIUS_PX = 120;
const LENS_SIZE_PX = LENS_RADIUS_PX * 2;
const LENS_OFFSET_PX = LENS_RADIUS_PX + 30; // raised above the pointer so a finger doesn't cover it
const VIEWPORT_MARGIN_PX = 10; // keep it fully on-screen, whichever edge it nears

// The glass disk's press-and-hold reading lens, the pendulum's pattern
// (PendulumLens.js): a floating `position:fixed` canvas, not a region clipped
// inside the bench canvas, so it can extend past the bench frame's edges. It
// draws through the exact same drawDiskScene() as the bench, only with a
// larger pxPerCm and `detail` set — DiskBench never draws the lens itself,
// only writes to lensRef/sceneStateRef. The centre crosshair is the pointer's
// exact point: the impact spot sits there while the rim ticks around it are
// read.
export default function DiskLens({ lensRef, sceneStateRef }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const cvs = canvasRef.current;
    if (!wrap || !cvs) return undefined;
    const ctx = cvs.getContext('2d');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cvs.width = Math.round(LENS_SIZE_PX * dpr);
    cvs.height = Math.round(LENS_SIZE_PX * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let raf = 0;

    function loop() {
      const lens = lensRef.current;
      if (!lens?.active) {
        wrap.style.display = 'none';
      } else {
        wrap.style.display = 'block';

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const left = Math.min(
          Math.max(lens.clientX - LENS_RADIUS_PX, VIEWPORT_MARGIN_PX),
          vw - LENS_SIZE_PX - VIEWPORT_MARGIN_PX
        );
        const top = Math.min(
          Math.max(lens.clientY - LENS_OFFSET_PX - LENS_RADIUS_PX, VIEWPORT_MARGIN_PX),
          vh - LENS_SIZE_PX - VIEWPORT_MARGIN_PX
        );
        wrap.style.transform = `translate(${left}px, ${top}px)`;

        const s = lens.pxPerCm;
        const view = {
          cx: LENS_RADIUS_PX - lens.worldX * s,
          cy: LENS_RADIUS_PX + lens.worldY * s,
          pxPerCm: s,
          width: LENS_SIZE_PX,
          height: LENS_SIZE_PX,
          detail: true,
        };
        drawDiskScene(ctx, view, sceneStateRef.current);

        // Background goes in underneath afterwards: drawDiskScene clears the
        // canvas first, so a fill painted before it is wiped, leaving every
        // gap transparent and the full-scale bench showing through the lens
        // (a second, wrong-scale copy of the ring and the spots).
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#04080C';
        ctx.fillRect(0, 0, LENS_SIZE_PX, LENS_SIZE_PX);
        ctx.globalCompositeOperation = 'source-over';

        drawCrosshair(ctx);
      }
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(raf);
  }, [lensRef, sceneStateRef]);

  return (
    <div
      ref={wrapRef}
      className="disk-lens"
      aria-hidden="true"
      style={{ width: LENS_SIZE_PX, height: LENS_SIZE_PX }}
    >
      <canvas ref={canvasRef} />
    </div>
  );
}

// Four short arms with a clear gap at the centre, so the spot under the
// pointer is marked without being covered.
function drawCrosshair(ctx) {
  const c = LENS_RADIUS_PX;
  const gap = 4;
  const arm = 11;
  ctx.save();
  ctx.strokeStyle = 'rgba(232,247,255,.62)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(c - gap - arm, c);
  ctx.lineTo(c - gap, c);
  ctx.moveTo(c + gap, c);
  ctx.lineTo(c + gap + arm, c);
  ctx.moveTo(c, c - gap - arm);
  ctx.lineTo(c, c - gap);
  ctx.moveTo(c, c + gap);
  ctx.lineTo(c, c + gap + arm);
  ctx.stroke();
  ctx.restore();
}
