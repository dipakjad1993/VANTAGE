import { Hash, Gauge, Fingerprint, Bug } from 'lucide-react';
import { fmt, isUnavail, Block, Takeaway, Conf, MetricTable, Empty, linkify } from './primitives';

export default function Output4({ sections }: { sections: Record<string, any> }) {
  const anchor = sections.anchor_entropy ?? {};
  const ftc = sections.ftc_compliance ?? {};
  const pbn = sections.pbn_detector ?? {};
  const rag = sections.rag_repair ?? {};
  const ragd = sections.rag_defense ?? {};

  return (
    <div className="deliverable-group">
      <h2 className="deliverable-group-title">Output 4 · Algorithmic Defense &amp; Compliance Risk Register <span>disclosure, link-risk and citation-integrity review</span></h2>
      <div className="deliverable-grid3">
        <Block title="Neural Anchor Entropy Radar" icon={Hash}>
          {isUnavail(anchor) ? <Empty label="Anchor entropy radar" requires={anchor.requires} /> : (
            <>
              <Takeaway text={anchor.executive_takeaway} />
              <MetricTable rows={[
                ['Normalized entropy', <>{fmt(anchor.normalized_entropy)} <span style={{ color: 'var(--text-muted)' }}>(1.0 = fully natural · raw {fmt(anchor.entropy)})</span></>],
                ['Anchor pool', `${fmt(anchor.unique_anchors)} unique of ${fmt(anchor.total_anchors)}`],
                ['Branded share', fmt(anchor.branded_pct, '%')],
              ]} />
              {Array.isArray(anchor.top_anchors) && anchor.top_anchors.length > 0 && (
                <ul className="deliverable-list">
                  {anchor.top_anchors.slice(0, 8).map((a: any, i: number) => (
                    <li key={i}>"{String(a.anchor || '').slice(0, 70)}" × {fmt(a.count)}</li>
                  ))}
                </ul>
              )}
              <Conf value={anchor.confidence} limitations={anchor.limitations} />
            </>
          )}
        </Block>

        <Block title="FTC & Sponsored-Link Compliance Alerts" icon={Gauge}>
          {isUnavail(ftc) ? <Empty label="FTC compliance alerts" requires={ftc.requires} /> : (
            <>
              <Takeaway text={ftc.executive_takeaway} />
              <MetricTable rows={[
                ['Sponsored items found', fmt(ftc.total_sponsored_content)],
                ['Open compliance issues', fmt(ftc.total_compliance_issues)],
                ['FTC safety score', fmt(ftc.ftc_score)],
              ]} />
              {Array.isArray(ftc.sponsored_mentions) && ftc.sponsored_mentions.slice(0, 6).map((m: any, i: number) => (
                <p key={i} className="deliverable-linkline">
                  {String(m.title || m.domain || '').slice(0, 80)} — disclosure: <strong>{m.has_disclosure ? 'yes' : 'MISSING'}</strong>
                  <br />{m.url ? linkify(String(m.url)) : null}
                </p>
              ))}
              {Array.isArray(ftc.compliance_issues) && ftc.compliance_issues.length > 0 ? (
                <ul className="deliverable-list">
                  {ftc.compliance_issues.slice(0, 8).map((x: any, i: number) => (
                    <li key={i}>{linkify(String(x.url ?? x))}</li>
                  ))}
                </ul>
              ) : (
                <p className="deliverable-note"><strong>Zero open compliance issues</strong> in the live window — that is a measured result, not an assumption.</p>
              )}
              <Conf value={ftc.confidence} limitations={ftc.limitations} />
            </>
          )}
        </Block>

        <Block title="Synthetic Network & PBN Red-Flags" icon={Fingerprint}>
          {isUnavail(pbn) ? <Empty label="PBN forensic red-flags" requires={pbn.requires} /> : (
            <>
              <Takeaway text={pbn.executive_takeaway} />
              <p><strong>{fmt(pbn.suspicious_count)}</strong> suspicious of {fmt(pbn.total_backlinks)} backlinks (sponsored {fmt(pbn.sponsored_count)} · UGC {fmt(pbn.ugc_count)} · generic anchors {fmt(pbn.generic_anchor_count)}).</p>
              {pbn.registration_footprint && (
                <p className="deliverable-note">RDAP: {String(pbn.registration_footprint.registrar || '')} · registered {String(pbn.registration_footprint.registered || pbn.registration_footprint.created || '')} · age {fmt(pbn.registration_footprint.domain_age_years)}y · expiry {String(pbn.registration_footprint.expiration || '')}</p>
              )}
              {Array.isArray(pbn.repeated_source_domains) && pbn.repeated_source_domains.length > 0 && (
                <p className="deliverable-note">Repeated source domains: {pbn.repeated_source_domains.slice(0, 6).join(', ')}</p>
              )}
              <Conf value={pbn.confidence} limitations={pbn.limitations} />
            </>
          )}
        </Block>

        <Block title="RAG Hallucination & Cache-Purge Alerts" icon={Bug}>
          {!isUnavail(rag) ? (
            <>
              <Takeaway text={rag.executive_takeaway} />
              <p><strong>{fmt((rag as any).hallucination_count)}</strong> of {fmt((rag as any).tests_run)} LLM answers failed brand verification ({fmt((rag as any).hallucination_rate, '%')}).</p>
              {Array.isArray((rag as any).tests) && (rag as any).tests.filter((t: any) => t.likely_hallucination).slice(0, 5).map((t: any, i: number) => (
                <p key={i} className="deliverable-linkline">Q: {String(t.question)}</p>
              ))}
              <Conf value={rag.confidence} limitations={rag.limitations} />
            </>
          ) : !isUnavail(ragd) ? (
            <>
              <p className="deliverable-note"><strong>LLM-answer testing needs a provider key ({String(rag.requires || 'OPENAI/ANTHROPIC/PERPLEXITY')}) — showing the live RAG-cache freshness probe instead.</strong></p>
              <Takeaway text={ragd.executive_takeaway} />
              <p><strong>Freshness:</strong> {fmt(ragd.freshness_rate, '%')} · <strong>Stale caches:</strong> {fmt(ragd.stale_caches_detected)} of {fmt(ragd.total_results_checked)} results checked.</p>
              {Array.isArray(ragd.stale_indicators_used) && <p className="deliverable-note">Stale signals scanned: {ragd.stale_indicators_used.slice(0, 8).join(', ')}</p>}
              <Conf value={ragd.confidence} limitations={ragd.limitations} />
            </>
          ) : <Empty label="RAG hallucination alerts" requires={rag.requires} />}
        </Block>
      </div>
    </div>
  );
}
