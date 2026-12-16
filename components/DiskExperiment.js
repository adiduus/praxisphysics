'use client';

// The glass-disk experiment as a consumer of ExperimentWorkspace, the way
// MicrowaveExperiment is: the guide content (from the page, so its maths is
// rendered on the server — see data/diskGuide.js), the bench, and the generic
// QuickEntry for the student's own table. One apparatus serves both parts, so
// the bench is not remounted on a part switch and the order selector is the
// student's (data/diskGuide.js names the orders each part uses).
import ExperimentWorkspace from './ExperimentWorkspace';
import DiskBench from './DiskBench';
import QuickEntry from './QuickEntry';

// Module-level, so its identity is stable and a part switch doesn't remount
// the bench (see CircuitsExperiment.js).
function Bench() {
  return <DiskBench />;
}

export default function DiskExperiment({ parts, symbols }) {
  return (
    <ExperimentWorkspace
      experimentId="disk"
      parts={parts}
      symbols={symbols}
      Bench={Bench}
      DataTools={QuickEntry}
    />
  );
}
