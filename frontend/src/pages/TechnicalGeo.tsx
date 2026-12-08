import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gauge, Globe2, FileCode2, Bot } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { safeGet, formatNumber } from '../lib/http';
import { Card, CardHeader, DataState, EmptyState, KpiCard, LoadingBlock, PageHeader, Badge } from '../components/ui';
import { NoBrandState } from '../components/BrandGate';

export default function TechnicalGeo() {
  const { selectedBrand, selectedBrandId } = useApp();
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true; setLoading(true);
    safeGet<any>(`/analysis/results/${selectedBrandId}`).then((r) => { if (live) { setResult(r && r.status !== 'no_results' ? r : null); setLoading(false); } });
    return () => { live = false; };
  }, [selectedBrandId]);

  if (!selectedBrand) return <><PageHeader eyebrow="Technical & GEO" title="Technical & GEO" subtitle="Select a brand to inspect technical off-page readiness." /><NoBrandState icon={Gauge} message="Run an analysis to populate AEO, hreflang, GEO-crawl and AI-crawler readiness modules from real fetches." preview={['AEO readiness', 'Hreflang health', 'GEO crawl']} /></>;

  const sec = result?.sections ?? {};
  const aeo = sec.aeo ?? {};
  const hreflang = sec.hreflang ?? {};
  const geo = sec.geo_crawl ?? {};
  const bot = sec.bot_governance ?? {};

  return (
    <>
      <PageHeader eyebrow="Technical GEO" title={<>Technical readiness for <span className="gradient-text">{selectedBrand.name}</span></>} subtitle="GEO/AEO readiness, hreflang, regional citation coverage, crawler governance and AI accessibility." />
      {loading && <LoadingBlock label="Loading technical signals…" />}
      {!loading && !result && <EmptyState title="No technical data yet" message="Run a full analysis to populate technical and GEO modules." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}
      {result && (
        <>
          <div className="kpi-grid">
            <KpiCard label="GEO / AEO readiness" value={formatNumber(aeo.aeo_score ?? aeo.score)} sub={aeo.status === 'unavailable' ? 'Requires live crawl' : 'AI answer readiness'} icon={Gauge} tone="emerald" />
            <KpiCard label="Hreflang" value={formatNumber(hreflang.international_readiness_score ?? hreflang.score)} sub="International consistency" icon={Globe2} tone="cyan" />
            <KpiCard label="Geo citations" value={formatNumber(geo.geo_coverage_score ?? geo.score)} sub="Regional citation coverage" icon={FileCode2} tone="violet" />
            <KpiCard label="Bot governance" value={formatNumber(bot.governance_score_0_100 ?? bot.score)} sub="robots / AI policy" icon={Bot} tone="indigo" />
          </div>
          <Card>
            <CardHeader title="llms.txt verdict" subtitle="Measured, not assumed" icon={FileCode2} />
            {(() => {
              const llms = sec.agentic_commerce ?? sec.aeo ?? {};
              const scored = llms.status === 'ok' && (llms.llms_txt != null || llms.llms_txt_present != null || llms.llms_txt_score != null);
              return scored ? (
                <p className="v-muted">{llms.llms_txt_verdict || llms.executive_takeaway || 'llms.txt presence checked.'}</p>
              ) : (
                <DataState status="unavailable" title="llms.txt check unavailable" message="llms.txt scoring applies to ChatGPT, Perplexity and Claude only; Google does not use llms.txt." requires="AEO live crawl" />
              );
            })()}
            <p className="field-hint">llms.txt scoring applies to ChatGPT / Perplexity / Claude. Google does not use llms.txt.</p>
          </Card>
          <div className="overview-grid">
            {[
              { title: 'GEO / AEO', module: aeo, icon: Gauge, key: 'aeo' },
              { title: 'Hreflang', module: hreflang, icon: Globe2, key: 'hreflang' },
              { title: 'Geo citations', module: geo, icon: FileCode2, key: 'geo_crawl' },
              { title: 'Bot governance', module: bot, icon: Bot, key: 'bot_governance' },
            ].map(({ title, module, icon: Icon, key }) => (
              <Card key={title}>
                <CardHeader title={title} icon={Icon} actions={<Link to={`/modules/${key}`} className="btn btn-ghost">Inspect</Link>} />
                {module.status === 'unavailable' || module.status === 'error' || !module.executive_takeaway ? (
                  <DataState status="unavailable" message={module.reason || 'No verified technical data for this module.'} />
                ) : (
                  <>
                    <p className="v-muted">{module.executive_takeaway}</p>
                    {module.recommendation && <p>{module.recommendation}</p>}
                    <div className="quick-actions">
                      <Badge tone="info">Confidence {formatNumber(module.confidence)}</Badge>
                      <Badge tone={module.status === 'ok' ? 'good' : 'warn'}>{module.status || 'measured'}</Badge>
                      <Badge tone="neutral">{Array.isArray(module.sources) ? module.sources.length : 0} sources</Badge>
                    </div>
                  </>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
