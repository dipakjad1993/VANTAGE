import { Server, ShieldCheck, FileCode2 } from 'lucide-react';
import { fmt, isUnavail, Block, Takeaway, Conf, Empty, linkify } from './primitives';

export default function Output3({ sections, brandName, brandDomain }: { sections: Record<string, any>; brandName?: string; brandDomain?: string }) {
  const dead = sections.dead_equity ?? {};
  const neg = sections.negative_seo ?? {};
  const gh = sections.github_citations ?? {};

  const brokenPaths = Array.isArray(dead.broken_links)
    ? [...new Set(dead.broken_links.filter((b: any) => typeof b?.url === 'string').map((b: any) => {
      try { return new URL(b.url).pathname || '/'; } catch { return ''; }
    }).filter(Boolean))].slice(0, 20)
    : [];
  const workerScript = `addEventListener('fetch', (e) => {\n  const u = new URL(e.request.url);\n  const map = {\n${brokenPaths.length > 0 ? brokenPaths.map((p) => `    '${p}': '/',  // Review manually: no verified live destination was found`).join('\n') : "    // no broken outbound links found in this run"}\n  };\n  const t = map[u.pathname];\n  if (t) return e.respondWith(Response.redirect(new URL(t, u.origin).toString(), 301));\n  return e.respondWith(fetch(e.request));\n});`;

  return (
    <div className="deliverable-group">
      <h2 className="deliverable-group-title">Output 3 · Edge-Network &amp; Technical Execution Rules <span>copy-paste payloads for DevOps</span></h2>
      <div className="deliverable-grid3">
        <Block title="Serverless Edge Redirect Payloads" icon={Server}>
          {isUnavail(dead) || !dead.broken_count ? <Empty label="Edge redirect payloads" requires={dead.requires} /> : (
            <>
              <Takeaway text={dead.executive_takeaway} />
              <p><strong>{fmt(dead.broken_count)}</strong> broken · {fmt(dead.healthy_count)} healthy · {fmt(dead.redirect_count)} redirected, of {fmt(dead.outbound_links_checked)} outbound links checked live.</p>
              {Array.isArray(dead.broken_links) && dead.broken_links.filter(Boolean).slice(0, 5).map((b: any, i: number) => (
                <p key={i} className="deliverable-linkline">→ {b.url ? linkify(String(b.url)) : '—'} <em>(HTTP {fmt(b.status)})</em></p>
              ))}
              {Array.isArray(dead.redirected_links) && dead.redirected_links.length > 0 && (
                <p className="deliverable-note">Already redirecting: {dead.redirected_links.slice(0, 3).map((r: any) => String(r.url || '')).join(', ')}</p>
              )}
              <p className="deliverable-note">Cloudflare Worker generated from the REAL broken paths above — replace each '/' target with the semantically closest live URL, then deploy:</p>
              <pre className="deliverable-code">{workerScript}</pre>
              <Conf value={dead.confidence} limitations={dead.limitations} />
            </>
          )}
        </Block>

        <Block title="Active Anti-Scrape & Canonical Shield Headers" icon={ShieldCheck}>
          {isUnavail(neg) ? <Empty label="Anti-scrape shield" requires={neg.requires} /> : (
            <>
              <Takeaway text={neg.executive_takeaway} />
              <p><strong>{fmt(neg.negative_mention_count)}</strong> pages surfaced by brand + risk-term queries{Array.isArray(neg.risk_terms) && neg.risk_terms.length > 0 ? ` (${neg.risk_terms.join(', ')})` : ''}.</p>
              {Array.isArray(neg.negative_mentions) && neg.negative_mentions.slice(0, 4).map((m: any, i: number) => (
                <p key={i} className="deliverable-linkline">{m.url ? linkify(String(m.url)) : String(m.title || '')}</p>
              ))}
              <pre className="deliverable-code">{`# Deploy at edge on scraped/param URLs\nX-Robots-Tag: noindex, nofollow\nLink: <https://${brandDomain || 'your-domain.example'}/>; rel="canonical"`}</pre>
              <Conf value={neg.confidence} limitations={neg.limitations} />
            </>
          )}
        </Block>

        <Block title="Developer Ecosystem Pull-Requests" icon={FileCode2}>
          {isUnavail(gh) || !gh.github_references ? <Empty label="GitHub attribution PRs" requires={gh.requires} /> : (
            <>
              <Takeaway text={gh.executive_takeaway} />
              <p><strong>{fmt(gh.github_references)}</strong> live GitHub/Stack Overflow/HN references.</p>
              {Array.isArray(gh.references) && gh.references.slice(0, 6).map((m: any, i: number) => (
                <div key={i} style={{ marginTop: '0.5rem' }}>
                  <p><strong>{String(m.title || '').slice(0, 90)}</strong> <em>({String(m.domain || '')})</em></p>
                  {m.snippet && <p className="deliverable-note">{String(m.snippet).slice(0, 160)}</p>}
                  <UrlLink url={m.url} />
                </div>
              ))}
              <p className="deliverable-note">Attribution markdown for PR bodies:</p>
              <pre className="deliverable-code">{`[${brandName || 'Brand'}](https://${brandDomain || 'your-domain.example'})`}</pre>
              <Conf value={gh.confidence} limitations={gh.limitations} />
            </>
          )}
        </Block>
      </div>
    </div>
  );
}

function UrlLink({ url }: { url: unknown }) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return null;
  let domain = '';
  try { domain = new URL(url).hostname.replace(/^www\./, ''); } catch { domain = url; }
  return (
    <p className="deliverable-linkline">
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-link">{domain}</a>
      {' · '}<span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', wordBreak: 'break-all' }}>{url.length > 90 ? `${url.slice(0, 90)}…` : url}</span>
    </p>
  );
}
