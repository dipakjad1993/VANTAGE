import { F, I, TA, type SectionProps } from './fields';

export default function CoreEntitySection({ value, set, setSpoke }: Pick<SectionProps, 'value' | 'set' | 'setSpoke'>) {
  return (
    <section className="intake-section">
      <h3 className="intake-section-title">1 · Core Entity &amp; Brand Schema Data</h3>
      <div className="intake-grid">
        <F label="Brand name">
          <I value={value.name} onChange={(e) => set('name', e.target.value)} placeholder="Your organisation name" />
        </F>
        <F label="Brand domain">
          <I value={value.domain} onChange={(e) => set('domain', e.target.value)} placeholder="your-domain.com" />
        </F>
        <F label="Description" hint="Used for entity resolution across knowledge graphs.">
          <I value={value.description} onChange={(e) => set('description', e.target.value)} placeholder="What the brand does, in one sentence" />
        </F>
        <F label="Official messaging" hint="Official positioning/messaging rendered as semantic vectors.">
          <TA value={value.officialMessaging} onChange={(e) => set('officialMessaging', e.target.value)} placeholder="Official brand positioning, value props, message house…" />
        </F>
        <F label="Topical taxonomy" hint="Comma-separated topic pillars the brand owns.">
          <I value={value.taxonomy} onChange={(e) => set('taxonomy', e.target.value)} placeholder="semantic seo, topical authority, digital pr" />
        </F>
        <F label="Primary product categories">
          <I value={value.categories} onChange={(e) => set('categories', e.target.value)} placeholder="marketing, seo software" />
        </F>
        <F label="Seed keywords" hint="Seed set used to seed LLM/search entity probes.">
          <TA value={value.keywords} onChange={(e) => set('keywords', e.target.value)} placeholder="semantic seo, topical authority, ai search, …" />
        </F>
      </div>

      <h4 className="intake-subtitle">Knowledge Graph identifiers</h4>
      <div className="intake-grid">
        <F label="Google KG MID">
          <I value={value.kgMid} onChange={(e) => set('kgMid', e.target.value)} placeholder="/m/0xxxxxx" />
        </F>
        <F label="Wikidata ID">
          <I value={value.wikidataId} onChange={(e) => set('wikidataId', e.target.value)} placeholder="Q1954843" />
        </F>
        <F label="Crunchbase entity">
          <I value={value.crunchbaseId} onChange={(e) => set('crunchbaseId', e.target.value)} placeholder="your-company-slug" />
        </F>
        <F label="Wikipedia URL">
          <I value={value.wikipediaUrl} onChange={(e) => set('wikipediaUrl', e.target.value)} placeholder="https://en.wikipedia.org/wiki/…" />
        </F>
      </div>

      <h4 className="intake-subtitle">Spokesperson matrix</h4>
      {value.spokes.map((s, i) => (
        <div key={i} className="spoke-card">
          <div className="intake-grid">
            <F label="Full name">
              <I value={s.name} onChange={(e) => setSpoke(i, 'name', e.target.value)} placeholder="Real person — no fictional people" />
            </F>
            <F label="Title">
              <I value={s.title} onChange={(e) => setSpoke(i, 'title', e.target.value)} placeholder="CTO" />
            </F>
            <F label="Credentials" hint="Degrees, certs, awards used for expert-consensus pitches.">
              <I value={s.credentials} onChange={(e) => setSpoke(i, 'credentials', e.target.value)} placeholder="PhD, CISSP…" />
            </F>
            <F label="Expertise areas">
              <I value={s.expertise} onChange={(e) => setSpoke(i, 'expertise', e.target.value)} placeholder="zero trust, cloud security" />
            </F>
            <F label="LinkedIn">
              <I value={s.linkedin} onChange={(e) => setSpoke(i, 'linkedin', e.target.value)} placeholder="https://linkedin.com/in/…" />
            </F>
            <F label="X / Twitter">
              <I value={s.twitter} onChange={(e) => setSpoke(i, 'twitter', e.target.value)} placeholder="@handle" />
            </F>
          </div>
          <F label="Biography">
            <TA value={s.bio} onChange={(e) => setSpoke(i, 'bio', e.target.value)} placeholder="Real, verifiable bio." />
          </F>
          <F label="Quote repository" hint="Verbatim quotes available for placement. No invented quotes.">
            <TA value={s.quotes} onChange={(e) => setSpoke(i, 'quotes', e.target.value)} placeholder="Each real quote on its own line" />
          </F>
          <div className="intake-grid">
            <F label="KG MID (executive)" hint="Google Knowledge Graph ID for this person, if known.">
              <I value={s.kgMid} onChange={(e) => setSpoke(i, 'kgMid', e.target.value)} placeholder="kg:/m/…" />
            </F>
            <F label="Wikidata ID (executive)">
              <I value={s.wikidataId} onChange={(e) => setSpoke(i, 'wikidataId', e.target.value)} placeholder="Q…" />
            </F>
            <F label="Department">
              <I value={s.department} onChange={(e) => setSpoke(i, 'department', e.target.value)} placeholder="Engineering, Research…" />
            </F>
            <F label="Subject-matter expert">
              <label className="checkbox-item">
                <input type="checkbox" checked={!!s.isSme} onChange={(e) => setSpoke(i, 'isSme', e.target.checked)} />
                <span>SME — prioritize for expert-consensus pitches</span>
              </label>
            </F>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-b"
        onClick={() => set('spokes', [...value.spokes, { name: '', title: '', bio: '', credentials: '', expertise: '', linkedin: '', twitter: '', quotes: '', kgMid: '', wikidataId: '', isSme: false, department: '' }])}
      >
        + Add spokesperson
      </button>

      <h4 className="intake-subtitle">Competitor entities</h4>
      {value.competitors.map((c, i) => (
        <div key={i} className="intake-grid" style={{ marginBottom: '0.75rem' }}>
          <F label="Competitor name">
            <I value={c.name} onChange={(e) => {
              const list = value.competitors.map((x, j) => (j === i ? { ...x, name: e.target.value } : x));
              set('competitors', list);
            }} placeholder="Competitor name" />
          </F>
          <F label="Domain">
            <I value={c.domain} onChange={(e) => {
              const list = value.competitors.map((x, j) => (j === i ? { ...x, domain: e.target.value } : x));
              set('competitors', list);
            }} placeholder="competitor.com" />
          </F>
          <F label="Wikidata ID">
            <I value={c.wikidata_id} onChange={(e) => {
              const list = value.competitors.map((x, j) => (j === i ? { ...x, wikidata_id: e.target.value } : x));
              set('competitors', list);
            }} placeholder="Q28091265" />
          </F>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-b"
        onClick={() => set('competitors', [...value.competitors, { name: '', domain: '', wikidata_id: '' }])}
      >
        + Add competitor
      </button>
    </section>
  );
}
