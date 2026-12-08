import { useEffect, useState } from 'react';
import { Sparkles, Search, MessageSquareQuote, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { safeGet, formatNumber } from '../lib/http';
import { Card, CardHeader, DataState, EmptyState, FreshnessChip, KpiCard, LoadingBlock, PageHeader, DataTable, Badge, Tabs } from '../components/ui';
import { NoBrandState } from '../components/BrandGate';
import { Link } from 'react-router-dom';
import { ENGINES } from '../config/app';
import { useSettings } from '../context/SettingsContext';

export default function AiVisibility() {
  const { selectedBrand, selectedBrandId } = useApp();
  const { settings } = useSettings();
  const [result, setResult] = useState<any>(null);
  const [aio, setAio] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [engine, setEngine] = useState<string>(settings.defaultEngine);

  useEffect(() => { setEngine(settings.defaultEngine); }, [settings.defaultEngine]);

  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true;
    setLoading(true);
    setError(null);
    Promise.all([
      safeGet<any>(`/analysis/results/${selectedBrandId}`),
      safeGet<any>(`/aio-tracker/report/${selectedBrandId}`),
    ]).then(([r, a]) => {
      if (!live) return;
      setResult(r && r.status !== 'no_results' ? r : null);
      setAio(a);
      setError(!r && !a ? 'Analysis results and AIO tracker did not respond.' : null);
      setLoading(false);
    });
    return () => { live = false; };
  }, [selectedBrandId]);

  if (!selectedBrand) return <><PageHeader eyebrow="AI visibility" title="AI Visibility Command Center" subtitle="Select a brand to view AI citation and visibility signals." /><NoBrandState message="Pick a brand to inspect AI Overviews, citation readiness and share-of-model signals. No AI-visibility number is shown until a provider actually returns evidence." preview={['Share of model', 'Citation readiness', 'Prompt coverage']} /></>;

  const sec = result?.sections ?? {};
  const aiVis = sec.proxy_sov ?? sec.ai_visibility ?? {};
  const llm = sec.llm_perception ?? {};
  const prompts = sec.prompt_tracking ?? {};
  const sentiment = sec.sentiment ?? {};
  const proxyRate = aiVis?.metrics?.proxy_sov;
  const promptRate = prompts?.citation_rate;
  const unavailable = !result && !aio && !error;

  return (
    <>
      <PageHeader
        eyebrow="AI Visibility Command Center"
        title={<>How <span className="gradient-text">{selectedBrand.name}</span> appears in AI answers</>}
        subtitle="Track AI Overviews, LLM citations, zero-click presence, sentiment and source influence."
        actions={<FreshnessChip retrievedAt={result?.completed_at || aio?.retrieved_at} thresholdDays={settings.freshnessDays} />}
      />
      {loading && <LoadingBlock label="Loading AI visibility data…" />}
      {error && <DataState status="error" title="AI visibility endpoints did not respond" message={error} requires="Analysis + AIO tracker APIs" />}
      {!loading && unavailable && <EmptyState title="No AI visibility data yet" message="Run an analysis and configure AIO/LLM providers where available. VANTAGE will show honest unavailable states for missing keys." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}

      {(result || aio) && (
        <>
          <Tabs value={engine} onChange={setEngine} items={ENGINES.map((item) => ({ key: item.key, label: item.label }))} />
          {engine !== 'all' && (
            <DataState
              status="unavailable"
              title={`${ENGINES.find((item) => item.key === engine)?.label} evidence not stored separately`}
              message={ENGINES.find((item) => item.key === engine)?.note || 'AIO tracker stores per-engine results when configured.'}
              requires="Per-engine AIO snapshot"
            />
          )}
          <DataState
            status="info"
            title="Mentions are not citations"
            message="An answer can name a brand without citing its website. Mentions and citations are distinct signals and diverge by engine — read the two KPIs separately."
          />
          <div className="kpi-grid">
            <KpiCard label="AIO / proxy citation" value={aio?.citation_rate != null ? `${formatNumber(aio.citation_rate)}%` : proxyRate != null ? `${formatNumber(Number(proxyRate) * 100)}%` : '\u2014'} sub={aio?.citation_rate != null ? 'AI Overview citations' : proxyRate != null ? 'SERP proxy share of model' : 'No AIO/provider data'} icon={Sparkles} tone="violet" />
            <KpiCard label="LLM citation score" value={formatNumber(llm.score ?? llm.citation_rate ?? promptRate)} sub={llm.status === 'unavailable' ? 'Requires LLM key' : 'Model perception / citation'} icon={Sparkles} tone="indigo" />
            <KpiCard label="Prompt coverage" value={formatNumber(prompts.tested ?? aiVis?.metrics?.prompts_tested)} sub={prompts.cited != null ? `${formatNumber(prompts.cited)} cited` : 'Prompts tracked / tested'} icon={Search} tone="cyan" />
            <KpiCard label="Sentiment" value={formatNumber(sentiment.score ?? sentiment.sentiment_score)} sub={sentiment.status === 'unavailable' ? 'Requires sentiment source' : 'Narrative tone'} icon={MessageSquareQuote} tone="emerald" />
          </div>

          <div className="overview-grid">
            <Card>
              <CardHeader title="AI Overview / AIO tracker" subtitle="Live AIO report when available" icon={Sparkles} />
              {aio?.status === 'unavailable' || (!aio && aiVis.status === 'unavailable') ? (
                <DataState status="unavailable" message={aio?.reason || aiVis.reason || 'AIO tracker requires configured search/AI provider data.'} requires="SERP/AI provider configuration" />
              ) : (
                <>
                  <p className="v-muted" style={{ marginBottom: 12 }}>{aio?.summary || aiVis.executive_takeaway || aiVis.assessment || 'AI visibility signals collected from the latest run.'}</p>
                  {Array.isArray(aio?.queries) && aio.queries.length > 0 && (
                    <DataTable columns={['Query', 'Cited', 'Position', 'Source']} rows={aio.queries.slice(0, 12).map((q: any) => [
                      q.query || q.keyword || '—',
                      q.cited ? <Badge tone="good">Cited</Badge> : <Badge tone="warn">Not cited</Badge>,
                      formatNumber(q.position),
                      q.url ? <a href={q.url} target="_blank" rel="noreferrer">{q.domain || 'source'}</a> : '—',
                    ])} />
                  )}
                  {!aio && Array.isArray(aiVis?.metrics?.evidence) && aiVis.metrics.evidence.length > 0 && (
                    <DataTable columns={['Prompt', 'Source']} rows={aiVis.metrics.evidence.slice(0, 10).map((e: any) => [
                      e.prompt || '—',
                      e.url ? <a href={e.url} target="_blank" rel="noreferrer">{e.title || e.url}</a> : '—',
                    ])} />
                  )}
                  {!aio && aiVis?.metrics?.label && <p className="v-muted" style={{ marginTop: 10 }}>{String(aiVis.metrics.warning || aiVis.metrics.label)}</p>}
                </>
              )}
            </Card>

            <Card>
              <CardHeader title="LLM citation & perception" subtitle="How models describe and cite the entity" icon={TrendingUp} />
              {!llm.status || llm.status === 'unavailable' ? (
                <DataState status="unavailable" message={llm.reason || 'LLM citation data unavailable - no keyed provider result in this run.'} requires="LLM provider / citation tracker" />
              ) : (
                <>
                  <p className="v-muted" style={{ marginBottom: 12 }}>{llm.executive_takeaway || llm.recommendation || 'Inspect module details for prompts, citations and confidence.'}</p>
                  <div className="metric-tiles">
                    <div className="v-metric-tile"><span>Status</span><strong>{llm.status || 'ok'}</strong></div>
                    <div className="v-metric-tile"><span>Score</span><strong>{formatNumber(llm.score)}</strong></div>
                    <div className="v-metric-tile"><span>Confidence</span><strong>{formatNumber(llm.confidence)}</strong></div>
                  </div>
                  <Link to="/modules/llm_perception" className="btn btn-ghost" style={{ marginTop: 12 }}>Open LLM perception evidence</Link>
                </>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}

