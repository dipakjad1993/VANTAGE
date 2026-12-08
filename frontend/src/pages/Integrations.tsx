import { useCallback, useEffect, useState } from 'react';
import { Plug, RefreshCw, KeyRound, Activity, Wifi } from 'lucide-react';
import { safeGet } from '../lib/http';
import { useApp } from '../context/AppContext';
import { Badge, Card, CardHeader, DataState, FreshnessChip, LoadingBlock, PageHeader, DataTable } from '../components/ui';

export default function Integrations() {
  const { notify, meta, metaStatus } = useApp();
  const [providers, setProviders] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [probing, setProbing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback((live: boolean) => {
    if (live) setProbing(true); else setLoading(true);
    setError(null);
    safeGet<any>(`/enterprise/provider-probes?live=${live ? 1 : 0}`).then((result) => {
      setProviders(result);
      setError(result ? null : 'Provider probe endpoint did not respond.');
      setLoading(false);
      setProbing(false);
    });
  }, []);

  useEffect(() => { load(false); }, [load]);

  const entries = Object.entries((providers?.providers ?? {}) as Record<string, any>);
  const configuredCount = entries.filter(([, provider]) => provider?.configured).length;

  const toneFor = (probe?: string) =>
    probe === 'reachable' ? 'good' : probe === 'error' || probe === 'unreachable' ? 'bad' : probe === 'skipped' ? 'warn' : 'info';

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title={<>Integration &amp; <span className="gradient-text">provider health</span></>}
        subtitle="Which providers are configured, and — with a live probe — whether they are actually reachable right now."
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost" onClick={() => load(false)} disabled={loading}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                load(true);
                notify('Running live reachability probes (no credentials sent)…', 'info');
              }}
              disabled={probing}
            >
              <Wifi size={15} /> {probing ? 'Probing…' : 'Run live probe'}
            </button>
          </div>
        }
      />
      {loading && <LoadingBlock label="Checking providers…" />}
      {error && <DataState status="error" title="Provider status unavailable" message={error} requires="GET /api/v1/enterprise/provider-probes" />}
      {!loading && !error && !providers && <DataState status="unavailable" title="No provider records returned" requires="Backend provider registry" />}

      {providers && (
        <>
          <div className="kpi-grid">
            <div className="v-kpi tone-emerald"><div className="v-kpi-top"><span className="v-kpi-label">Configured</span></div><div className="v-kpi-value">{configuredCount}</div></div>
            <div className="v-kpi tone-cyan"><div className="v-kpi-top"><span className="v-kpi-label">Providers tracked</span></div><div className="v-kpi-value">{entries.length}</div></div>
            <div className="v-kpi tone-violet"><div className="v-kpi-top"><span className="v-kpi-label">Mode</span></div><div className="v-kpi-value small">{providers.live ? 'Live probe' : 'Config only'}</div></div>
            <div className="v-kpi tone-amber"><div className="v-kpi-top"><span className="v-kpi-label">Checked</span></div><div className="v-kpi-value small"><FreshnessChip retrievedAt={providers.retrieved_at} /></div></div>
          </div>

          <Card>
            <CardHeader title="Provider status" subtitle={providers.live ? 'Reachability + latency (credentials never sent)' : 'Configuration only — run a live probe to test reachability'} icon={Plug} />
            {entries.length === 0 ? <p className="v-muted">No provider records returned.</p> : (
              <DataTable
                columns={['Provider', 'Configured', 'Requires', 'Probe', 'Latency']}
                rows={entries.map(([name, provider]) => [
                  <strong key={name}>{name}</strong>,
                  <Badge key={`c-${name}`} tone={provider?.configured ? 'good' : 'warn'}>{provider?.configured ? 'Yes' : 'No'}</Badge>,
                  <span key={`r-${name}`} className="v-muted">{provider?.requires || '—'}</span>,
                  <Badge key={`p-${name}`} tone={toneFor(provider?.probe)}>{provider?.probe || 'unknown'}</Badge>,
                  provider?.latency_ms != null ? `${provider.latency_ms}ms` : (provider?.http_status ? `HTTP ${provider.http_status}` : '—'),
                ])}
              />
            )}
            {providers.live && <p className="field-hint">A probe only checks reachability; it never sends provider credentials or consumes quota.</p>}
          </Card>

          <div className="overview-grid">
            <Card>
              <CardHeader title="Key posture" subtitle="Server-side secrets only" icon={KeyRound} />
              <ul className="plain-list">
                <li>Provider keys are read from backend environment or the encrypted vault. Never paste live keys into the browser.</li>
                <li>Missing keys degrade to the free fallback chain or return an explicit unavailable state.</li>
                <li>Rotate keys in your hosting provider, then run a live probe and a smoke analysis.</li>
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
