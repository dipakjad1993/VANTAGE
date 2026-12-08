import { Link } from 'react-router-dom';
import { Plug } from 'lucide-react';
import { F, I, LINK_PROVIDER_OPTIONS, type SectionProps } from './fields';

export default function TechnicalSection({ value, set }: Pick<SectionProps, 'value' | 'set'>) {
  return (
    <section className="intake-section">
      <h3 className="intake-section-title">2 · Technical &amp; Performance APIs</h3>
      <div className="intake-grid">
        <F label="GSC credentials file" hint="Path to service-account JSON. Tracks Brand Search Volume + referral paths.">
          <I value={value.gscFile} onChange={(e) => set('gscFile', e.target.value)} placeholder="/path/to/gsc-service-account.json" />
        </F>
        <F label="GSC property" hint="Search Console property, e.g. sc-domain:example.com. Enables real branded-query volume.">
          <I value={value.gscProperty} onChange={(e) => set('gscProperty', e.target.value)} placeholder="sc-domain:example.com" />
        </F>
        <F label="GA4 property ID" hint="Multi-touch attribution + branded-query pipeline conversion.">
          <I value={value.ga4Id} onChange={(e) => set('ga4Id', e.target.value)} placeholder="384756129" />
        </F>
        <F label="Bot crawl / log API" hint="Log-file or bot-crawl endpoint. Monitors spider re-crawls after citation spikes.">
          <I value={value.botCrawlApi} onChange={(e) => set('botCrawlApi', e.target.value)} placeholder="https://…/crawl-logs or provider name" />
        </F>
      </div>
      <div className="field-hint" style={{ marginTop: '0.6rem' }}>
        Provider keys are never collected in the browser. Configure AHREFS_API_KEY, MAJESTIC_API_KEY, MOZ_ACCESS_KEY / MOZ_SECRET_KEY, GSC_CREDENTIALS_FILE and GA4_PROPERTY_ID in the server environment or encrypted vault.
      </div>
      <Link className="btn btn-ghost" to="/integrations"><Plug size={14} /> Configure providers server-side</Link>
      <div className="checkbox-group">
        <div className="checkbox-title">Link-graph providers to use for this brand (anchor distribution, velocity)</div>
        <div className="checkbox-list">
          {LINK_PROVIDER_OPTIONS.map((o) => (
            <label key={o.v} className="checkbox-item">
              <input type="checkbox" checked={value.linkProviders.includes(o.v)} onChange={() => {
                const arr = value.linkProviders;
                set('linkProviders', arr.includes(o.v) ? arr.filter((x) => x !== o.v) : [...arr, o.v]);
              }} />
              <span>{o.l}</span>
            </label>
          ))}
        </div>
      </div>
    </section>
  );
}
