'use client';

import { InstrumentNoteButton, InstrumentNotePopover, useInstrumentNote } from './InstrumentNote';

// The disk bench's remote screen: the reading, and READ, which takes the next
// one. Like every instrument here it is blind to the experiment
// (docs/conventions.md): the bench hands it `reading`, already through
// lib/disk/instruments.mjs's createScreen (deviation quantized to 0.5°, no
// zero, deliberately unwrapped past 360°), and takes a fresh one when READ is
// pressed. It never logs: the student copies a reading into their own table.
export default function RemoteScreen({ reading, resolution, onRead, disabled = false, note: noteText }) {
  const note = useInstrumentNote('disk-screen');
  return (
    <div className="instrument disk-screen" ref={note.panelRef}>
      <div className="instrument-head">
        <b>REMOTE SCREEN</b>
        <span className="instrument-head-end">
          <span className="instrument-res">{resolution}°</span>
          <InstrumentNoteButton note={note} name="remote screen" />
        </span>
      </div>
      <InstrumentNotePopover note={note} name="remote screen">
        {noteText}
      </InstrumentNotePopover>
      <div className="instrument-read" aria-live="polite">
        {reading == null ? '—' : reading.toFixed(1)}
        <span className="unit">°</span>
      </div>
      <div className="instrument-controls">
        <button type="button" onClick={onRead} disabled={disabled}>
          READ
        </button>
      </div>
    </div>
  );
}
