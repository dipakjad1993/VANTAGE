import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Boxes, Search, Filter, ExternalLink, ShieldCheck } from 'lucide-react';
import { FEATURES } from '../data/features';
import { useApp } from '../context/AppContext';
import { safeGet, formatValue } from '../lib/http';
import { Badge, Card, CardHeader, DataState, EmptyState, EvidenceDrawer, LoadingBlock, PageHeader, ScoreRing } from '../components/ui';

export default function ModuleExplorer() {
  const { selectedBrand, selectedBrandId } = useApp();
  const { key: pathKey } = useParams();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || pathKey || '');
  const [status, setStatus] = useState('all');
  const [selected, setSelected] = useState<string | null>(pathKey || null);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => { if (pathKey) setSelected(pathKey); }, [pathKey]);

  useEffect(() => {
    setQ(params.get('q') || pathKey || '');
  }, [params, pathKey]);

  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true; setLoading(true);
    safeGet<any>(`/analysis/results/${selectedBrandId}`).then((r) => { if (live) { setResult(r && r.status !== 'no_results' ? r : null); setLoading(false); } });
    return () => { live = false; };
  }, [selectedBrandId]);

  const filtered = useMemo(() => FEATURES.filter((f) => {
    const hay = `${f.name} ${f.tagline} ${f.key} ${f.num}`.toLowerCase();
    return (!q || hay.includes(q.toLowerCase())) && (status === 'all' || (status === 'core' && f.num <= 35) || (status === 'extended' && f.num > 35));
  }), [q, status]);

  const moduleData = selected && result?.sections ? result.sections[selected] || result.sections[FEATURES.find((f) => f.key === selected || String(f.num) === selected)?.name || ''] : null;

  return (
    <>
      <PageHeader eyebrow="Module explorer" title="42-section intelligence engine" subtitle="Search every core and extended module. Open a module to inspect score, evidence, confidence and limitations." />
      <Card>
        <div className="module-toolbar">
          <label className="v-field grow">
            <span className="sr-only">Search modules</span>
            <Search size={15} />
            <input value={q} onChange={(e) => { setQ(e.target.value); setParams(e.target.value ? { q: e.target.value } : {}); }} placeholder="Search modules by name, key or outcome…" />
          </label>
          <label className="v-field">
            <Filter size={15} />
            <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by tier">
              <option value="all">All tiers</option>
              <option value="core">Core 35</option>
              <option value="extended">Extended 7</option>
            </select>
          </label>
        </div>
        <p className="v-muted">Showing {filtered.length} of {FEATURES.length} modules</p>
      </Card>

      {loading && <LoadingBlock label="Loading module results…" />}
      {!selectedBrand && <EmptyState title="No brand selected" message="Select a brand or run an analysis to see module data." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}

      <div className="module-grid">
        {filtered.map((f) => {
          const data = result?.sections?.[f.key] || result?.sections?.[f.name];
          const score = data && typeof data.score === 'number' ? data.score : null;
          return (
            <Card key={f.key} as="article" className={`module-card ${selected === f.key || selected === String(f.num) ? 'selected' : ''}`}>
              <button type="button" className="module-card-btn" onClick={() => setSelected(f.key)}>
                <div className="module-card-top">
                  <span className="module-number">{String(f.num).padStart(2, '0')}</span>
                  <Badge tone={f.num > 35 ? 'info' : 'neutral'}>{f.num > 35 ? 'Extended' : 'Core'}</Badge>
                  {score !== null && <Badge tone={score >= 70 ? 'good' : score >= 45 ? 'warn' : 'bad'}>{formatValue(score)}</Badge>}
                </div>
                <h3>{f.name}</h3>
                <p className="v-muted">{f.tagline}</p>
                <div className="module-card-foot"><span>{data?.status || (data ? 'measured' : 'not run')}</span><ExternalLink size={13} /></div>
              </button>
            </Card>
          );
        })}
      </div>

      {selected && (
        <Card className="module-detail" style={{ marginTop: 24 }}>
          <CardHeader
            title={FEATURES.find((f) => f.key === selected || String(f.num) === selected)?.name || selected}
            subtitle="Evidence and limitations"
            icon={Boxes}
            actions={moduleData ? <button type="button" className="btn btn-ghost" onClick={() => setDrawerOpen(true)}>View evidence</button> : undefined}
          />
          {moduleData ? (
            <div className="module-detail-grid">
              <div>
                {typeof moduleData.score === 'number' && <ScoreRing score={moduleData.score} size={112} />}
                <p>{moduleData.executive_takeaway || moduleData.assessment || moduleData.recommendation || 'No narrative summary available.'}</p>
                {moduleData.confidence != null && <Badge tone="info">Confidence {formatValue(moduleData.confidence)}</Badge>}
                {moduleData.status && <Badge tone={moduleData.status === 'ok' ? 'good' : 'warn'}>{moduleData.status}</Badge>}
              </div>
              <div>
                {moduleData.sources && Array.isArray(moduleData.sources) && moduleData.sources.length > 0 ? (
                  <ul className="v-source-list">
                    {moduleData.sources.slice(0, 12).map((s: any, i: number) => {
                      const url = typeof s === 'string' ? s : s?.url;
                      return url ? <li key={i}><a href={url} target="_blank" rel="noreferrer">{url}</a></li> : null;
                    })}
                  </ul>
                ) : <DataState status="unavailable" message="No live sources were linked to this module in the selected run." />}
                {moduleData.limitations && <p className="v-muted"><ShieldCheck size={13} /> {String(moduleData.limitations)}</p>}
              </div>
            </div>
          ) : (
            <DataState status="unavailable" title="Module not measured in latest run" message="Run a full analysis to populate this module. VANTAGE will not fill the gap with estimates." />
          )}
        </Card>
      )}

      <EvidenceDrawer
        open={drawerOpen && !!moduleData}
        onClose={() => setDrawerOpen(false)}
        title={FEATURES.find((f) => f.key === selected || String(f.num) === selected)?.name || selected || 'Module'}
        subtitle="Raw module evidence from the latest completed run"
        data={moduleData}
      />
    </>
  );
}
