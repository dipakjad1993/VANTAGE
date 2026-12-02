import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { History, ArrowRight, GitCompareArrows } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getJson, safeGet, formatValue } from '../lib/http';
import { Card, CardHeader, EmptyState, LoadingBlock, PageHeader, Badge, DataTable } from '../components/ui';

export default function Runs() {
  const { selectedBrand, selectedBrandId } = useApp();
  const { runId } = useParams();
  const [runs, setRuns] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toRun, setToRun] = useState('');

  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true; setLoading(true); setError(null);
    safeGet<any[]>(`/analysis/runs?brand_id=${selectedBrandId}`).then(async (list) => {
      if (!live) return;
      setRuns(Array.isArray(list) ? list : []);
      if (runId) {
        try { setDetail(await getJson<any>(`/analysis/runs/${encodeURIComponent(runId)}`)); }
        catch (e: any) { setError(e.message); }
      }
      setLoading(false);
    });
    return () => { live = false; };
  }, [selectedBrandId, selectedBrand?.name, runId]);

  return (
    <>
      <PageHeader eyebrow="Provenance & history" title="Run History & Deltas" subtitle="Every analysis is a reproducible snapshot with config hash, provider chain, confidence and diff." actions={<Link to="/run" className="btn btn-primary">New run</Link>} />
      {!selectedBrand && <EmptyState title="No brand selected" message="Select a brand to view its analysis history." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}
      {selectedBrand && loading && <LoadingBlock label="Loading runs…" />}
      {error && <p className="v-muted" style={{ color: 'var(--danger)' }}>{error}</p>}

      {selectedBrand && !loading && runs.length === 0 && (
        <EmptyState title="No runs recorded for this brand" message="Run the engine once to create your first snapshot. Subsequent runs unlock score deltas and regressions." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />
      )}

      {runs.length > 0 && (
        <Card>
          <CardHeader title={`${runs.length} snapshots`} subtitle="Click a run to inspect module scores and artifacts" icon={History} />
          <DataTable columns={['Run ID', 'Started', 'Brand', 'Status', 'Score', 'Action']} rows={runs.slice(0, 30).map((r) => [
            <code key={r.job_id || r.id}>{String(r.job_id || r.id || '—').slice(0, 14)}</code>,
            String(r.created_at || r.started_at || r.timestamp || '').replace('T', ' ').slice(0, 19) || '—',
            r.brand_name || r.brand || '—',
            <Badge key={r.status} tone={r.status === 'completed' ? 'good' : r.status === 'failed' ? 'bad' : 'info'}>{r.status || 'unknown'}</Badge>,
            formatValue(r.score ?? r.overall_score),
            <Link key={`l-${r.job_id}`} to={`/runs/${encodeURIComponent(String(r.job_id || r.id))}`}>Inspect <ArrowRight size={13} /></Link>,
          ])} />
        </Card>
      )}

      {runId && (
        <div className="overview-grid" style={{ marginTop: 20 }}>
          <Card>
            <CardHeader title={`Snapshot ${String(runId).slice(0, 14)}`} subtitle="Inspect and compare" icon={GitCompareArrows} />
            {detail ? (
              <>
                <div className="metric-tiles">
                  <div className="v-metric-tile"><span>Status</span><strong>{detail.status || '—'}</strong></div>
                  <div className="v-metric-tile"><span>Config hash</span><code>{String(detail.config_hash || '—').slice(0, 16)}</code></div>
                  <div className="v-metric-tile"><span>Modules</span><strong>{Object.keys(detail.sections || {}).length}</strong></div>
                </div>
                {detail.artifacts && <p className="v-muted">Artifacts: {Object.keys(detail.artifacts).join(', ')}</p>}
              </>
            ) : <LoadingBlock label="Loading snapshot…" />}
          </Card>
          <Card>
            <CardHeader title="Compare two runs" subtitle="Paste a second run ID" icon={GitCompareArrows} />
            <input className="v-input" value={toRun} onChange={(e) => setToRun(e.target.value)} placeholder="Second run ID" />
            <p className="v-muted" style={{ marginTop: 10 }}>Use the multi-brand diff endpoint at <code>/api/v1/multi-brand/diff</code> to compare score and evidence changes.</p>
          </Card>
        </div>
      )}
    </>
  );
}
