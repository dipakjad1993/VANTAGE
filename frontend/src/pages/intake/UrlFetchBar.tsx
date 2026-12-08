import { useState } from 'react';
import { Globe2, Loader2, Sparkles, CheckCircle2, XCircle } from 'lucide-react';
import type { IntakeState, Spokesperson } from './types';

export default function UrlFetchBar({ value, onChange }: { value: IntakeState; onChange: (v: IntakeState) => void }) {
  const [urlInput, setUrlInput] = useState('');
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [fetchInfo, setFetchInfo] = useState('');

  const handleUrlFetch = async () => {
    const url = urlInput.trim();
    if (!url) {
      setFetchError('Paste your website URL or any live article/blog URL first.');
      return;
    }
    setFetching(true);
    setFetchError('');
    setFetchInfo('');
    try {
      const res = await fetch('/api/v1/scraper/scrape-website', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((json.detail as string) || `Auto-fetch failed (${res.status})`);
      const d = json ?? {};
      const domain = String(d.domain || '').replace(/^www\./, '');
      // Prefer flattened frontend-ready candidates; fall back to raw execs / spokesperson.
      const candPool: Array<any> =
        Array.isArray(d.spokesperson_candidates) && d.spokesperson_candidates.length ? d.spokesperson_candidates
          : Array.isArray(d.all_executives) && d.all_executives.length ? d.all_executives
          : d.spokesperson && d.spokesperson.name ? [d.spokesperson] : [];
      const flatStr = (v: any): string => {
        if (typeof v === 'string') return v;
        if (Array.isArray(v)) return v.map((x: any) => (typeof x === 'string' ? x : String(x?.text || ''))).filter(Boolean).join('; ');
        return '';
      };
      const flatLines = (v: any): string => {
        if (typeof v === 'string') return v;
        if (Array.isArray(v)) return v.map((x: any) => (typeof x === 'string' ? x : String(x?.text || ''))).filter(Boolean).join('\n');
        return '';
      };
      const brandQuotes: string[] = Array.isArray(d.quote_repository) ? d.quote_repository.map(String).filter(Boolean)
        : Array.isArray(d.brand_quotes) ? d.brand_quotes.map((q: any) => String(q?.text || q || '')).filter(Boolean) : [];
      const competitors = Array.isArray(d.competitors)
        ? d.competitors.map((c: any) => ({ name: String(c?.name || ''), domain: String(c?.domain || ''), wikidata_id: String(c?.wikidata_id || '') }))
        : [{ name: '', domain: '', wikidata_id: '' }];
      const keywords = Array.isArray(d.keywords) ? d.keywords.map(String) : [];
      const seedKeywords = Array.isArray(d.seed_keywords) ? d.seed_keywords.map(String) : keywords;
      const taxonomy = Array.isArray(d.topical_taxonomy) ? d.topical_taxonomy.map(String) : [];
      const roleOnlyNames = new Set(['senior correspondent', 'correspondent', 'editor', 'reporter', 'author', 'contributor', 'writer', 'anchor', 'producer', 'staff']);
      const mappedSpokes: Spokesperson[] = candPool.slice(0, 12).map((e: any, idx: number) => ({
        name: String(e.name || ''),
        title: String(e.title || ''),
        bio: String(e.bio || ''),
        credentials: flatStr(e.credentials),
        expertise: flatStr(e.expertise),
        linkedin: String(e.linkedin || e.social_links?.linkedin || ''),
        twitter: String(e.twitter || e.social_links?.twitter || ''),
        quotes: flatLines(e.quotes) || (idx === 0 ? brandQuotes.slice(0, 4).join('\n') : ''),
        kgMid: String(e.kg_mid || e.kgMid || ''),
        wikidataId: String(e.wikidata_id || e.wikidataId || ''),
        isSme: Boolean((e as any).is_sme || (e as any).isSme),
        department: String((e as any).department || ''),
      })).filter((s: any) => s.name && !roleOnlyNames.has(s.name.trim().toLowerCase()) && s.name.trim().toLowerCase() !== s.title.trim().toLowerCase());
      // Technical API auto-suggest: GSC property is derivable, others stay empty (private keys — never invented)
      const autoGsc = domain ? `sc-domain:${domain}` : value.gscProperty;
      onChange({
        ...value,
        name: String(d.name || value.name),
        domain: domain || value.domain,
        description: String(d.description || d.wikidata_description || value.description),
        officialMessaging: String(d.official_messaging || value.officialMessaging),
        kgMid: String(d.kg_mid || value.kgMid),
        wikidataId: String(d.wikidata_id || value.wikidataId),
        crunchbaseId: String(d.crunchbase_id || value.crunchbaseId),
        wikipediaUrl: String(d.wikipedia_url || value.wikipediaUrl),
        taxonomy: (taxonomy.length ? taxonomy : seedKeywords).slice(0, 10).join(', ') || value.taxonomy,
        categories: String(d.category || value.categories),
        keywords: seedKeywords.join(', ') || value.keywords,
        spokes: mappedSpokes.length > 0 ? mappedSpokes : value.spokes,
        competitors: competitors.length > 0 ? competitors : value.competitors,
        gscProperty: autoGsc || value.gscProperty,
      });
      const v: any = d.verification ?? {};
      const ds: any = d.data_sources ?? {};
      const filled = [
        d.name ? 'brand name' : null,
        domain ? 'domain' : null,
        d.description || d.wikidata_description ? 'description' : null,
        d.official_messaging ? 'official messaging' : null,
        d.wikidata_id ? `wikidata ID (${v.wikidata_source ? 'site-verified' : 'best-match'})` : null,
        d.founded_year ? `founded ${d.founded_year}` : null,
        seedKeywords.length ? `${seedKeywords.length} seed keywords` : null,
        taxonomy.length ? `${taxonomy.length} topical pillars` : null,
        mappedSpokes.length ? `${mappedSpokes.length} spokespeople (${(v.executives_sources || []).join(', ') || 'verified sources'})` : null,
        !mappedSpokes.length ? 'spokespeople: none verified — add real people manually (never invented)' : null,
        brandQuotes.length ? `${brandQuotes.length} verbatim brand quotes with page URLs` : null,
        ds.bylines_found ? 'article bylines detected' : null,
        competitors.length ? `${competitors.length} competitors (${v.competitors_verified ?? 0} domain-verified)` : null,
      ].filter(Boolean);
      const note = typeof d.spokesperson_note === 'string' && d.spokesperson_note ? ` ${d.spokesperson_note}` : '';
      setFetchInfo(
        `Auto-researched ${String(d.pages_crawled || 0)} live pages from ${domain || url}. Pre-filled: ${filled.join(', ') || 'basic identity'}.${note} Every field below stays fully editable.`
      );
    } catch (err) {
      setFetchError((err as Error).message || 'Auto-fetch failed. Please fill the fields manually.');
    } finally {
      setFetching(false);
    }
  };

  return (
    <div className="url-fetch-bar">
      <div className="url-fetch-icon"><Globe2 size={18} /></div>
      <div className="url-fetch-main">
        <div className="url-fetch-label">Paste any live URL — your website home page OR a blog article — and let the tool crawl &amp; auto-fill every field</div>
        <div className="url-fetch-row">
          <input
            className="url-fetch-input"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleUrlFetch(); }}
            placeholder="https://yourbrand.com  ·  https://yourbrand.com/blog/some-article"
            disabled={fetching}
          />
          <button type="button" className="btn btn-primary url-fetch-btn" onClick={handleUrlFetch} disabled={fetching}>
            {fetching ? <><Loader2 size={16} className="animate-spin" /> Fetching…</> : <><Sparkles size={16} /> Fetch &amp; Auto-Fill</>}
          </button>
        </div>
        <div className="url-fetch-hint">
          Deep-crawls the site (home, about, team, blog, contact + sitemap-linked pages), resolves Wikipedia/Wikidata,
          discovers executives, competitors, keywords, socials and categories — then fills the intake below. Prefer manual entry? Just type in the fields directly.
        </div>
        {fetching && <div className="url-fetch-status"><Loader2 size={13} className="animate-spin" /> Crawling live pages &amp; resolving entity data…</div>}
        {fetchInfo && <div className="url-fetch-status ok"><CheckCircle2 size={13} /> {fetchInfo}</div>}
        {fetchError && <div className="url-fetch-status err"><XCircle size={13} /> {fetchError}</div>}
      </div>
    </div>
  );
}
