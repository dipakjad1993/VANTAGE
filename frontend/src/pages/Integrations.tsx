import { useEffect, useState } from 'react';
import { Plug, RefreshCw, KeyRound, Activity } from 'lucide-react';
import { safeGet, formatValue } from '../lib/http';
import { useApp } from '../context/AppContext';
import { Badge, Card, CardHeader, DataState, LoadingBlock, PageHeader, DataTable } from '../components/ui';

export default function Integrations() {
  const { notify } = useApp();
  const [providers, setProviders] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    safeGet<any>('/provider-status').then((p) => { setProviders(p); setLoading(false); });
  };
  useEffect(() => { load(); }, []);

  const entries = Object.entries((providers?.providers ?? {}) as Record<string, any>);

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title={<>Integration &amp; <span className="gradient-text">provider health</span></>}
        subtitle="See which data providers are live, which keys are missing and how the fallback chain behaves before a run starts."
        actions={<button type="button" className="btn btn-ghost" onClick={() => { load(); notify('Provider status refreshed.', 'info'); }}><RefreshCw size={15} /> Refresh</button>}
      />
      {loading && <LoadingBlock label="Checking providers…" />}
      {!loading && !providers && <DataState status="unavailable" title="Provider status unavailable" message="The API did not return provider health. Check backend connectivity." />}

      {providers && (
        <>
          <div className="kpi-grid">
            <div className="v-kpi tone-emerald"><div className="v-kpi-top"><span className="v-kpi-label">Configured</span></div><div className="v-kpi-value">{providers.configured?.length ?? 0}</div></div>
            <div className="v-kpi tone-cyan"><div className="v-kpi-top"><span className="v-kpi-label">Providers tracked</span></div><div className="v-kpi-value">{entries.length}</div></div>
            <div className="v-kpi tone-violet"><div className="v-kpi-top"><span className="v-kpi-label">Search chain</span></div><div className="v-kpi-value small">{providers.search_chain || 'free-tier'}</div></div>
          </div>

          <Card>
            <CardHeader title="Provider status" subtitle="Configuration and connectivity" icon={Plug} />
            {entries.length === 0 ? <p className="v-muted">No provider records returned.</p> : (
              <DataTable
                columns={['Provider', 'Configured', 'Status', 'Detail']}
                rows={entries.map(([name, p]: any) => [
                  <strong key={name}>{name}</strong>,
                  p?.configured ? <Badge key={`c-${name}`} tone="good">Yes</Badge> : <Badge key={`c-${name}`} tone="warn">No</Badge>,
                  <Badge key={`s-${name}`} tone={p?.status === 'ok' || p?.status === 'healthy' ? 'good' : p?.status === 'error' ? 'bad' : 'info'}>{p?.status || 'unknown'}</Badge>,
                  formatValue(p?.detail || p?.reason || p?.latency_ms ? `${p?.detail || ''}${p?.latency_ms ? ` ${p.latency_ms}ms` : ''}` : '—'),
                ])}
              />
            )}
          </Card>

          <div className="overview-grid">
            <Card>
              <CardHeader title="Key posture" subtitle="Never commit secrets" icon={KeyRound} />
              <ul className="plain-list">
                <li>Provider keys are read from backend environment only. Never paste live keys into the browser.</li>
                <li>Missing keys degrade gracefully to the free fallback chain, or return an explicit unavailable state.</li>
                <li>Rotate keys in your hosting provider, then refresh this page and run a smoke analysis.</li>
              </ul>
            </Card>
            <Card>
              <CardHeader title="Fallback chain" subtitle="How search evidence is resolved" icon={Activity} />
              <p className="v-muted">{providers.search_chain || 'SerpAPI -> 7d-cache -> Brave -> Bing Web -> Bing RSS -> ddgs'}</p>
              <p className="v-muted">A run never invents a source. If the entire chain fails, the module is marked unavailable.</p>
            </Card>
          </div>
        </>
      )}
    </>
  );
}
