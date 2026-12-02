import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { safeGet } from '../lib/http';
import Deliverables from './Deliverables';
import { EmptyState, LoadingBlock, PageHeader } from '../components/ui';

export default function DeliverablesPage() {
  const { selectedBrand, selectedBrandId } = useApp();
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true; setLoading(true);
    safeGet<any>(`/analysis/results/${selectedBrandId}`).then((r) => { if (live) { setResult(r && r.status !== 'no_results' ? r : null); setLoading(false); } });
    return () => { live = false; };
  }, [selectedBrandId]);

  return (
    <>
      <PageHeader
        eyebrow="Deliverables"
        title={<>Client-ready <span className="gradient-text">deliverables</span></>}
        subtitle="Executive summary, module deep dives and evidence-backed recommendations. Every claim traces to a live source or explicit gap."
        actions={<Link to="/reports" className="btn btn-primary"><FileText size={15} /> Report Builder</Link>}
      />
      {!selectedBrand && <EmptyState title="No brand selected" message="Select a brand to view its deliverables." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}
      {selectedBrand && loading && <LoadingBlock label="Loading deliverables…" />}
      {selectedBrand && !loading && !result && <EmptyState title="No deliverables yet" message="Run a full analysis to generate deliverables." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}
      {result && selectedBrand && (
        <Deliverables
          summary={result.summary || {}}
          sections={result.sections || {}}
          brandId={selectedBrand.id}
          brandName={selectedBrand.name}
          brandDomain={selectedBrand.domain}
        />
      )}
    </>
  );
}
