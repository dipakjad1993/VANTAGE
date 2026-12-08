import { Link } from 'react-router-dom';
import { ArrowRight, FlaskConical, ShieldAlert, Sparkles } from 'lucide-react';
import {
  DEMO_BRAND, DEMO_DELTAS, DEMO_LABEL, DEMO_MODULES, DEMO_PRIORITIES, DEMO_SOURCES, DEMO_SUMMARY,
} from '../data/demo';
import { Badge, Card, CardHeader, DataState, DataTable, KpiCard, PageHeader, ScoreRing, SectionTitle, SourceList } from '../components/ui';

export default function Demo() {
  return (
    <>
      <PageHeader
        eyebrow="Demo workspace"
        title={<>See the <span className="gradient-text">whole product</span> in 60 seconds</>}
        subtitle="A populated, clickable sample so you can evaluate VANTAGE before registering a brand or configuring provider keys."
        actions={<Link to="/run" className="btn btn-primary"><Sparkles size={15} /> Run on your brand</Link>}
      />

      <DataState
        status="unavailable"
        title="This is an illustrative sample — not a live run"
        message={`${DEMO_LABEL}. Real dashboards never fabricate metrics: missing signals show an explicit unavailable state with a reason. Register a brand to measure your own entity.`}
        action={<Link to="/run" className="btn btn-ghost"><ArrowRight size={14} /> Register a brand</Link>}
      />

      <section className="overview-hero">
        <Card className="overview-score-card">
          <div className="overview-score-body">
            <ScoreRing score={DEMO_SUMMARY.overall_score} size={152} />
            <div>
              <div className="overview-verdict-label">{DEMO_BRAND.name}</div>
              <h2 className="overview-verdict">{DEMO_SUMMARY.overall_score}/100</h2>
              <p className="v-muted">{DEMO_BRAND.domain} · sample snapshot</p>
              <div className="overview-badges">
                <Badge tone="good">{DEMO_SUMMARY.modules_ok} verified</Badge>
                <Badge tone="warn">{DEMO_SUMMARY.modules_unavailable} no-data</Badge>
                <Badge tone="neutral">confidence {Math.round(DEMO_SUMMARY.confidence_avg * 100)}%</Badge>
              </div>
            </div>
          </div>
        </Card>
        <div className="overview-kpis">
          <KpiCard label="Entity authority" value={DEMO_SUMMARY.entity_authority} sub="Knowledge graph + consensus" tone="indigo" />
          <KpiCard label="Citation rate" value={`${DEMO_SUMMARY.llm_citation_rate}%`} sub="Citations, not mentions" tone="violet" />
          <KpiCard label="Unlinked opportunities" value={DEMO_SUMMARY.unlinked_opportunities} sub="Mentions without equity" tone="cyan" />
          <KpiCard label="Risk signals" value={DEMO_SUMMARY.toxic_backlinks} sub="Toxic / synthetic links" tone="rose" />
        </div>
      </section>

      <Card>
        <CardHeader title="3 things to fix this week" subtitle="How an executive reads VANTAGE — priority, owner, evidence" icon={ShieldAlert} />
        <div className="priority-list">
          {DEMO_PRIORITIES.map((row) => (
            <div key={row.key} className="priority-row">
              <div>
                <strong>{row.title}</strong>
                <p>{row.why}</p>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <Badge tone="info">{row.owner}</Badge>
                <Badge tone={row.tone}>{row.tone === 'bad' ? 'P0' : row.tone === 'warn' ? 'P1' : 'P2'}</Badge>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="overview-grid">
        <Card>
          <CardHeader title="What changed" subtitle="Snapshot vs. previous run (sample)" icon={FlaskConical} />
          <div className="delta-list">
            {DEMO_DELTAS.map((row) => (
              <div key={row.metric} className="delta-row">
                <span>{row.metric}</span>
                <span className="v-muted">{row.before} → {row.after}</span>
                <Badge tone={row.delta >= 0 ? 'good' : 'bad'}>{row.delta > 0 ? '+' : ''}{row.delta}</Badge>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Verified source library (sample)" subtitle="Every claim should trace to a source" icon={Sparkles} />
          <SourceList sources={DEMO_SOURCES.map((source) => source.url)} />
          <p className="v-muted" style={{ fontSize: '0.72rem', marginTop: 8 }}>Example domains only. Real runs attach the exact URL and retrieval time per module.</p>
        </Card>
      </div>

      <Card>
        <CardHeader title="Module explorer (sample)" subtitle={`${DEMO_MODULES.length} of 42 modules shown`} icon={FlaskConical} />
        <DataTable
          columns={['Module', 'Tier', 'Status', 'Score']}
          rows={DEMO_MODULES.map((module) => [
            <strong key={module.key}>{module.name}</strong>,
            <Badge key={`t-${module.key}`} tone={module.tier === 'Extended' ? 'info' : 'neutral'}>{module.tier}</Badge>,
            <Badge key={`s-${module.key}`} tone={module.status === 'ok' ? 'good' : 'warn'}>{module.status}</Badge>,
            module.score ?? '—',
          ])}
        />
        <p className="field-hint">Unavailable rows are intentional: VANTAGE shows gaps instead of inventing numbers.</p>
      </Card>

      <SectionTitle hint="demo → real">Ready to measure your own entity?</SectionTitle>
      <Card>
        <p className="v-muted">Register a brand and run the 42-section engine. The autofill crawler can resolve your home page, about/team pages, Wikipedia/Wikidata, executives, competitors and keywords before the first run.</p>
        <div className="quick-actions">
          <Link to="/run" className="btn btn-primary"><Sparkles size={15} /> Register a brand &amp; run analysis</Link>
          <Link to="/integrations" className="btn btn-ghost">Review provider health</Link>
          <Link to="/admin" className="btn btn-ghost">Governance posture</Link>
        </div>
      </Card>
    </>
  );
}
