import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getJson, safeGet } from '../lib/http';
import Deliverables from './Deliverables';
import { Badge, DataState, EmptyState, LoadingBlock, PageHeader } from '../components/ui';
import { NoBrandState } from '../components/BrandGate';

export default function DeliverablesPage() {
  const { selectedBrand, selectedBrandId } = useApp();
  const { runId } = useParams();
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true;
    setLoading(true);
    setError(null);
    const load = runId
      ? getJson<any>(`/analysis/runs/${encodeURIComponent(runId)}`).catch((caught: any) => {
          setError(caught?.message || 'Snapshot could not be loaded.');
          return null;
        })
      : safeGet<any>(`/analysis/results/${selectedBrandId}`);
    load.then((data) => {
      if (!live) return;
      setResult(data && data.status !== 'no_results' ? data : null);
      setLoading(false);
    });
    return () => { live = false; };
  }, [selectedBrandId, runId]);

  return (
    <>
      <PageHeader
        eyebrow="Deliverables"
        title={<>Client-ready <span className="gradient-text">deliverables</span></>}
        subtitle="Executive summary, module deep dives and evidence-backed recommendations. Every claim traces to a live source or explicit gap."
        actions={<Link to="/reports" className="btn btn-primary"><FileText size={15} /> Report Builder</Link>}
      />
      {runId && <p className="field-hint">Snapshot: <code>{runId.slice(0, 20)}</code> <Badge tone="info">Historical</Badge></p>}
      {error && <DataState status="error" title="Snapshot could not be loaded" message={error} requires="GET /api/v1/analysis/runs/{runId}" />}
      {!selectedBrand && <NoBrandState icon={FileText} message="Select a brand to open its client-ready deliverables. Every claim traces to a live source or an explicit gap." preview={['Executive summary', 'Module deep dives', 'Recommendations']} />}
      {selectedBrand && loading && <LoadingBlock label="Loading deliverables…" />}
      {selectedBrand && !loading && !result && !error && <EmptyState title="No deliverables yet" message="Run a full analysis to generate deliverables." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}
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
