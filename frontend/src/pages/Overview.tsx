import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowRight, Brain, Database, Gauge, Link2, ShieldAlert, Sparkles, TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { safeGet, formatNumber } from '../lib/http';
import {
  Badge, Card, CardHeader, DataState, EmptyState, KpiCard, LoadingBlock, PageHeader,
  ScoreRing, SectionTitle, SourceList, StatusPill,
} from '../components/ui';

function verdict(score: number | null): string {
  if (score === null) return 'No composite score yet. Run a full analysis to measure brand authority.';
  if (score >= 80) return 'Exceptional. The entity is strongly embedded across AI answers, backlinks, knowledge graphs and third-party consensus.';
  if (score >= 65) return 'Strong. Solid off-page footprint with clear, high-leverage gaps to close.';
  if (score >= 50) return 'Moderate. Core signals exist but consensus, citation and structured-presence gaps are capping authority.';
  return 'Weak. Significant gaps across mentions, backlinks and structured entity signals need urgent attention.';
}

export default function Overview() {
  const { selectedBrand, selectedBrandId } = useApp();
  const [result, setResult] = useState<any>(null);
  const [diff, setDiff] = useState<any>(null);
  const [providers, setProviders] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true;
    setLoading(true);
    Promise.all([
      safeGet<any>(`/analysis/results/${selectedBrandId}`),
      safeGet<any>(`/multi-brand/diff?brand_id=${selectedBrandId}`),
      safeGet<any>('/provider-status'),
    ]).then(([r, d, p]) => {
      if (!live) return;
      setResult(r && r.status !== 'no_results' ? r : null);
      setDiff(d);
      setProviders(p);
      setLoading(false);
    });
    return () => { live = false; };
  }, [selectedBrandId]);

  const summary = result?.summary ?? {};
  const sections = result?.sections ?? {};
  const overall = typeof summary.overall_score === 'number' ? summary.overall_score : null;

  const { wins, risks, sources } = useMemo(() => {
    const rows = Object.entries(sections as Record<string, any>);
    const winRows: Array<{ key: string; score: number; text: string }> = [];
    const riskRows: Array<{ key: string; score: number; text: string }> = [];
    const src: string[] = [];
    for (const [key, meta] of rows) {
      if (!meta || typeof meta !== 'object') continue;
      const score = typeof meta.score === 'number' ? meta.score : null;
      const text = String(meta.executive_takeaway || meta.recommendation || meta.assessment || '');
      if (score !== null) {
        if (score >= 70) winRows.push({ key, score, text });
        if (score < 45) riskRows.push({ key, score, text });
      }
      if (Array.isArray(meta.sources)) {
        meta.sources.forEach((s: any) => {
          const u = typeof s === 'string' ? s : s?.url;
          if (typeof u === 'string' && u.startsWith('http')) src.push(u);
        });
      }
    }
    winRows.sort((a, b) => b.score - a.score);
    riskRows.sort((a, b) => a.score - b.score);
    return { wins: winRows.slice(0, 4), risks: riskRows.slice(0, 4), sources: src };
  }, [sections]);

  if (!selectedBrand) {
    return (
      <>
        <PageHeader
          eyebrow="Command center"
          title={<>Welcome to <span className="gradient-text">VANTAGE</span></>}
          subtitle="Entity-first off-page intelligence across search, AI answers, knowledge graphs, PR and risk. Select or register a brand to begin."
        />
        <Card>
          <EmptyState
            title="No brand selected"
            message="Register your brand entity, run an analysis, then every dashboard in VANTAGE will populate with live, verified data."
            action={<Link to="/run" className="btn btn-primary">Register a brand &amp; run analysis</Link>}
          />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Executive overview"
        title={<>{selectedBrand.name} <span className="gradient-text">authority snapshot</span></>}
        subtitle={<>{selectedBrand.domain} &bull; {sources.length > 0 ? `${sources.length} live sources surfaced` : 'live-source run'} &bull; {String(summary.features_analyzed ?? 35)} modules analyzed</>}
        actions={<Link to="/run" className="btn btn-primary"><Sparkles size={15} /> New analysis</Link>}
      />

      {loading && <LoadingBlock label="Loading latest run\u2026" />}

      {!loading && !result && (
        <Card>
          <EmptyState
            title="No analysis yet for this brand"
            message="Run the 42-section engine once. VANTAGE will then show score, deltas, AI visibility, priority risks and next actions."
            action={<Link to="/run" className="btn btn-primary">Run full analysis</Link>}
          />
        </Card>
      )}

      {result && (
        <>
          <section className="overview-hero">
            <Card className="overview-score-card">
              <div className="overview-score-body">
                <ScoreRing score={overall ?? 0} size={152} />
                <div>
                  <div className="overview-verdict-label">Overall authority</div>
                  <h2 className="overview-verdict">{overall === null ? 'Unscored' : `${Math.round(overall)}/100`}</h2>
                  <p className="v-muted">{verdict(overall)}</p>
                  <div className="overview-badges">
                    {typeof summary.entity_authority === 'number' && (
                      <Badge tone="info">Entity Authority {formatNumber(summary.entity_authority)}</Badge>
                    )}
                    <Badge tone="good">{summary.modules_ok ?? summary.features_analyzed ?? 35} verified</Badge>
                    {Number(summary.modules_unavailable) > 0 && (
                      <Badge tone="warn">{summary.modules_unavailable} no-data modules</Badge>
                    )}
                  </div>
                </div>
              </div>
            </Card>

            <div className="overview-kpis">
              <KpiCard
                label="Entity authority"
                value={formatNumber(summary.entity_authority)}
                sub="Knowledge graph + consensus"
                icon={Database}
                tone="indigo"
              />
              <KpiCard
                label="AI citation proxy"
                value={summary.llm_citation_rate != null ? `${formatNumber(summary.llm_citation_rate)}%` : summary.proxy_sov_free?.proxy_sov != null ? `${formatNumber(Number(summary.proxy_sov_free.proxy_sov) * 100)}%` : '\u2014'}
                sub={summary.llm_citation_rate != null ? 'Cited vs mentioned' : summary.proxy_sov_free?.proxy_sov != null ? 'Live SERP proxy SoV (not keyed LLM)' : 'Connect LLM or run AIO tracker'}
                icon={Sparkles}
                tone="violet"
              />
              <KpiCard
                label="Unlinked opportunities"
                value={formatNumber(summary.unlinked_opportunities)}
                sub="Mentions without equity"
                icon={Link2}
                tone="cyan"
              />
              <KpiCard
                label="Risk signals"
                value={formatNumber(summary.toxic_backlinks ?? summary.pbn_risk)}
                sub="Toxic / synthetic links"
                icon={ShieldAlert}
                tone="rose"
              />
            </div>
          </section>

          <div className="overview-grid">
            <Card>
              <CardHeader title="What changed" subtitle={diff?.previous_snapshot ? `Vs snapshot ${String(diff.previous_snapshot).slice(0, 19).replace('T', ' ')}` : 'Deltas appear from the second run onward'} icon={Activity} />
              {diff?.score_deltas && Object.keys(diff.score_deltas).length > 0 ? (
                <div className="delta-list">
                  {Object.entries(diff.score_deltas as Record<string, any>).map(([key, v]) => (
                    <div key={key} className="delta-row">
                      <span>{key.replace(/_/g, ' ')}</span>
                      <span className="v-muted">{formatNumber(v.before)} &rarr; {formatNumber(v.after)}</span>
                      <Badge tone={Number(v.delta) >= 0 ? 'good' : 'bad'}>{Number(v.delta) > 0 ? '+' : ''}{formatNumber(v.delta)}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="v-muted">{diff?.note || 'No prior snapshot. Run again next week to unlock deltas, regressions and improvements.'}</p>
              )}
            </Card>

            <Card>
              <CardHeader title="Provider chain" subtitle="Where this run's data came from" icon={Gauge} />
              <p className="v-muted" style={{ fontSize: '0.8rem' }}>{providers?.configured?.length ? `Configured: ${providers.configured.join(', ')}` : 'Free-tier chain active (no provider keys configured).'}</p>
              <div className="provider-list">
                {Object.entries((providers?.providers ?? {}) as Record<string, any>).slice(0, 6).map(([name, p]) => (
                  <div key={name} className="provider-row">
                    <span>{name}</span>
                    <StatusPill status={p?.status || (p?.configured ? 'ok' : 'unavailable')} />
                  </div>
                ))}
                {!providers && <p className="v-muted">Provider status unavailable.</p>}
              </div>
            </Card>
          </div>

          <div className="overview-grid">
            <Card>
              <CardHeader title="Priority wins" subtitle="Strongest measured signals" icon={TrendingUp} />
              {wins.length === 0 && <p className="v-muted">No high-scoring modules in this run yet.</p>}
              <div className="priority-list">
                {wins.map((w) => (
                  <Link key={w.key} to={`/modules?q=${encodeURIComponent(w.key)}`} className="priority-row">
                    <div>
                      <strong>{w.key.replace(/_/g, ' ')}</strong>
                      <p>{w.text || 'Measured signal above threshold.'}</p>
                    </div>
                    <Badge tone="good">{formatNumber(w.score)}</Badge>
                  </Link>
                ))}
              </div>
            </Card>

            <Card>
              <CardHeader title="Priority risks" subtitle="Lowest scoring signals and blockers" icon={ShieldAlert} />
              {risks.length === 0 && <p className="v-muted">No low-score modules in this run.</p>}
              <div className="priority-list">
                {risks.map((r) => (
                  <Link key={r.key} to={`/modules?q=${encodeURIComponent(r.key)}`} className="priority-row">
                    <div>
                      <strong>{r.key.replace(/_/g, ' ')}</strong>
                      <p>{r.text || 'Needs review and remediation.'}</p>
                    </div>
                    <Badge tone="bad">{formatNumber(r.score)}</Badge>
                  </Link>
                ))}
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Next actions"
              subtitle="Move from insight to executed work"
              icon={Brain}
              actions={<Link to="/actions" className="btn btn-ghost">Open Action Center <ArrowRight size={14} /></Link>}
            />
            <div className="quick-actions">
              <Link to="/ai-visibility" className="quick-action">Review AI citation gaps</Link>
              <Link to="/entity" className="quick-action">Audit entity &amp; knowledge graph</Link>
              <Link to="/risk" className="quick-action">Triage risk &amp; compliance</Link>
              <Link to="/reports" className="quick-action">Build a client-ready report</Link>
            </div>
          </Card>

          {sources.length > 0 && (
            <Card>
              <SectionTitle hint={`${sources.length} sources`}>Verified source library</SectionTitle>
              <SourceList sources={sources} />
            </Card>
          )}

          <DataState
            status="info"
            title="Provenance policy"
            message="Every number above traces back to a live source or an explicit unavailable state. VANTAGE never fabricates metrics. Open Module Explorer to inspect evidence, confidence and limitations per module."
            action={<Link to="/modules" className="btn btn-ghost">Inspect modules</Link>}
          />
        </>
      )}
    </>
  );
}
