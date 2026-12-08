import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Network, Database, UserRound, GitBranch, ShieldCheck, Sparkles } from 'lucide-react';
import { APP, ENGINES } from '../config/app';
import { sourceUrls, type ModuleSection } from '../config/evidence';
import { useApp } from '../context/AppContext';
import { useSettings } from '../context/SettingsContext';
import { safeGet, formatNumber } from '../lib/http';
import {
  Badge, Card, CardHeader, CopyButton, DataState, DataTable, EmptyState, FreshnessChip,
  KpiCard, LoadingBlock, PageHeader, Tabs,
} from '../components/ui';
import { NoBrandState } from '../components/BrandGate';

export default function EntityGraph() {
  const { selectedBrand, selectedBrandId } = useApp();
  const { settings } = useSettings();
  const [result, setResult] = useState<any>(null);
  const [profiles, setProfiles] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [engine, setEngine] = useState<string>(settings.defaultEngine);

  useEffect(() => { setEngine(settings.defaultEngine); }, [settings.defaultEngine]);

  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true;
    setLoading(true);
    Promise.all([
      safeGet<any>(`/analysis/results/${selectedBrandId}`),
      safeGet<any>(`/spokespeople/${selectedBrandId}`),
    ]).then(([r, p]) => {
      if (live) {
        setResult(r && r.status !== 'no_results' ? r : null);
        setProfiles(p);
        setLoading(false);
      }
    });
    return () => { live = false; };
  }, [selectedBrandId]);

  if (!selectedBrand) return <><PageHeader eyebrow="Entity & knowledge graph" title="Entity Graph Explorer" subtitle="Select a brand to inspect entity consensus and graph connectivity." /><NoBrandState icon={Network} message="Register a brand to inspect Wikidata QIDs, sameAs links and author authority. Unresolved entities stay explicitly unresolved — never guessed." preview={['Entity confidence', 'sameAs links', 'Author authority']} /></>;

  const sec = (result?.sections ?? {}) as Record<string, ModuleSection>;
  const kg = sec.kg_arbitrage ?? sec.kg_ops ?? sec.knowledge_graph ?? {};
  const schema = sec.schema_auditor ?? {};
  const author = sec.author_graph ?? {};
  const people = Array.isArray(profiles?.authors) ? profiles.authors : Array.isArray(profiles) ? profiles : profiles?.spokespeople ?? [];
  const kgScore = kg.triple_coverage_pct ?? kg.score;
  const authorScore = typeof author.score === 'number' ? author.score : null;
  const retrieved = kg.retrieved_at || result?.completed_at || result?.started_at || null;
  const chain = [selectedBrand.wikidata_id && `Wikidata ${selectedBrand.wikidata_id}`, selectedBrand.kg_mid && `KG MID ${selectedBrand.kg_mid}`, schema.sameas_count != null ? `${formatNumber(schema.sameas_count)} sameAs links` : null].filter(Boolean) as string[];

  return (
    <>
      <PageHeader
        eyebrow="Entity & knowledge graph"
        title={<>Entity graph for <span className="gradient-text">{selectedBrand.name}</span></>}
        subtitle="Wikidata identity, sameAs agreement, spokespeople and author authority — with evidence attached."
        actions={<FreshnessChip retrievedAt={retrieved} thresholdDays={settings.freshnessDays} />}
      />
      {loading && <LoadingBlock label="Loading entity graph…" />}
      {!loading && !result && <EmptyState title="No entity data yet" message={`Run the ${APP.sections}-section analysis to populate Wikidata, sameAs and authority modules.`} action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}

      {result && (
        <>
          <Tabs value={engine} onChange={setEngine} items={ENGINES.map((item) => ({ key: item.key, label: item.label }))} />
          {engine !== 'all' && (
            <DataState
              status="unavailable"
              title={`${ENGINES.find((item) => item.key === engine)?.label} entity view not stored`}
              message={ENGINES.find((item) => item.key === engine)?.note || 'Entity identity is engine-independent; per-engine mention detail requires the AIO tracker.'}
              requires="Per-engine snapshot"
              action={<Link to="/ai-visibility" className="btn btn-ghost">Open AI Visibility</Link>}
            />
          )}

          <div className="kpi-grid">
            <KpiCard label="Knowledge graph coverage" value={kgScore != null ? `${formatNumber(kgScore)}%` : '\u2014'} sub={kg.status === 'unavailable' ? 'No KG record' : 'Wikidata triple coverage'} icon={Network} tone="indigo" />
            <KpiCard label="Schema / sameAs" value={formatNumber(schema.schema_score)} sub="Machine-readable identity" icon={GitBranch} tone="cyan" />
            <KpiCard label="Author authority" value={formatNumber(authorScore)} sub={authorScore != null ? 'Measured by author_graph module' : 'No measured score — open module evidence'} icon={UserRound} tone="violet" />
            <KpiCard label="Verified sources" value={formatNumber(sourceUrls(kg).length)} sub="Live evidence links" icon={ShieldCheck} tone="emerald" />
          </div>

          <div className="overview-grid">
            <Card>
              <CardHeader title="Wikidata / KG audit" subtitle="Identity record, sitelinks, statements" icon={Database} />
              {kg.status === 'unavailable' ? <DataState status="unavailable" message={kg.reason || 'No verified Wikidata entity found.'} requires="Wikidata id or exact label match" /> : (
                <>
                  <p className="v-muted">{kg.executive_takeaway || kg.recommendation || 'Entity record signals collected from live sources.'}</p>
                  {kg.wikidata_id && (
                    <p>
                      <strong>Wikidata:</strong>{' '}
                      <a href={`https://www.wikidata.org/wiki/${kg.wikidata_id}`} target="_blank" rel="noreferrer">{String(kg.wikidata_id)}</a>{' '}
                      <CopyButton text={String(kg.wikidata_id)} label="Copy ID" />
                    </p>
                  )}
                  {selectedBrand.kg_mid && <p><strong>Knowledge Graph MID:</strong> {selectedBrand.kg_mid}</p>}
                  <Badge tone={kg.status === 'ok' ? 'good' : 'warn'}>{kg.status || 'unknown'}</Badge>
                  <FreshnessChip retrievedAt={retrieved} thresholdDays={settings.freshnessDays} />
                </>
              )}
            </Card>

            <Card>
              <CardHeader title="sameAs chain" subtitle="Measured identity links only" icon={GitBranch} />
              {chain.length > 0 ? (
                <ol className="identity-chain">
                  {chain.map((item) => <li key={item}>{item}</li>)}
                </ol>
              ) : (
                <DataState status="unavailable" title="No registered identity chain" message="Add a Wikidata ID and Knowledge Graph MID during intake, then run analysis to verify the sameAs chain." requires="Intake entity schema" />
              )}
              <FreshnessChip retrievedAt={retrieved} thresholdDays={settings.freshnessDays} />
            </Card>
          </div>

          <div className="overview-grid">
            <Card>
              <CardHeader title="Spokespeople & author authority" subtitle="Who represents the entity and where" icon={UserRound} />
              {people.length > 0 ? (
                <DataTable columns={['Name', 'Role', 'Measured signal', 'Status']} rows={people.slice(0, 12).map((person: any) => [
                  person.name || 'Unknown',
                  person.role || '\u2014',
                  person.score != null || person.authority != null ? formatNumber(person.score ?? person.authority) : '\u2014',
                  <Badge key={person.name} tone="info">{person.status || 'tracked'}</Badge>,
                ])} />
              ) : (
                <DataState status="unavailable" message={author.reason || 'No verified spokesperson profiles are linked to this brand.'} requires="Spokesperson profiles in intake" />
              )}
            </Card>

            <Card>
              <CardHeader title="Module evidence" subtitle="Entity, authority and consistency modules" icon={Sparkles} />
              <p className="v-muted">Open a module to inspect its source, method, retrieval time, confidence and limitations.</p>
              <div className="quick-actions">
                <Link className="quick-action" to="/modules/knowledge_graph">Knowledge graph</Link>
                <Link className="quick-action" to="/modules/author_graph">Author graph</Link>
                <Link className="quick-action" to="/modules/kg_ops">KG ops</Link>
                <Link className="quick-action" to="/modules/schema_auditor">Schema auditor</Link>
              </div>
            </Card>
          </div>
        </>
      )}
    </>
  );
}
