import { Brain, Network, BarChart3 } from 'lucide-react';
import { fmt, isUnavail, vectorIndexFrom, Block, Takeaway, Conf, MetricTable, Empty, linkify } from './primitives';

export default function Output1({ sections }: { sections: Record<string, any> }) {
  const llm = sections.llm_perception ?? {};
  const cons = sections.consensus ?? {};
  const vec = sections.vector_mapping ?? {};
  const sim = sections.revenue_sim ?? {};
  const avg = typeof vec.avg_cosine_similarity === 'number' ? vec.avg_cosine_similarity : null;
  const vectorIndex = vectorIndexFrom(vec);

  return (
    <div className="deliverable-group">
      <h2 className="deliverable-group-title">Output 1 · The C-Suite Executive Dashboard <span>"The Boardroom View" — one verdict, verified evidence only</span></h2>
      <div className="deliverable-grid3">
        <Block title="Share of Search (SoS) Revenue Attributor" icon={BarChart3}>
          {isUnavail(sim) ? <Empty label="SoS revenue attributor" requires={sim.requires} /> : (
            <>
              <Takeaway text={sim.executive_takeaway} />
              <MetricTable rows={[
                ['Branded-query share', <><strong>{fmt(sim.share_of_search_branded_query, '%')}</strong> of top-10 results mention the brand</>],
                ['Category-query share', fmt(sim.share_of_search_category_query, '%')],
                ['Revenue projection', sim.revenue_projection == null ? 'Not fabricated — supply a baseline' : fmt(sim.revenue_projection)],
              ]} />
              {Array.isArray(sim.branded_results) && sim.branded_results.length > 0 && (
                <>
                  <p className="deliverable-note">Branded SERP (top results):</p>
                  {sim.branded_results.slice(0, 5).map((r: any, i: number) => (
                    <p key={i} className="deliverable-linkline">{String(r.title || '').slice(0, 80)} — {r.url ? linkify(String(r.url)) : '—'}</p>
                  ))}
                </>
              )}
              {sim.revenue_projection == null ? (
                <p className="deliverable-note"><strong>Revenue projection: not fabricated.</strong> {String(sim.revenue_projection_note || 'Supply a real baseline (annual revenue or deal size) to unlock the monetary forecast.')}</p>
              ) : (
                <p><strong>Projected pipeline:</strong> {fmt(sim.revenue_projection)}</p>
              )}
              <Conf value={sim.confidence} limitations={sim.limitations} />
              {sim.sources?.length > 0 && <p className="deliverable-note">{sim.sources.length} verified SERP sources · method: {String(sim.method || '')}</p>}
            </>
          )}
        </Block>

        <Block title="LLM Citation Share-of-Voice Matrix" icon={Brain}>
          {!isUnavail(llm) ? (
            <>
              <Takeaway text={llm.executive_takeaway} />
              <p><strong>Citation rate:</strong> {fmt(llm.citation_rate, '%')} of AI-assistant answers cited verified brand sources.</p>
              <p><strong>Questions tested:</strong> {fmt(llm.answered)} of {fmt(llm.total_questions)} answered by live LLM output.</p>
              {Array.isArray(llm.llm_answers) && llm.llm_answers.length > 0 && (
                <ul className="deliverable-list">
                  {llm.llm_answers.slice(0, 5).map((a: any, i: number) => (
                    <li key={i}>{String(a.question)} — {String(a.model ?? 'model')}</li>
                  ))}
                </ul>
              )}
              <Conf value={llm.confidence} limitations={llm.limitations} />
            </>
          ) : !isUnavail(cons) ? (
            <>
              <p className="deliverable-note"><strong>LLM answers need a provider key ({String(llm.requires || 'OPENAI/ANTHROPIC/PERPLEXITY')}) — showing the live web-consensus fallback instead (no estimates).</strong></p>
              <Takeaway text={cons.executive_takeaway} />
              <p><strong>Overall web sentiment:</strong> {fmt(cons.overall_sentiment_score)} · <strong>Mentions scored:</strong> {fmt((cons.mentions || []).length)}</p>
              {cons.sentiment_distribution && (
                <p>Distribution — positive {fmt((cons.sentiment_distribution as any).positive)}, negative {fmt((cons.sentiment_distribution as any).negative)}, neutral {fmt((cons.sentiment_distribution as any).neutral)}</p>
              )}
              {!cons.sentiment_available && <p className="deliverable-note">Model-scored sentiment also needs an LLM key; counts above are live mentions, not sentiment guesses.</p>}
              <Conf value={cons.confidence} limitations={cons.limitations} />
            </>
          ) : <Empty label="LLM citation share-of-voice" requires={llm.requires} />}
        </Block>

        <Block title="Topical Vector Distance Index (0–100)" icon={Network}>
          {isUnavail(vec) ? <Empty label="Vector distance index" requires={vec.requires} /> : (
            <>
              <Takeaway text={vec.executive_takeaway} />
              <MetricTable rows={[
                ['Brand vector index', vectorIndex !== null ? <><span className="stat-strong">{vectorIndex} / 100</span> (avg cosine {fmt(avg)})</> : '—'],
                ['Corpus', `${fmt(vec.brand_texts_embedded)} brand texts vs ${fmt(vec.competitors_embedded)} competitor texts`],
                ['Method', String(vec.method || '—')],
              ]} />
              {Array.isArray(vec.competitor_distances) && vec.competitor_distances.length > 0 && (
                <ul className="deliverable-list">
                  {vec.competitor_distances.slice(0, 6).map((p: any, i: number) => (
                    <li key={i}>{String(p.competitor)} · cosine {fmt(p.cosine_similarity)} → index {typeof p.cosine_similarity === 'number' ? Math.round(p.cosine_similarity * 1000) / 10 : '—'}</li>
                  ))}
                </ul>
              )}
              <Conf value={vec.confidence} limitations={vec.limitations} />
            </>
          )}
        </Block>
      </div>
    </div>
  );
}
