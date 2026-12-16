import PrismExperiment from '@/components/PrismExperiment';
import { prismParts, prismSymbols } from '@/data/prismGuide';

export const metadata = { title: 'Dispersion in a prism — Praxis' };

export default function PrismPage() {
  return (
    <section className="bench-page">
      <div className="wrap">
        <div className="head">
          <h2>Dispersion in a prism</h2>
        </div>
      </div>
      {/* Outside .wrap on purpose: the 1160px cap suits prose, not a bench. */}
      <div className="bench-wrap">
        {/* Imported here, not in the client tree, so its maths is rendered
            on the server — see data/prismGuide.js. */}
        <PrismExperiment parts={prismParts} symbols={prismSymbols} />
      </div>
    </section>
  );
}
