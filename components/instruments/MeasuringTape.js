'use client';

import { InstrumentNoteButton, InstrumentNotePopover, useInstrumentNote } from './InstrumentNote';

// The dispersion bench's measuring tape: one distance, read on READ. Like the
// remote screen it is blind to the experiment (docs/conventions.md): the bench
// hands it a number already through lib/prism/instruments.mjs's createTape
// (0.1 cm), and it never logs or averages. The student copies the reading into
// their own table.
export default function MeasuringTape({ reading, resolution, onRead, disabled = false, note: noteText }) {
  const note = useInstrumentNote('measuring-tape');
  return (
    <div className="instrument measuring-tape" ref={note.panelRef}>
      <div className="instrument-head">
        <b>MEASURING TAPE</b>
        <span className="instrument-head-end">
          <span className="instrument-res">{resolution}cm</span>
          <InstrumentNoteButton note={note} name="measuring tape" />
        </span>
      </div>
      <InstrumentNotePopover note={note} name="measuring tape">
        {noteText}
      </InstrumentNotePopover>
      <div className="instrument-read" aria-live="polite">
        {reading == null ? '—' : reading.toFixed(1)}
        <span className="unit">cm</span>
      </div>
      <div className="instrument-controls">
        <button type="button" onClick={onRead} disabled={disabled}>
          READ
        </button>
      </div>
    </div>
  );
}
