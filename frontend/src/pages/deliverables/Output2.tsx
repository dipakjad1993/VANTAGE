import { PenTool, Link2, Mic } from 'lucide-react';
import { fmt, isUnavail, Block, Takeaway, Conf, Empty, UrlLine } from './primitives';

export default function Output2({ sections }: { sections: Record<string, any> }) {
  const unlinked = sections.unlinked_citations ?? {};
  const podcast = sections.podcast_video ?? {};
  const pr = sections.pr_hooks ?? {};

  return (
    <div className="deliverable-group">
      <h2 className="deliverable-group-title">Output 2 · Human-in-the-Loop Action &amp; Outreach Queues <span>co-pilot, never auto-blast</span></h2>
      <div className="deliverable-grid3">
        <Block title="Predictive PR & Data-Hook Pitches" icon={PenTool}>
          {isUnavail(pr) || !pr.hook_count ? <Empty label="PR data-hook pitches" requires={pr.requires} /> : (
            <>
              <Takeaway text={pr.executive_takeaway} />
              <p><strong>{fmt(pr.hook_count)}</strong> hooks from <strong>{fmt(pr.total_articles_scanned)}</strong> last-14-days articles ({fmt(pr.brand_mentions_in_news)} brand mentions).</p>
              {Array.isArray(pr.hooks) && pr.hooks.slice(0, 8).map((h: any, i: number) => (
                <div key={i} style={{ marginTop: '0.7rem', paddingTop: '0.7rem', borderTop: '1px dashed var(--border-color)' }}>
                  <p><strong>{String(h.title ?? '')}</strong></p>
                  {h.angle && <p className="deliverable-note">{String(h.angle)}</p>}
                  {h.target_outlet && <p className="deliverable-note">Target: {String(h.target_outlet)}{h.verified ? ' · verified outlet' : ''}</p>}
                  {h.source_url && <UrlLine url={h.source_url} />}
                  {Array.isArray(h.source_articles) && h.source_articles.slice(0, 3).map((u: any, j: number) => <UrlLine key={j} url={u} />)}
                </div>
              ))}
              <Conf value={pr.confidence} limitations={pr.limitations} />
            </>
          )}
        </Block>

        <Block title="Unlinked Mention & Citation Conversion Deck" icon={Link2}>
          {isUnavail(unlinked) || !unlinked.total_mentions_found ? <Empty label="Unlinked mention deck" requires={unlinked.requires} /> : (
            <>
              <Takeaway text={unlinked.executive_takeaway} />
              <p><strong>{fmt(unlinked.unlinked_count)}</strong> unlinked of {fmt(unlinked.examined)} examined ({fmt(unlinked.linked_count)} already linked · conversion {fmt(unlinked.conversion_rate, '%')}).</p>
              {Array.isArray(unlinked.mentions) && unlinked.mentions.filter((m: any) => m.links_to_brand === false).slice(0, 8).map((m: any, i: number) => (
                <div key={i} style={{ marginTop: '0.6rem', paddingTop: '0.6rem', borderTop: '1px dashed var(--border-color)' }}>
                  <p><strong>{String(m.title || m.domain || '')}</strong> <em>({String(m.domain || '')})</em></p>
                  {m.snippet && <p className="deliverable-note">{String(m.snippet).slice(0, 220)}</p>}
                  <UrlLine url={m.url} extra={typeof m.relevance_score === 'number' ? <em> · relevance {m.relevance_score}</em> : undefined} />
                </div>
              ))}
              <Conf value={unlinked.confidence} limitations={unlinked.limitations} />
            </>
          )}
        </Block>

        <Block title="Podcast & Video Transcript Pitch Packs" icon={Mic}>
          {isUnavail(podcast) || !podcast.opportunity_count ? <Empty label="Podcast pitch packs" requires={podcast.requires} /> : (
            <>
              <Takeaway text={podcast.executive_takeaway} />
              <p><strong>{fmt(podcast.opportunity_count)}</strong> real pages across {fmt(podcast.unique_platforms)} platform(s){Array.isArray(podcast.platforms) && podcast.platforms.length > 0 ? `: ${podcast.platforms.join(', ')}` : ''}.</p>
              {Array.isArray(podcast.mentions) && podcast.mentions.slice(0, 8).map((m: any, i: number) => (
                <div key={i} style={{ marginTop: '0.6rem', paddingTop: '0.6rem', borderTop: '1px dashed var(--border-color)' }}>
                  <p><strong>{String(m.title || '').slice(0, 100)}</strong></p>
                  {m.snippet && <p className="deliverable-note">{String(m.snippet).slice(0, 160)}</p>}
                  <UrlLine url={m.url} />
                </div>
              ))}
              <Conf value={podcast.confidence} limitations={podcast.limitations} />
            </>
          )}
        </Block>
      </div>
    </div>
  );
}
