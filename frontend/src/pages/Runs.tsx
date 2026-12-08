import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { History, ArrowRight, GitCompareArrows } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getJson, safeGet, formatValue } from '../lib/http';
import { Badge, Card, CardHeader, DataState, DataTable, EmptyState, LoadingBlock, PageHeader } from '../components/ui';
import { NoBrandState } from '../components/BrandGate';

interface RunRecord {
  job_id?: string;
  id?: string;
  created_at?: string;
  started_at?: string;
  timestamp?: string;
  brand_name?: string;
  brand?: string;
  status?: string;
  score?: number;
  overall_score?: number;
  [key: string]: unknown;
}

function runKey(run: RunRecord): string {
  return String(run.job_id || run.id || '');
}

export default function Runs() {
  const { selectedBrand, selectedBrandId } = useApp();
  const { runId } = useParams();
  const [runs, setRuns] = useState<RunRecord[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const [compareId, setCompareId] = useState('');
  const [compareDetail, setCompareDetail] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true;
    setLoading(true);
    setError(null);
    setDetail(null);
    setCompareId('');
    setCompareDetail(null);
    safeGet<RunRecord[]>(`/analysis/runs?brand_id=${selectedBrandId}`).then(async (list) => {
      if (!live) return;
      const arr = Array.isArray(list) ? list : [];
      setRuns(arr);
      if (runId) {
        try {
          setDetail(await getJson<any>(`/analysis/runs/${encodeURIComponent(runId)}`));
        } catch (caught: any) {
          setError(caught?.message || 'Snapshot could not be loaded.');
        }
      }
      setLoading(false);
    });
    return () => { live = false; };
  }, [selectedBrandId, runId]);

  useEffect(() => {
    if (!compareId) { setCompareDetail(null); return; }
    let live = true;
    setCompareError(null);
    getJson<any>(`/analysis/runs/${encodeURIComponent(compareId)}`)
      .then((value) => { if (live) setCompareDetail(value); })
      .catch((caught: any) => { if (live) setCompareError(caught?.message || 'Comparison snapshot could not be loaded.'); });
    return () => { live = false; };
  }, [compareId]);

  const deltas = useMemo(() => {
    if (!detail || !compareDetail) return [];
    const rows: Array<{ metric: string; before: unknown; after: unknown; delta: number | null }> = [];
    const beforeSummary = detail.summary || {};
    const afterSummary = compareDetail.summary || {};
    for (const key of ['overall_score', 'entity_authority', 'modules_ok', 'modules_unavailable', 'confidence_avg']) {
      if (typeof beforeSummary[key] === 'number' && typeof afterSummary[key] === 'number') {
        rows.push({ metric: key.replace(/_/g, ' '), before: beforeSummary[key], after: afterSummary[key], delta: Number(afterSummary[key]) - Number(beforeSummary[key]) });
      }
    }
    const beforeSections = detail.sections || {};
    const afterSections = compareDetail.sections || {};
    for (const [key, section] of Object.entries(afterSections as Record<string, any>)) {
      const before = beforeSections[key];
      if (typeof section?.score === 'number' && typeof before?.score === 'number') {
        rows.push({ metric: key.replace(/_/g, ' '), before: before.score, after: section.score, delta: section.score - before.score });
      }
    }
    return rows;
  }, [detail, compareDetail]);

  const otherRuns = runs.filter((run) => runKey(run) && runKey(run) !== runId);

  return (
    <>
      <PageHeader
        eyebrow="Provenance & history"
        title="Run History & Deltas"
        subtitle="Every analysis is a reproducible snapshot with config hash, provider chain, confidence and diff."
        actions={<Link to="/run" className="btn btn-primary">New run</Link>}
      />
      {!selectedBrand && <NoBrandState icon={History} message="Select a brand to view its immutable analysis history — each run stores its config hash, provider chain and diff." preview={['Snapshots', 'Score deltas', 'Provider chain']} />}
      {selectedBrand && loading && <LoadingBlock label="Loading runs…" />}
      {error && <DataState status="error" title="Snapshot could not be loaded" message={error} requires="GET /api/v1/analysis/runs/{runId}" />}

      {selectedBrand && !loading && runs.length === 0 && !error && (
        <EmptyState title="No runs recorded for this brand" message="Run the engine once to create your first snapshot. Subsequent runs unlock score deltas and regressions." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />
      )}

      {runs.length > 0 && (
        <Card>
          <CardHeader title={`${runs.length} snapshots`} subtitle="Click a run to inspect module scores and artifacts" icon={History} />
          <DataTable columns={['Run ID', 'Started', 'Brand', 'Status', 'Score', 'Action']} rows={runs.slice(0, 30).map((run) => [
            <code key={runKey(run)}>{runKey(run).slice(0, 14)}</code>,
            String(run.created_at || run.started_at || run.timestamp || '').replace('T', ' ').slice(0, 19) || '\u2014',
            run.brand_name || run.brand || '\u2014',
            <Badge key={`s-${runKey(run)}`} tone={run.status === 'completed' ? 'good' : run.status === 'failed' ? 'bad' : 'info'}>{run.status || 'unknown'}</Badge>,
            formatValue(run.score ?? run.overall_score),
            <Link key={`l-${runKey(run)}`} to={`/runs/${encodeURIComponent(runKey(run))}`}>Inspect <ArrowRight size={13} /></Link>,
          ])} />
        </Card>
      )}

      {runId && (
        <div className="overview-grid" style={{ marginTop: 20 }}>
          <Card>
            <CardHeader title={`Snapshot ${String(runId).slice(0, 14)}`} subtitle="Reproducible run artifacts" icon={GitCompareArrows} />
            {detail ? (
              <>
                <div className="metric-tiles">
                  <div className="v-metric-tile"><span>Status</span><strong>{detail.status || '\u2014'}</strong></div>
                  <div className="v-metric-tile"><span>Config hash</span><code>{String(detail.config_hash || '\u2014').slice(0, 16)}</code></div>
                  <div className="v-metric-tile"><span>Modules</span><strong>{Object.keys(detail.sections || {}).length}</strong></div>
                  <div className="v-metric-tile"><span>Score</span><strong>{formatValue(detail.summary?.overall_score)}</strong></div>
                </div>
                {detail.artifacts && <p className="v-muted">Artifacts: {Object.keys(detail.artifacts).join(', ')}</p>}
              </>
            ) : !error ? <LoadingBlock label="Loading snapshot…" /> : null}
          </Card>

          <Card>
            <CardHeader title="Compare two runs" subtitle="Measured deltas from the two stored snapshots" icon={GitCompareArrows} />
            <label className="v-field">
              <span>Second snapshot</span>
              <select className="v-input" value={compareId} onChange={(event) => setCompareId(event.target.value)}>
                <option value="">Select a run…</option>
                {otherRuns.map((run) => (
                  <option key={runKey(run)} value={runKey(run)}>
                    {runKey(run).slice(0, 12)} · {String(run.created_at || run.started_at || '').slice(0, 10) || 'date unavailable'}
                  </option>
                ))}
              </select>
            </label>
            {otherRuns.length === 0 && <p className="field-hint">A second snapshot is needed. Run the engine again to unlock comparisons.</p>}
            {compareError && <DataState status="error" title="Comparison failed" message={compareError} />}
            {compareDetail && (
              <>
                <p className="field-hint">Compared against {String(compareDetail.config_hash || '').slice(0, 12) || 'unknown config'}.</p>
                {deltas.length > 0 ? (
                  <DataTable
                    columns={['Metric', 'Selected', 'Compared', 'Delta']}
                    rows={deltas.map((row) => [
                      row.metric,
                      formatValue(row.before),
                      formatValue(row.after),
                      <Badge key={row.metric} tone={Number(row.delta) >= 0 ? 'good' : 'bad'}>{Number(row.delta) > 0 ? '+' : ''}{formatValue(row.delta)}</Badge>,
                    ])}
                  />
                ) : <p className="v-muted">No shared numeric metrics in these two snapshots.</p>}
              </>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
