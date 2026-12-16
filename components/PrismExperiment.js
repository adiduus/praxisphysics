'use client';

// The dispersion experiment as a consumer of ExperimentWorkspace, the way
// DiskExperiment is: the guide content (from the page, so its maths is
// rendered on the server — see data/prismGuide.js), the bench, and the generic
// QuickEntry for the student's own table. One apparatus and one method, so the
// workspace runs in its single-part mode.
import ExperimentWorkspace from './ExperimentWorkspace';
import PrismBench from './PrismBench';
import QuickEntry from './QuickEntry';

// Module-level, so its identity is stable and a re-render doesn't remount the
// bench (see CircuitsExperiment.js).
function Bench() {
  return <PrismBench />;
}

export default function PrismExperiment({ parts, symbols }) {
  return (
    <ExperimentWorkspace
      experimentId="prism"
      parts={parts}
      symbols={symbols}
      Bench={Bench}
      DataTools={QuickEntry}
    />
  );
}
