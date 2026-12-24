import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowRight, Brain, Database, Gauge, Link2, ShieldAlert, Sparkles, TrendingUp,
} from 'lucide-react';
import { APP, ENGINES, PROVENANCE_COPY } from '../config/app';
import { freshnessLabel, type AnalysisResult, type ModuleSection, sourceUrls } from '../config/evidence';
import { useApp } from '../context/AppContext';
import { useSettings } from '../context/SettingsContext';
import { safeGet, formatNumber } from '../lib/http';
import {
  Badge, Card, CardHeader, DataState, EmptyState, FreshnessChip, KpiCard,
  PageHeader, ScoreRing, SectionTitle, Skeleton, SourceList, Tabs, Tooltip,
} from '../components/ui';

function verdict(score: number | null): string {
  if (score === null) return 'No composite score yet. Run a full analysis to measure brand authority.';
  if (score >= 80) return 'Exceptional. The entity is strongly embedded across AI answers, backlinks, knowledge graphs and third-party consensus.';
  if (score >= 65) return 'Strong. Solid off-page footprint with clear, high-leverage gaps to close.';
  if (score >= 50) return 'Moderate. Core signals exist but consensus, citation and structured-presence gaps are capping authority.';
  return 'Weak. Significant gaps across mentions, backlinks and structured entity signals need urgent attention.';
}

interface PriorityRow {
  key: string;
  text: string;
  value: number | null;
  valueLabel: string;
}

export default function Overview() {
  const { selectedBrand, selectedBrandId } = useApp();
  const { settings } = useSettings();
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [diff, setDiff] = useState<any>(null);
  const [providers, setProviders] = useState<any>(null);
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
      safeGet<AnalysisResult>(`/analysis/results/${selectedBrandId}`),
      safeGet<any>(`/multi-brand/diff?brand_id=${selectedBrandId}`),
      safeGet<any>('/provider-status'),
    ]).then(([r, d, p]) => {
      if (!live) return;
      setResult(r && r.status !== 'no_results' ? r : null);
      setDiff(d);
      setProviders(p);
      setError(p === null && r === null ? 'Analysis, diff and provider endpoints did not respond.' : null);
      setLoading(false);
    });
    return () => { live = false; };
  }, [selectedBrandId]);

  const summary = result?.summary ?? {};
  const sections = (result?.sections ?? {}) as Record<string, ModuleSection>;
  const overall = typeof summary.overall_score === 'number' ? summary.overall_score : null;  const completed = result?.completed_at || result?.started_at || null;
  const freshness = freshnessLabel(completed);
  const sectionCount = Object.keys(sections).length || APP.sections;

  const { wins, risks, sources, verifiedCount, unavailableCount, scoredCount } = useMemo(() => {
    const winRows: PriorityRow[] = [];
    const riskRows: PriorityRow[] = [];
    const src: string[] = [];
    let ok = 0;
    let unavailable = 0;
    let scored = 0;

    for (const [key, section] of Object.entries(sections)) {
      if (!section || typeof section !== 'object') continue;
      const status = String(section.status || '').toLowerCase();
      if (status === 'ok' || status === 'verified') ok += 1;
      else if (status === 'unavailable' || status === 'error') unavailable += 1;

      const score = typeof section.score === 'number' ? section.score : null;
      if (score !== null) scored += 1;
      const text = String(section.executive_takeaway || section.recommendation || section.assessment || '');
      const row: PriorityRow = {
        key,
        text: text || 'Open evidence to inspect the measured signals.',
        value: score,
        valueLabel: score !== null ? String(Math.round(score)) : 'unscored',
      };
      if (score !== null && score >= 70) winRows.push(row);
      if ((score !== null && score < 45) || status === 'error') riskRows.push(row);
      for (const url of sourceUrls(section)) src.push(url);
    }

    if (scored === 0) {
      for (const [key, section] of Object.entries(sections)) {
        const status = String(section.status || '').toLowerCase();
        if (status !== 'ok') continue;
        const confidence = typeof section.confidence === 'number' ? section.confidence : null;
        const row: PriorityRow = {
          key,
          text: String(section.executive_takeaway || section.recommendation || section.assessment || 'Verified signal with evidence attached.'),
          value: confidence,
          valueLabel: confidence !== null ? `${Math.round(confidence * 100)}% conf.` : 'verified',
        };
        if (confidence !== null && confidence >= 0.75) winRows.push(row);
        else riskRows.push(row);
      }
    }

    winRows.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    riskRows.sort((a, b) => (a.value ?? 1) - (b.value ?? 1));
    return {
      wins: winRows.slice(0, 4),
      risks: riskRows.slice(0, 4),
      sources: Array.from(new Set(src)),
      verifiedCount: ok,
      unavailableCount: unavailable,
      scoredCount: scored,
    };
  }, [sections]);

  // Above-the-fold "so what": the three most urgent items an exec should see first.
  const topFixes = (risks.length > 0 ? risks : wins).slice(0, 3);
  const nextRows = risks.slice(3, 6);
  const laterRows = wins.slice(0, 3);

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
            message="Register your brand entity, run an analysis, then every dashboard in VANTAGE will populate with live, verified data. Want to look around first?"
            action={
              <div className="quick-actions" style={{ justifyContent: 'center' }}>
                <Link to="/run" className="btn btn-primary">Register a brand &amp; run analysis</Link>
                <Link to="/demo" className="btn btn-ghost">Explore a sample run</Link>
              </div>
            }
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
        subtitle={
          <>
            {selectedBrand.domain} &bull; {sectionCount} sections &bull; {sources.length} live sources
            <FreshnessChip retrievedAt={completed} thresholdDays={settings.freshnessDays} />
          </>
        }
        actions={<Link to="/run" className="btn btn-primary"><Sparkles size={15} /> New analysis</Link>}
      />

      {loading && (
        <>
          <Skeleton width="100%" height={148} />
          <div className="page-fallback-grid"><Skeleton count={4} height={104} /></div>
        </>
      )}

      {error && <DataState status="error" title="Live endpoints did not respond" message={error} requires="Backend API reachable" />}

      {!loading && !result && !error && (
        <Card>
          <EmptyState
            title="No analysis yet for this brand"
            message={`Run the ${APP.sections}-section engine once. VANTAGE will then show score, deltas, AI visibility, priority risks and next actions.`}
            action={<Link to="/run" className="btn btn-primary">Run full analysis</Link>}
          />
        </Card>
      )}

      {result && (
        <>
          <Tabs
            value={engine}
            onChange={setEngine}
            items={ENGINES.map((item) => ({ key: item.key, label: item.label }))}
          />
          {engine !== 'all' && (
            <DataState
              status="unavailable"
              title={`${ENGINES.find((item) => item.key === engine)?.label} view needs per-engine evidence`}
              message={ENGINES.find((item) => item.key === engine)?.note || 'Per-engine metrics are collected by the AIO tracker.'}
              requires="Per-engine snapshot stored by the AIO tracker"
              action={<Link to="/ai-visibility" className="btn btn-ghost">Open AI Visibility</Link>}
            />
          )}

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
                    <Badge tone="good">{verifiedCount} verified</Badge>
                    {unavailableCount > 0 && <Badge tone="warn">{unavailableCount} no-data</Badge>}
                    <Badge tone="neutral">{scoredCount}/{sectionCount} scored</Badge>
                  </div>
                  <p className="v-muted" style={{ marginTop: 8, fontSize: '0.72rem' }}>
                    {freshness.stale ? 'This snapshot is stale. Re-run to refresh.' : `Verified ${freshness.label}.`}
                  </p>
                </div>
              </div>
            </Card>

            <div className="overview-kpis">
              <KpiCard label="Entity authority" value={formatNumber(summary.entity_authority)} sub="Knowledge graph + consensus" icon={Database} tone="indigo" />
              <KpiCard
                label="Citation rate"
                value={summary.llm_citation_rate != null ? `${formatNumber(summary.llm_citation_rate)}%` : '\u2014'}
                sub="Citations, not mentions — different signals"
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

          {topFixes.length > 0 && (
            <Card className="top-fixes-card">
              <CardHeader
                title="Now / Next / Later"
                subtitle="A measured decision hierarchy — priorities come from score, status, confidence and retrieval freshness."
                icon={ShieldAlert}
                actions={<Link to="/actions" className="btn btn-ghost">Open Action Center <ArrowRight size={14} /></Link>}
              />
              <div className="decision-grid">
                <div className="decision-column">
                  <div className="decision-label">Now · urgent</div>
                  <div className="priority-list">
                    {topFixes.map((fix) => (
                      <Link key={fix.key} to={`/modules/${fix.key}`} className="priority-row">
                        <div><strong>{fix.key.replace(/_/g, ' ')}</strong><p>{fix.text}</p></div>
                        <Badge tone={risks.length > 0 ? 'bad' : 'good'}>{fix.valueLabel}</Badge>
                      </Link>
                    ))}
                  </div>
                </div>
                <div className="decision-column">
                  <div className="decision-label">Next · queued</div>
                  {nextRows.length > 0 ? (
                    <div className="priority-list">
                      {nextRows.map((fix) => (
                        <Link key={fix.key} to={`/modules/${fix.key}`} className="priority-row">
                          <div><strong>{fix.key.replace(/_/g, ' ')}</strong><p>{fix.text}</p></div>
                          <Badge tone="warn">{fix.valueLabel}</Badge>
                        </Link>
                      ))}
                    </div>
                  ) : <p className="v-muted">No additional low-score modules were measured in this run.</p>}
                </div>
                <div className="decision-column">
                  <div className="decision-label">Later · protect</div>
                  {laterRows.length > 0 ? (
                    <div className="priority-list">
                      {laterRows.map((fix) => (
                        <Link key={fix.key} to={`/modules/${fix.key}`} className="priority-row">
                          <div><strong>{fix.key.replace(/_/g, ' ')}</strong><p>{fix.text}</p></div>
                          <Badge tone="good">{fix.valueLabel}</Badge>
                        </Link>
                      ))}
                    </div>
                  ) : <p className="v-muted">No high-confidence wins are available yet.</p>}
                </div>
              </div>
            </Card>
          )}

          <div className="overview-grid">
            <Card>
              <CardHeader title="Mentions vs citations" subtitle="Two different forms of visibility" icon={Sparkles} />
              <p className="v-muted">
                An AI answer can mention a brand without citing its website. Mentions and citations diverge sharply across engines,
                so track the two separately — never assume a mention is a citation.
              </p>
              <div className="delta-list">
                <div className="delta-row">
                  <span>Cited as source</span>
                  <span>{summary.llm_citation_rate != null ? `${formatNumber(summary.llm_citation_rate)}%` : '\u2014'}</span>
                  <Badge tone={summary.llm_citation_rate != null ? 'good' : 'warn'}>{summary.llm_citation_rate != null ? 'Live run' : 'No data'}</Badge>
                </div>
                <div className="delta-row">
                  <span>Mentioned in answer</span>
                  <span>{formatNumber((sections.llm_perception as any)?.mention_rate ?? (sections.llm_perception as any)?.metrics?.mention_rate)}</span>
                  <Badge tone="info">AIO tracker</Badge>
                </div>
              </div>
              {summary.proxy_sov_free?.proxy_sov != null && (
                <p className="v-muted" style={{ fontSize: '0.72rem' }}>
                  Proxy SoV {formatNumber(Number(summary.proxy_sov_free.proxy_sov) * 100)}% — live SERP proxy, not keyed LLM data.
                </p>
              )}
            </Card>

            <Card>
              <CardHeader title="Engine divergence" subtitle="Engines rarely agree on sources" icon={Activity} />
              {typeof (summary as any).engine_divergence === 'number' ? (
                <p>{formatNumber((summary as any).engine_divergence)}</p>
              ) : (
                <DataState
                  status="unavailable"
                  title="Per-engine divergence not measured"
                  message="Cross-engine source overlap is low and volatile. VANTAGE will show your own divergence once per-engine snapshots are stored."
                  requires="AIO tracker per-engine snapshots"
                  action={<Link to="/integrations" className="btn btn-ghost">Provider status</Link>}
                />
              )}
            </Card>
          </div>

          <div className="overview-grid">
            <Card>
              <CardHeader title="What changed" subtitle={diff?.previous_snapshot ? `Vs snapshot ${String(diff.previous_snapshot).slice(0, 19).replace('T', ' ')}` : 'Deltas appear from the second run onward'} icon={Activity} />
              {diff?.score_deltas && Object.keys(diff.score_deltas).length > 0 ? (
                <div className="delta-list">
                  {Object.entries(diff.score_deltas as Record<string, any>).map(([key, value]) => (
                    <div key={key} className="delta-row">
                      <span>{key.replace(/_/g, ' ')}</span>
                      <span className="v-muted">{formatNumber(value.before)} &rarr; {formatNumber(value.after)}</span>
                      <Badge tone={Number(value.delta) >= 0 ? 'good' : 'bad'}>{Number(value.delta) > 0 ? '+' : ''}{formatNumber(value.delta)}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="v-muted">{diff?.note || 'No prior snapshot. Run again next week to unlock deltas, regressions and improvements.'}</p>
              )}
            </Card>

            <Card>
              <CardHeader title="Provider chain" subtitle="Where this run's data came from" icon={Gauge} />
              {providers ? (
                <>
                  <p className="v-muted" style={{ fontSize: '0.8rem' }}>
                    {providers.configured?.length ? `Configured: ${providers.configured.join(', ')}` : 'Free-tier chain active (no provider keys configured).'}
                  </p>
                  <div className="provider-list">
                    {Object.entries((providers.providers ?? {}) as Record<string, any>).slice(0, 6).map(([name, provider]) => (
                      <div key={name} className="provider-row">
                        <span>{name}</span>
                        <Badge tone={provider?.status === 'ok' ? 'good' : 'warn'}>{provider?.status || 'unavailable'}</Badge>
                      </div>
                    ))}
                  </div>
                </>
              ) : <DataState status="unavailable" title="Provider status unavailable" requires="GET /api/v1/provider-status" />}
            </Card>
          </div>

          <div className="overview-grid">
            <Card>
              <CardHeader
                title="Priority wins"
                subtitle={scoredCount === 0 ? 'Highest-confidence verified signals' : 'Strongest measured signals'}
                icon={TrendingUp}
              />
              {scoredCount === 0 && (
                <p className="v-muted">Not enough scored signals yet — scored modules unlock on the next full run. These are high-confidence verified signals.</p>
              )}
              {wins.length === 0 && <p className="v-muted">No high-confidence signals in this run.</p>}
              <div className="priority-list">
                {wins.map((win) => (
                  <Link key={win.key} to={`/modules/${win.key}`} className="priority-row">
                    <div>
                      <strong>{win.key.replace(/_/g, ' ')}</strong>
                      <p>{win.text}</p>
                    </div>
                    <Badge tone="good">{win.valueLabel}</Badge>
                  </Link>
                ))}
              </div>
            </Card>

            <Card>
              <CardHeader title="Priority risks" subtitle="Low-scoring signals and blockers" icon={ShieldAlert} />
              {risks.length === 0 && <p className="v-muted">No low-score modules in this run.</p>}
              <div className="priority-list">
                {risks.map((risk) => (
                  <Link key={risk.key} to={`/modules/${risk.key}`} className="priority-row">
                    <div>
                      <strong>{risk.key.replace(/_/g, ' ')}</strong>
                      <p>{risk.text}</p>
                    </div>
                    <Badge tone="bad">{risk.valueLabel}</Badge>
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
              <SectionTitle hint={`${sources.length} unique sources`}>Verified source library</SectionTitle>
              <SourceList sources={sources} />
            </Card>
          )}

          <Tooltip text="Every value above binds to a run field or an explicit unavailable state.">
            <DataState status="info" title="Provenance policy" message={PROVENANCE_COPY} action={<Link to="/modules" className="btn btn-ghost">Inspect modules</Link>} />
          </Tooltip>
        </>
      )}
    </>
  );
}
