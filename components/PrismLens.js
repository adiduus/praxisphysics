'use client';

import { useEffect, useRef } from 'react';
import { drawPrismScene } from '@/lib/prism/prismScene';

const LENS_RADIUS_PX = 128;
const LENS_SIZE_PX = LENS_RADIUS_PX * 2;
const LENS_OFFSET_PX = LENS_RADIUS_PX + 30; // raised above the pointer so a finger doesn't cover it
const VIEWPORT_MARGIN_PX = 10; // keep it fully on-screen, whichever edge it nears
// A millimetre is 4 px: enough to see which division a slit image falls in,
// while the whole 5.6 cm screen face — its left-hand ticks and its numerals —
// stays inside the 6.4 cm window the lens covers.
const LENS_PX_PER_CM = 40;

// The dispersion bench's press-and-hold reading lens, the disk's pattern
// (DiskLens.js, itself the pendulum's): a floating `position:fixed` canvas
// that draws through the same drawPrismScene() as the bench, at a larger
// scale and with `detail` set, so the screen's millimetre rule and the active
// slit image are legible. PrismBench never draws the lens itself; it only
// writes lensRef/sceneStateRef.
export default function PrismLens({ lensRef, sceneStateRef }) {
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

        const s = LENS_PX_PER_CM;
        const view = {
          cx: LENS_RADIUS_PX - lens.worldX * s,
          cy: LENS_RADIUS_PX + lens.worldY * s,
          pxPerCm: s,
          width: LENS_SIZE_PX,
          height: LENS_SIZE_PX,
          detail: true,
        };
        drawPrismScene(ctx, view, sceneStateRef.current);

        // Underneath afterwards: drawPrismScene clears first, so a fill
        // painted before it is wiped and the full-scale bench shows through
        // every gap (a second, wrong-scale copy of the screen).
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
      className="prism-lens"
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
