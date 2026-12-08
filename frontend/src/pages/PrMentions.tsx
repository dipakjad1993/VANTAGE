import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PenTool, Link2, Mic, Radio, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { safeGet, formatNumber } from '../lib/http';
import { Card, CardHeader, DataState, EmptyState, FreshnessChip, KpiCard, LoadingBlock, PageHeader, Badge, DataTable } from '../components/ui';
import { NoBrandState } from '../components/BrandGate';

export default function PrMentions() {
  const { selectedBrand, selectedBrandId } = useApp();
  const [result, setResult] = useState<any>(null);
  const [sentiment, setSentiment] = useState<any>(null);
  const [influence, setInfluence] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true;
    setLoading(true);
    Promise.all([
      safeGet<any>(`/analysis/results/${selectedBrandId}`),
      safeGet<any>(`/sentiment/narrative/${selectedBrandId}`),
      safeGet<any>(`/source-influence/roi/${selectedBrandId}`),
    ]).then(([r, s, i]) => { if (live) { setResult(r && r.status !== 'no_results' ? r : null); setSentiment(s); setInfluence(i); setLoading(false); } });
    return () => { live = false; };
  }, [selectedBrandId]);

  if (!selectedBrand) return <><PageHeader eyebrow="PR & mentions" title="PR & Mentions" subtitle="Select a brand to view earned authority signals." /><NoBrandState icon={Radio} message="Run an analysis to surface PR hooks, unlinked citations, podcast/video mentions and source influence — each tied to a real URL." preview={['PR hooks', 'Unlinked citations', 'Source influence']} /></>;

  const sec = result?.sections ?? {};
  const hooks = sec.pr_hooks ?? {};
  const unlinked = sec.unlinked_citations ?? {};
  const podcasts = sec.podcast_video ?? {};
  const dataPr = sec.data_pr ?? {};
  const retrieved = result?.completed_at || result?.started_at || null;
  const totalMentions = Number(unlinked.total_mentions_found ?? unlinked.total ?? 0);
  const unlinkedCount = Number(unlinked.unlinked_count ?? unlinked.count ?? 0);

  return (
    <>
      <PageHeader
        eyebrow="Earned authority"
        title={<>PR &amp; mentions for <span className="gradient-text">{selectedBrand.name}</span></>}
        subtitle="PR hooks, unlinked mentions, podcast appearances and source ROI — with confidence and evidence."
        actions={<FreshnessChip retrievedAt={retrieved} />}
      />
      {loading && <LoadingBlock label="Loading PR intelligence…" />}
      {!loading && !result && <EmptyState title="No PR data yet" message="Run a full analysis to populate PR and mention modules." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}
      {result && (
        <>
          <div className="kpi-grid">
            <KpiCard label="PR hooks" value={formatNumber(hooks.hook_count ?? hooks.count)} sub={dataPr.status === 'unavailable' ? 'Newsworthy angles' : 'Data-backed angles'} icon={PenTool} tone="violet" />
            <KpiCard label="Unlinked-to-linked" value={totalMentions > 0 ? `${formatNumber(unlinkedCount)} of ${formatNumber(totalMentions)}` : '\u2014'} sub="Reclaimable link equity" icon={Link2} tone="amber" />
            <KpiCard label="Unlinked mentions" value={formatNumber(unlinked.unlinked_count ?? unlinked.count)} sub="Link equity opportunities" icon={Link2} tone="amber" />
            <KpiCard label="Podcast signals" value={formatNumber(podcasts.opportunity_count ?? podcasts.count)} sub={podcasts.unique_platforms ? `${formatNumber(podcasts.unique_platforms)} platforms` : 'Transcript mentions'} icon={Mic} tone="cyan" />
            <KpiCard label="Source ROI" value={influence?.roi != null ? `${formatNumber(influence.roi)}x` : formatNumber(influence?.score)} sub="Citation influence" icon={TrendingUp} tone="emerald" />
          </div>

          <div className="overview-grid">
            <Card>
              <CardHeader title="Narrative sentiment" subtitle="Reputation and framing signals" icon={Radio} />
              {sentiment?.status === 'unavailable' || (!sentiment && sec.sentiment?.status === 'unavailable') ? <DataState status="unavailable" message={sentiment?.reason || sec.sentiment?.reason || 'Sentiment data unavailable.'} requires="Sentiment source configured" /> : (
                <p className="v-muted">{sentiment?.summary || sentiment?.executive_takeaway || sec.sentiment?.executive_takeaway || 'Inspect the sentiment module for live narrative analysis.'}</p>
              )}
              <Link to="/modules/sentiment" className="btn btn-ghost" style={{ marginTop: 10 }}>Open sentiment module</Link>
            </Card>
            <Card>
              <CardHeader title="Unlinked mention queue" subtitle="Highest-value link reclamation" icon={Link2} />
              {Array.isArray(unlinked.mentions) && unlinked.mentions.length > 0 ? (
                <DataTable columns={['Domain', 'Page', 'Authority', 'Status']} rows={unlinked.mentions.slice(0, 12).map((m: any) => [
                  m.domain || '—',
                  m.url ? <a key={m.url} href={m.url} target="_blank" rel="noreferrer">Open</a> : '—',
                  formatNumber(m.authority ?? m.da),
                  <Badge key={m.domain} tone="warn">Unlinked</Badge>,
                ])} />
              ) : <DataState status="unavailable" message={unlinked.reason || 'No verified unlinked mentions found.'} />}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
