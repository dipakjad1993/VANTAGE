import { Database, Globe, Handshake } from 'lucide-react';
import { fmt, isUnavail, Block, Takeaway, Conf, Empty, linkify, UrlLine } from './primitives';

export default function Output5({ sections, brandName, brandDomain }: { sections: Record<string, any>; brandName?: string; brandDomain?: string }) {
  const kg = sections.kg_arbitrage ?? {};
  const hreflang = sections.hreflang ?? {};
  const schema = sections.schema_auditor ?? {};
  const aeo = sections.aeo ?? {};

  const manifest = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: brandName || '',
    url: brandDomain ? `https://${brandDomain}` : '',
    identifier: kg.wikidata_id || undefined,
  };

  return (
    <div className="deliverable-group">
      <h2 className="deliverable-group-title">Output 5 · Global Entity &amp; Knowledge Graph Blueprint <span>for the entity owner</span></h2>
      <div className="deliverable-grid3">
        <Block title="Wikidata & Triple Gap Report" icon={Database}>
          {isUnavail(kg) ? <Empty label="Wikidata triple gaps" requires={kg.requires} /> : (
            <>
              <Takeaway text={kg.executive_takeaway} />
              <p><strong>Triple coverage:</strong> {fmt(kg.triple_coverage_pct, '%')} · <strong>{String(kg.wikidata_label || '')}</strong> (<a className="inline-link" href={`https://www.wikidata.org/wiki/${String(kg.wikidata_id || '')}`} target="_blank" rel="noopener noreferrer">{String(kg.wikidata_id || '')}</a>) · sitelinks {fmt((kg.sitelinks || {}).count)} ({Array.isArray((kg.sitelinks || {}).languages) ? (kg.sitelinks.languages as string[]).join(', ') : ''})</p>
              {kg.wikipedia_url && <UrlLine url={kg.wikipedia_url} />}
              {kg.present_triples && (
                <p className="deliverable-note">Present: {Object.entries(kg.present_triples).slice(0, 6).map(([k, v]: any) => `${String(v.label || k)}`).join(' · ')}</p>
              )}
              {Array.isArray(kg.missing_triples) && kg.missing_triples.length > 0 && (
                <ul className="deliverable-list">
                  {kg.missing_triples.slice(0, 6).map((t: any, i: number) => (
                    <li key={i}>Missing: <strong>{String(t.property ?? '')}</strong> · {String(t.label ?? '')} — needs a cited Wikidata edit</li>
                  ))}
                </ul>
              )}
              {Array.isArray(kg.competitor_monitor) && kg.competitor_monitor.length > 0 && (
                <ul className="deliverable-list">
                  {kg.competitor_monitor.slice(0, 5).map((c: any, i: number) => (
                    <li key={i}>{String(c.name)} ({String(c.domain)}) · {String(c.wikidata_id)}</li>
                  ))}
                </ul>
              )}
              <Conf value={kg.confidence} limitations={kg.limitations} />
            </>
          )}
        </Block>

        <Block title="Multi-Regional Hreflang Equity Balancer" icon={Globe}>
          {isUnavail(hreflang) ? <Empty label="Hreflang equity balancer" requires={hreflang.requires} /> : (
            <>
              <Takeaway text={hreflang.executive_takeaway} />
              <p><strong>Hreflang tags:</strong> {fmt((hreflang.hreflang_tags || []).length)} · <strong>Cannibalization risk:</strong> {fmt(hreflang.cannibalization_risk)} · <strong>Readiness:</strong> {fmt(hreflang.international_readiness_score)}</p>
              {Array.isArray(hreflang.international_versions) && hreflang.international_versions.length > 0 && (
                <ul className="deliverable-list">{hreflang.international_versions.slice(0, 6).map((x: any, i: number) => <li key={i}>{linkify(String(x))}</li>)}</ul>
              )}
              {Array.isArray(hreflang.international_links) && hreflang.international_links.length > 0 && (
                <ul className="deliverable-list">{hreflang.international_links.slice(0, 6).map((x: any, i: number) => <li key={i}>{linkify(String(x))}</li>)}</ul>
              )}
              {(!hreflang.international_versions || hreflang.international_versions.length === 0) && (!hreflang.international_links || hreflang.international_links.length === 0) && (
                <p className="deliverable-note">No international versions detected on the live crawl — single-locale footprint.</p>
              )}
              <Conf value={hreflang.confidence} limitations={hreflang.limitations} />
            </>
          )}
        </Block>

        <Block title="Machine-to-Machine (AEO) Protocol Manifest" icon={Handshake}>
          {isUnavail(schema) && isUnavail(aeo) ? <Empty label="AEO protocol manifests" /> : (
            <>
              <Takeaway text={aeo.executive_takeaway || schema.executive_takeaway} />
              <p><strong>Schema score:</strong> {fmt(schema.schema_score)} (JSON-LD {fmt(schema.jsonld_count)} · OG {fmt(schema.opengraph_count)} · Twitter {fmt(schema.twitter_card_count)}) · <strong>AEO score:</strong> {fmt(aeo.aeo_score)}</p>
              <p className="deliverable-note">Probes — llms.txt {String(aeo.llms_txt ?? '—')} · robots {String(aeo.robots_txt ?? '—')} · sitemap {String(aeo.sitemap ?? '—')} · AI plugin {String(aeo.ai_plugin_json ?? '—')}</p>
              {Array.isArray(schema.machine_readable_endpoints) && schema.machine_readable_endpoints.length > 0 && (
                <ul className="deliverable-list">
                  {schema.machine_readable_endpoints.slice(0, 6).map((e: any, i: number) => (
                    <li key={i}>{String(e.path)} → HTTP {fmt(e.status)} <em>({String(e.content_type || '')})</em></li>
                  ))}
                </ul>
              )}
              <p className="deliverable-note">Drop-in JSON-LD manifest (real brand fields only):</p>
              <pre className="deliverable-code">{JSON.stringify(manifest, null, 2)}</pre>
              <Conf value={aeo.confidence ?? schema.confidence} limitations={aeo.limitations || schema.limitations} />
            </>
          )}
        </Block>
      </div>
    </div>
  );
}
