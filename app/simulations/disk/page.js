import DiskExperiment from '@/components/DiskExperiment';
import { diskParts, diskSymbols } from '@/data/diskGuide';

export const metadata = { title: 'Refraction in a glass disk — Praxis' };

export default function DiskPage() {
  return (
    <section className="bench-page">
      <div className="wrap">
        <div className="head">
          <h2>Refraction in a glass disk</h2>
        </div>
      </div>
      {/* Outside .wrap on purpose: the 1160px cap suits prose, not a bench. */}
      <div className="bench-wrap">
        {/* Imported here, not in the client tree, so its maths is rendered
            on the server — see data/diskGuide.js. */}
        <DiskExperiment parts={diskParts} symbols={diskSymbols} />
      </div>
    </section>
  );
}
