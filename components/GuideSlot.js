// A visible placeholder for a screenshot that will be supplied later: the
// guide's prose can ship with a clean, captioned place for the drawing while
// it is still being made. Kept separate from components/Fig.js, which is a
// real, numbered figure.
export default function GuideSlot({ caption }) {
  return (
    <figure className="guide-figure">
      <div className="guide-figure-slot">
        <span>SCREENSHOT SLOT</span>
        {caption && <small>{caption}</small>}
      </div>
    </figure>
  );
}
