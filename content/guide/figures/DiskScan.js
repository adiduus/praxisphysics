// Fig. 5.5 — the glass disk Part B worked example
// (content/guide/worked-examples.js, 'minimum-window'): the deviation δ
// against the rim reading r for N = 4 and N = 5. The upper panel in each
// column is the coarse 5° scan from 5° to 85°; the lower panel is the fine
// 1° scan over the 20° span where the coarse scan flattens, with the screen's
// half-degree reading as an error bar. The dashed line is the parabola's
// vertex, which is where the bench is set (to the nearest half degree).
//
// Every reading is from scripts/disk-verify.mjs, check 12, at seed 24002 and
// a rim zero of +0.65°: the coarse table and the "fine readings" line. Don't
// hand-edit the arrays: rerun the check before changing a number. The
// component maps them to the axes, so the plot cannot drift from the table.
// Colours and type follow MicrowavePartA.js (plain value first, var()
// second, because var() doesn't resolve in SVG presentation attributes).
// Classes are prefixed dsk- because an inline SVG's <style> applies to the
// whole page, and the @media rule raises the type on narrow screens.
const PANELS = [
  {
    name: 'N = 4',
    coarse: [
      [5, 532.5], [10, 524.0], [15, 516.5], [20, 507.5], [25, 500.0],
      [30, 493.5], [35, 486.0], [40, 480.5], [45, 475.5], [50, 471.5],
      [55, 468.0], [60, 466.0], [65, 466.0], [70, 467.0], [75, 470.0],
      [80, 474.5], [85, 481.0],
    ],
    fine: [
      [53, 469.0], [54, 468.5], [55, 468.0], [56, 467.5], [57, 467.0],
      [58, 467.0], [59, 466.5], [60, 466.0], [61, 466.0], [62, 466.0],
      [63, 466.0], [64, 466.0], [65, 466.0], [66, 466.0], [67, 466.0],
      [68, 466.5], [69, 466.5], [70, 467.0], [71, 467.5], [72, 468.0],
      [73, 468.5],
    ],
    full: [460, 535],
    zoom: [465.5, 469.5],
    xZoom: [53, 73],
    yFullTicks: [460, 480, 500, 520],
    yZoomTicks: [466, 467, 468, 469],
    xFullTicks: [5, 25, 45, 65, 85],
    xZoomTicks: [55, 60, 65, 70],
    vertex: 63.55,
    minimum: 466.0,
  },
  {
    name: 'N = 5',
    coarse: [
      [5, 708.0], [10, 692.5], [15, 679.0], [20, 663.5], [25, 650.5],
      [30, 638.5], [35, 626.0], [40, 614.0], [45, 604.0], [50, 595.5],
      [55, 588.0], [60, 582.0], [65, 578.0], [70, 576.5], [75, 577.0],
      [80, 580.0], [85, 585.0],
    ],
    fine: [
      [60, 582.0], [61, 581.0], [62, 580.0], [63, 579.5], [64, 579.0],
      [65, 578.0], [66, 577.5], [67, 577.5], [68, 577.0], [69, 576.5],
      [70, 576.5], [71, 576.5], [72, 576.5], [73, 576.5], [74, 576.5],
      [75, 577.0], [76, 577.5], [77, 577.5], [78, 578.5], [79, 579.0],
      [80, 580.0],
    ],
    full: [570, 710],
    zoom: [576, 582.5],
    xZoom: [60, 80],
    yFullTicks: [580, 620, 660, 700],
    yZoomTicks: [577, 578, 579, 580, 581, 582],
    xFullTicks: [5, 25, 45, 65, 85],
    xZoomTicks: [60, 65, 70, 75, 80],
    vertex: 71.27,
    minimum: 576.5,
  },
];

const COL = [70, 340];
const PW = 225;
const TOP = { y: 54, h: 136 };
const BOT = { y: 262, h: 128 };
const BAR = 0.25; // the screen's half division, in degrees

const sx = (v, lo, hi, x0) => x0 + ((v - lo) / (hi - lo)) * PW;
const sy = (v, lo, hi, y0, h) => y0 + ((hi - v) / (hi - lo)) * h;

function axis({ x0, y0, h, xTicks, yTicks, xLo, xHi, yLo, yHi, key }) {
  return (
    <g key={key}>
      <rect className="dsk-frame" x={x0} y={y0} width={PW} height={h} />
      {xTicks.map((v) => (
        <g key={`x${v}`}>
          <line
            className="dsk-grid"
            x1={sx(v, xLo, xHi, x0)}
            y1={y0}
            x2={sx(v, xLo, xHi, x0)}
            y2={y0 + h}
          />
          <text className="dsk-tick" x={sx(v, xLo, xHi, x0)} y={y0 + h + 16} textAnchor="middle">
            {v}
          </text>
        </g>
      ))}
      {yTicks.map((v) => (
        <g key={`y${v}`}>
          <line
            className="dsk-grid"
            x1={x0}
            y1={sy(v, yLo, yHi, y0, h)}
            x2={x0 + PW}
            y2={sy(v, yLo, yHi, y0, h)}
          />
          <text
            className="dsk-tick"
            x={x0 - 7}
            y={sy(v, yLo, yHi, y0, h) + 3.5}
            textAnchor="end"
          >
            {v}
          </text>
        </g>
      ))}
    </g>
  );
}

export default function DiskScan() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="dsk"
      viewBox="0 0 580 450"
      role="img"
      aria-labelledby="dsk-t dsk-d"
      style={{ color: 'var(--chalk)' }}
    >
      <title id="dsk-t">Deviation against rim reading near the minimum, for four and five encounters</title>
      <desc id="dsk-d">
        Two columns, N = 4 and N = 5. In each, the upper panel is the coarse five-degree scan: the
        deviation falls to a flat bottom and rises again. The lower panel zooms in on the
        one-degree scan near that bottom, with half-degree error bars, and a dashed line marks the
        parabola's vertex.
      </desc>

      <style>{`
        .dsk-grid  { stroke: currentColor; stroke-opacity: .13; stroke-width: 1; }
        .dsk-frame { fill: none; stroke: currentColor; stroke-opacity: .34; stroke-width: 1.1; }
        .dsk-tick  { font-family: var(--font-mono, "IBM Plex Mono"), ui-monospace, monospace;
                     font-size: 10.5px; fill: currentColor; fill-opacity: .72; }
        .dsk-axis  { font-family: var(--font-mono, "IBM Plex Mono"), ui-monospace, monospace;
                     font-size: 11.5px; fill: currentColor; fill-opacity: .85; }
        .dsk-title { font-family: var(--font-mono, "IBM Plex Mono"), ui-monospace, monospace;
                     font-size: 11.5px; fill: currentColor; fill-opacity: .8; }
        .dsk-key   { font-family: var(--font-mono, "IBM Plex Mono"), ui-monospace, monospace;
                     font-size: 10.5px; fill: currentColor; fill-opacity: .72; }
        .dsk-coarse { fill: none; stroke: #4EC5FF; stroke: var(--trace, #4EC5FF);
                      stroke-width: 1.5; }
        .dsk-dot   { fill: currentColor; fill-opacity: .8; }
        .dsk-fine  { fill: none; stroke: #4EC5FF; stroke: var(--trace, #4EC5FF);
                     stroke-width: 2; }
        .dsk-fdot  { fill: #4EC5FF; fill: var(--trace, #4EC5FF); }
        .dsk-bar   { stroke: currentColor; stroke-opacity: .5; stroke-width: 1; }
        .dsk-vertex{ stroke: #4EC5FF; stroke: var(--trace, #4EC5FF);
                     stroke-opacity: .5; stroke-width: 1.2; stroke-dasharray: 5 4; }
        @media (max-width: 600px) {
          .dsk-tick  { font-size: 15px; }
          .dsk-axis  { font-size: 16px; }
          .dsk-title { font-size: 16px; }
          .dsk-key   { font-size: 15px; }
        }
      `}</style>

      {PANELS.map((p, i) => {
        const x0 = COL[i];
        const xv = sx(p.vertex, 5, 85, x0);
        const coarse = p.coarse
          .map(([r, d]) => `${sx(r, 5, 85, x0)},${sy(d, p.full[0], p.full[1], TOP.y, TOP.h)}`)
          .join(' ');
        const fine = p.fine
          .map(([r, d]) => `${sx(r, p.xZoom[0], p.xZoom[1], x0)},${sy(d, p.zoom[0], p.zoom[1], BOT.y, BOT.h)}`)
          .join(' ');
        return (
          <g key={p.name}>
            <text className="dsk-title" x={x0} y="38">{p.name}: coarse scan</text>
            {axis({
              key: 'top',
              x0,
              y0: TOP.y,
              h: TOP.h,
              xTicks: p.xFullTicks,
              yTicks: p.yFullTicks,
              xLo: 5,
              xHi: 85,
              yLo: p.full[0],
              yHi: p.full[1],
            })}
            <line className="dsk-vertex" x1={xv} y1={TOP.y} x2={xv} y2={TOP.y + TOP.h} />
            <polyline className="dsk-coarse" points={coarse} />
            {p.coarse.map(([r, d]) => (
              <circle
                key={`c${r}`}
                className="dsk-dot"
                cx={sx(r, 5, 85, x0)}
                cy={sy(d, p.full[0], p.full[1], TOP.y, TOP.h)}
                r="2.4"
              />
            ))}
            <circle
              className="dsk-fdot"
              cx={xv}
              cy={sy(p.minimum, p.full[0], p.full[1], TOP.y, TOP.h)}
              r="3.2"
            />

            <text className="dsk-title" x={x0} y="246">{p.name}: near the minimum</text>
            {axis({
              key: 'bot',
              x0,
              y0: BOT.y,
              h: BOT.h,
              xTicks: p.xZoomTicks,
              yTicks: p.yZoomTicks,
              xLo: p.xZoom[0],
              xHi: p.xZoom[1],
              yLo: p.zoom[0],
              yHi: p.zoom[1],
            })}
            <line className="dsk-vertex" x1={sx(p.vertex, p.xZoom[0], p.xZoom[1], x0)} y1={BOT.y}
              x2={sx(p.vertex, p.xZoom[0], p.xZoom[1], x0)} y2={BOT.y + BOT.h} />
            <polyline className="dsk-fine" points={fine} />
            {p.fine.map(([r, d]) => {
              const x = sx(r, p.xZoom[0], p.xZoom[1], x0);
              const hi = sy(d + BAR, p.zoom[0], p.zoom[1], BOT.y, BOT.h);
              const lo = sy(d - BAR, p.zoom[0], p.zoom[1], BOT.y, BOT.h);
              return (
                <g key={`f${r}`}>
                  <line className="dsk-bar" x1={x} y1={hi} x2={x} y2={lo} />
                  <line className="dsk-bar" x1={x - 2.5} y1={hi} x2={x + 2.5} y2={hi} />
                  <line className="dsk-bar" x1={x - 2.5} y1={lo} x2={x + 2.5} y2={lo} />
                  <circle className="dsk-fdot" cx={x} cy={sy(d, p.zoom[0], p.zoom[1], BOT.y, BOT.h)} r="2.1" />
                </g>
              );
            })}
            <text className="dsk-key" x={sx(p.vertex, p.xZoom[0], p.xZoom[1], x0) + 4} y={BOT.y + 12}>
              vertex {p.vertex.toFixed(2)}°
            </text>
            <text className="dsk-axis" x={x0 + PW / 2} y="424" textAnchor="middle">
              rim reading r (°)
            </text>
            <text className="dsk-axis" transform={`rotate(-90 ${i ? 302 : 24} 222)`} x={i ? 302 : 24} y="222" textAnchor="middle">
              δ (°)
            </text>
          </g>
        );
      })}
    </svg>
  );
}
