import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gauge, Globe2, FileCode2, Bot } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { safeGet, formatNumber } from '../lib/http';
import { Card, CardHeader, DataState, EmptyState, KpiCard, LoadingBlock, PageHeader, Badge } from '../components/ui';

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

  if (!selectedBrand) return <><PageHeader eyebrow="Technical & GEO" title="Technical & GEO" subtitle="Select a brand to inspect technical off-page readiness." /><EmptyState title="No brand selected" message="Run an analysis to populate technical modules." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} /></>;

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
          <div className="overview-grid">
            {[aeo, hreflang, geo, bot].map((m: any, i) => (
              <Card key={i}>
                <CardHeader title={['GEO / AEO', 'Hreflang', 'Geo citations', 'Bot governance'][i]} icon={[Gauge, Globe2, FileCode2, Bot][i]} />
                {!m.executive_takeaway ? <DataState status="unavailable" message={m.reason || 'No verified technical data for this module.'} /> : (
                  <><p className="v-muted">{m.executive_takeaway}</p>{m.recommendation && <p>{m.recommendation}</p>}<Badge tone="info">{formatNumber(m.score)}</Badge></>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
