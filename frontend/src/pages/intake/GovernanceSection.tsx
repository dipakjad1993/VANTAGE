import { F, I, TA, CHECKBOX_GROUPS, type SectionProps } from './fields';

export default function GovernanceSection({ value, set, toggle }: Pick<SectionProps, 'value' | 'set' | 'toggle'>) {
  return (
    <section className="intake-section">
      <h3 className="intake-section-title">4 · Governance &amp; Guardrail Parameters</h3>
      <div className="intake-grid">
        <F label="Risk tolerance" hint="Strict logic gate for what the engine may propose.">
          <select value={value.riskLevel} onChange={(e) => set('riskLevel', e.target.value)}>
            <option value="enterprise_safe">Fortune 50 Enterprise Safety — 100% white-hat Digital PR, zero paid placements</option>
            <option value="aggressive">Venture-Backed Aggressive — tactical expired-domain redirects, high-risk sponsorships</option>
          </select>
        </F>
        <F label={`Risk score: ${value.riskScore} / 100`} hint="0 = Fortune-50 safe (white-hat only) · 100 = venture aggressive. Gates expired-domain + sponsorship tactics.">
          <input type="range" min={0} max={100} value={value.riskScore} onChange={(e) => set('riskScore', Number(e.target.value))} style={{ width: '100%' }} />
        </F>
        <F label="Max outreach per day">
          <I type="number" value={value.maxOutreach} onChange={(e) => set('maxOutreach', Number(e.target.value) || 0)} />
        </F>
      </div>
      {CHECKBOX_GROUPS.filter((g) => g.key === 'tactics').map((g) => (
        <div key={g.key} className="checkbox-group">
          <div className="checkbox-title">{g.title}</div>
          <div className="checkbox-list">
            {g.options.map((o) => (
              <label key={o.v} className="checkbox-item">
                <input type="checkbox" checked={value[g.key].includes(o.v)} onChange={() => toggle(g.key, o.v)} />
                <span>{o.l}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
      <div className="intake-grid">
        <F label="Blocked domains (one per line)" hint="Off-limit media outlets / domains.">
          <TA value={value.blockedDomains} onChange={(e) => set('blockedDomains', e.target.value)} placeholder="example-spam-domain.com" />
        </F>
        <F label="Blocked topics" hint="Disallowed topics enforced before any pitch goes out.">
          <I value={value.blockedTopics} onChange={(e) => set('blockedTopics', e.target.value)} />
        </F>
      </div>
      <div className="intake-grid">
        <F label="Compliance rule name">
          <I value={value.compName} onChange={(e) => set('compName', e.target.value)} placeholder="Rule name" />
        </F>
        <F label="Compliance rule type">
          <select value={value.compType} onChange={(e) => set('compType', e.target.value)}>
            <option value="restricted_keywords">Restricted keywords</option>
            <option value="unreleased_features">Unreleased features / roadmap</option>
            <option value="forward_looking">Forward-looking statements</option>
            <option value="ftc_disclosure">FTC disclosure</option>
          </select>
        </F>
        <F label="Compliance rule content" hint="FTC/SEC guardrail checked before any automated outreach text.">
          <TA value={value.compContent} onChange={(e) => set('compContent', e.target.value)} placeholder="Comma-separated restricted terms or entities" />
        </F>
      </div>
    </section>
  );
}
