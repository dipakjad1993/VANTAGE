import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Network, Database, UserRound, GitBranch, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { safeGet, formatNumber } from '../lib/http';
import { Card, CardHeader, DataState, EmptyState, KpiCard, LoadingBlock, PageHeader, Badge, DataTable } from '../components/ui';

export default function EntityGraph() {
  const { selectedBrand, selectedBrandId } = useApp();
  const [result, setResult] = useState<any>(null);
  const [profiles, setProfiles] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true;
    setLoading(true);
    Promise.all([
      safeGet<any>(`/analysis/results/${selectedBrandId}`),
      safeGet<any>(`/spokespeople/${selectedBrandId}`),
    ]).then(([r, p]) => { if (live) { setResult(r && r.status !== 'no_results' ? r : null); setProfiles(p); setLoading(false); } });
    return () => { live = false; };
  }, [selectedBrandId]);

  if (!selectedBrand) return <><PageHeader eyebrow="Entity & knowledge graph" title="Entity Graph Explorer" subtitle="Select a brand to inspect entity consensus and graph connectivity." /><EmptyState title="No brand selected" message="Register a brand to inspect Wikidata, sameAs links and author authority." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} /></>;

  const sec = result?.sections ?? {};
  const kg = sec.kg_arbitrage ?? sec.kg_ops ?? sec.knowledge_graph ?? {};
  const schema = sec.schema_auditor ?? {};
  const author = sec.author_graph ?? {};
  const people = Array.isArray(profiles?.authors) ? profiles.authors : Array.isArray(profiles) ? profiles : profiles?.spokespeople ?? [];
  const kgScore = kg.triple_coverage_pct ?? kg.score;
  const authorScore = author.authors?.length ? Math.min(100, author.authors.length * 12) : author.score;

  return (
    <>
      <PageHeader eyebrow="Entity & knowledge graph" title={<>Entity graph for <span className="gradient-text">{selectedBrand.name}</span></>} subtitle="Wikidata identity, sameAs agreement, spokespeople and author authority - with evidence attached." />
      {loading && <LoadingBlock label="Loading entity graph…" />}
      {!loading && !result && <EmptyState title="No entity data yet" message="Run a full analysis to populate Wikidata, sameAs and authority modules." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}

      {result && (
        <>
          <div className="kpi-grid">
            <KpiCard label="Knowledge graph coverage" value={kgScore != null ? `${formatNumber(kgScore)}%` : '\u2014'} sub={kg.status === 'unavailable' ? 'No KG record' : 'Wikidata triple coverage'} icon={Network} tone="indigo" />
            <KpiCard label="Schema / sameAs" value={formatNumber(schema.schema_score)} sub="Machine-readable identity" icon={GitBranch} tone="cyan" />
            <KpiCard label="Author authority" value={formatNumber(authorScore)} sub="E-E-A-T author entities" icon={UserRound} tone="violet" />
            <KpiCard label="Verified sources" value={formatNumber((kg.sources || []).length)} sub="Live evidence links" icon={ShieldCheck} tone="emerald" />
          </div>

          <div className="overview-grid">
            <Card>
              <CardHeader title="Wikidata / KG audit" subtitle="Identity record, sitelinks, statements" icon={Database} />
              {kg.status === 'unavailable' ? <DataState status="unavailable" message={kg.reason || 'No verified Wikidata entity found.'} requires="Wikidata id or exact label match" /> : (
                <>
                  <p className="v-muted">{kg.executive_takeaway || kg.recommendation || 'Entity record signals collected from live sources.'}</p>
                  {kg.wikidata_id && <p><strong>Wikidata:</strong> <a href={`https://www.wikidata.org/wiki/${kg.wikidata_id}`} target="_blank" rel="noreferrer">{String(kg.wikidata_id)}</a></p>}
                  {selectedBrand.wikidata_id && <p><strong>Registered id:</strong> {selectedBrand.wikidata_id}</p>}
                  {selectedBrand.kg_mid && <p><strong>Knowledge Graph MID:</strong> {selectedBrand.kg_mid}</p>}
                  <Badge tone={kg.status === 'ok' ? 'good' : 'warn'}>{kg.status || 'unknown'}</Badge>
                </>
              )}
            </Card>

            <Card>
              <CardHeader title="Spokespeople & author authority" subtitle="Who represents the entity and where" icon={UserRound} />
              {people.length > 0 ? (
                <DataTable columns={['Name', 'Role', 'Signals', 'Status']} rows={people.slice(0, 12).map((p: any) => [
                  p.name || 'Unknown',
                  p.role || '—',
                  formatNumber(p.score ?? p.authority ?? p.followers),
                  <Badge key={p.name} tone="info">{p.status || 'tracked'}</Badge>,
                ])} />
              ) : (
                <DataState status="unavailable" message={author.reason || 'No verified spokesperson profiles are linked to this brand.'} requires="Spokesperson profiles in intake" />
              )}
            </Card>
          </div>

          <Card>
            <CardHeader title="Module evidence" subtitle="Entity, authority and consistency modules" icon={Network} />
            <div className="quick-actions">
              {['wikidata', 'sameas', 'entity', 'author', 'spokesperson', 'kg'].map((key) => (
                <Link key={key} className="quick-action" to={`/modules?q=${key}`}>Inspect {key} modules</Link>
              ))}
            </div>
          </Card>
        </>
      )}
    </>
  );
}
