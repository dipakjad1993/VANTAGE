import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Link2Off, Scale, Bot } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { safeGet, formatNumber } from '../lib/http';
import { Card, CardHeader, DataState, EmptyState, KpiCard, LoadingBlock, PageHeader, Badge } from '../components/ui';

export default function RiskCompliance() {
  const { selectedBrand, selectedBrandId } = useApp();
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true;
    setLoading(true);
    safeGet<any>(`/analysis/results/${selectedBrandId}`).then((r) => { if (live) { setResult(r && r.status !== 'no_results' ? r : null); setLoading(false); } });
    return () => { live = false; };
  }, [selectedBrandId]);

  if (!selectedBrand) return <><PageHeader eyebrow="Risk & compliance" title="Risk & Compliance" subtitle="Select a brand to inspect off-page risk." /><EmptyState title="No brand selected" message="Run an analysis to populate risk modules." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} /></>;

  const sec = result?.sections ?? {};
  const toxic = sec.link_poisoning ?? sec.pbn_detector ?? {};
  const negative = sec.negative_seo ?? {};
  const ftc = sec.ftc_compliance ?? sec.compliance ?? {};
  const bot = sec.bot_governance ?? {};
  const riskRows = Object.entries(sec).filter(([, v]: any) => v && typeof v === 'object' && typeof v.score === 'number' && v.score < 45).sort((a: any, b: any) => a[1].score - b[1].score);

  return (
    <>
      <PageHeader eyebrow="Trust & governance" title={<>Off-page risk for <span className="gradient-text">{selectedBrand.name}</span></>} subtitle="Toxic links, negative SEO, disclosure risk and crawler governance. Verified only." />
      {loading && <LoadingBlock label="Loading risk signals…" />}
      {!loading && !result && <EmptyState title="No risk data yet" message="Run a full analysis to populate risk modules." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}
      {result && (
        <>
          <div className="kpi-grid">
            <KpiCard label="Toxic backlinks" value={formatNumber(toxic.toxic_count ?? toxic.suspicious_count ?? toxic.count)} sub={toxic.status === 'unavailable' ? 'No verified source' : 'Risk-weighted links'} icon={Link2Off} tone="rose" />
            <KpiCard label="Negative mentions" value={formatNumber(negative.negative_mention_count ?? negative.score)} sub="Negative SEO / narrative" icon={ShieldAlert} tone="amber" />
            <KpiCard label="Disclosure score" value={formatNumber(ftc.ftc_score ?? ftc.score)} sub="FTC / editorial compliance" icon={Scale} tone="violet" />
            <KpiCard label="Bot governance" value={formatNumber(bot.governance_score_0_100 ?? bot.score)} sub="LLM / crawler policy" icon={Bot} tone="cyan" />
          </div>
          <div className="overview-grid">
            {[toxic, negative, ftc, bot].map((m: any, i) => (
              <Card key={i}>
                <CardHeader title={['Toxic backlinks', 'Negative SEO', 'Disclosure risk', 'Bot governance'][i]} subtitle={m.status || 'module'} icon={[Link2Off, ShieldAlert, Scale, Bot][i]} />
                {m.status === 'unavailable' || !m.executive_takeaway ? <DataState status="unavailable" message={m.reason || 'No verified data for this risk module.'} /> : (
                  <>
                    <p className="v-muted">{m.executive_takeaway}</p>
                    {m.recommendation && <p>{m.recommendation}</p>}
                    <Badge tone={typeof m.score === 'number' && m.score < 45 ? 'bad' : 'good'}>{formatNumber(m.score)}</Badge>
                  </>
                )}
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader title="Lowest-scoring modules" subtitle="Triage queue" icon={ShieldAlert} />
            {riskRows.length === 0 ? <p className="v-muted">No modules below the 45-point risk threshold.</p> : (
              <div className="delta-list">
                {riskRows.slice(0, 12).map(([key, m]: any) => (
                  <Link key={key} className="delta-row" to={`/modules?q=${key}`}>
                    <span>{key.replace(/_/g, ' ')}</span>
                    <span className="v-muted">{String(m.executive_takeaway || m.recommendation || '').slice(0, 90)}</span>
                    <Badge tone="bad">{formatNumber(m.score)}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </>
  );
}
