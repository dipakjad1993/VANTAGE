import { useCallback, useEffect, useState } from 'react';
import { Plug, RefreshCw, KeyRound, Activity } from 'lucide-react';
import { safeGet, formatValue } from '../lib/http';
import { useApp } from '../context/AppContext';
import { Badge, Card, CardHeader, DataState, FreshnessChip, LoadingBlock, PageHeader, DataTable } from '../components/ui';

export default function Integrations() {
  const { notify, meta, metaStatus } = useApp();
  const [providers, setProviders] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    safeGet<any>('/provider-status').then((result) => {
      setProviders(result);
      setError(result ? null : 'Provider status endpoint did not respond.');
      setLoading(false);
    });
  }, []);

  useEffect(() => { load(); }, [load]);

  const entries = Object.entries((providers?.providers ?? {}) as Record<string, any>);

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title={<>Integration &amp; <span className="gradient-text">provider health</span></>}
        subtitle="See which data providers are live, which keys are missing and how the fallback chain behaves before a run starts."
        actions={
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              load();
              notify(error ? 'Provider status refresh failed.' : 'Refreshing provider status…', error ? 'error' : 'info');
            }}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />
      {loading && <LoadingBlock label="Checking providers…" />}
      {error && <DataState status="error" title="Provider status unavailable" message={error} requires="GET /api/v1/provider-status" />}
      {!loading && !error && !providers && <DataState status="unavailable" title="No provider records returned" requires="Backend provider registry" />}

      {providers && (
        <>
          <div className="kpi-grid">
            <div className="v-kpi tone-emerald"><div className="v-kpi-top"><span className="v-kpi-label">Configured</span></div><div className="v-kpi-value">{providers.configured?.length ?? 0}</div></div>
            <div className="v-kpi tone-cyan"><div className="v-kpi-top"><span className="v-kpi-label">Providers tracked</span></div><div className="v-kpi-value">{entries.length}</div></div>
            <div className="v-kpi tone-violet"><div className="v-kpi-top"><span className="v-kpi-label">Last checked</span></div><div className="v-kpi-value small"><FreshnessChip retrievedAt={providers.retrieved_at} /></div></div>
          </div>

          <Card>
            <CardHeader title="Provider status" subtitle="Configuration and connectivity" icon={Plug} />
            {entries.length === 0 ? <p className="v-muted">No provider records returned.</p> : (
              <DataTable
                columns={['Provider', 'Configured', 'Status', 'Detail']}
                rows={entries.map(([name, provider]: any) => [
                  <strong key={name}>{name}</strong>,
                  <Badge key={`c-${name}`} tone={provider?.configured ? 'good' : 'warn'}>{provider?.configured ? 'Yes' : 'No'}</Badge>,
                  <Badge key={`s-${name}`} tone={provider?.status === 'ok' || provider?.status === 'healthy' ? 'good' : provider?.status === 'error' ? 'bad' : 'info'}>{provider?.status || 'unknown'}</Badge>,
                  formatValue(provider?.detail || provider?.reason || (provider?.latency_ms ? `${provider.latency_ms}ms` : null)),
                ])}
              />
            )}
          </Card>

          <div className="overview-grid">
            <Card>
              <CardHeader title="Key posture" subtitle="Server-side secrets only" icon={KeyRound} />
              <ul className="plain-list">
                <li>Provider keys are read from backend environment or the encrypted vault. Never paste live keys into the browser.</li>
                <li>Missing keys degrade to the free fallback chain or return an explicit unavailable state.</li>
                <li>Rotate keys in your hosting provider, then refresh this page and run a smoke analysis.</li>
              </ul>
            </Card>
            <Card>
              <CardHeader title="Fallback chain" subtitle="How search evidence is resolved" icon={Activity} />
              {meta.search_chain && metaStatus === 'live'
                ? <p className="v-muted">{meta.search_chain}</p>
                : <DataState status="unavailable" title="Chain not available" message="The /meta endpoint did not return a chain. No fallback chain is presented as live." requires="GET /api/v1/meta" />}
              <p className="v-muted">A run never invents a source. If the entire chain fails, the module is marked unavailable.</p>
            </Card>
          </div>
        </>
      )}
    </>
  );
}
