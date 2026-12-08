import { useEffect, useState } from 'react';
import { Gauge, Activity } from 'lucide-react';
import { fmt } from './primitives';

export function ZeroClickPanel({ brandId }: { brandId?: number | null }) {
  const [zc, setZc] = useState<any>(null);
  useEffect(() => {
    if (!brandId) return;
    let live = true;
    fetch(`/api/v1/zero-click/dashboard/${brandId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (live) setZc(d); })
      .catch(() => {});
    return () => { live = false; };
  }, [brandId]);
  if (!brandId || !zc || zc.status !== 'ok') return null;
  return (
    <div className="deliverable-block">
      <h3 className="deliverable-title"><Gauge size={16} /> Zero-click + AI-referral diagnostic</h3>
      <p className="deliverable-note" style={{ marginBottom: '0.4rem' }}>
        {zc.mode === 'proxy_serp'
          ? `Proxy CTR ${zc.ctr_proxy} (${zc.clicks_proxy}/${zc.impressions_proxy}) — ${zc.zero_click_victim ? 'LIKELY zero-click victim (<0.5% CTR rule with AIO).' : 'no strong victim signal.'}`
          : 'Keyed GSC+GA4 mode — see CTR per query + ChatGPT/Perplexity referral split in API.'}
      </p>
      <p className="deliverable-note" style={{ margin: 0 }}>
        AI referrals: {zc.ai_referrals?.status === 'unavailable' ? zc.ai_referrals.reason : 'segmented (chatgpt.com / perplexity.ai / claude.ai).'}
        {' '}Money: {zc.money?.note ?? 'attribution unavailable — connect GSC and GA4 to measure referral value.'}
      </p>
    </div>
  );
}

export function RunDelta({ brandId }: { brandId?: number | null }) {
  const [delta, setDelta] = useState<any>(null);
  useEffect(() => {
    if (!brandId) return;
    let live = true;
    fetch(`/api/v1/multi-brand/diff?brand_id=${brandId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (live) setDelta(d); })
      .catch(() => {});
    return () => { live = false; };
  }, [brandId]);
  if (!brandId || !delta || delta.status !== 'ok') return null;
  const scores = Object.entries((delta.score_deltas ?? {}) as Record<string, any>);
  const mods = Object.entries((delta.status_deltas ?? {}) as Record<string, any>);
  if (delta.note && scores.length === 0 && mods.length === 0) {
    return (
      <div className="deliverable-block">
        <h3 className="deliverable-title"><Activity size={16} /> Run-over-run delta</h3>
        <p className="deliverable-note" style={{ marginBottom: 0 }}>First recorded run — deltas appear from the second run onward (snapshots auto-saved per run).</p>
      </div>
    );
  }
  return (
    <div className="deliverable-block">
      <h3 className="deliverable-title"><Activity size={16} /> Run-over-run delta{delta.previous_snapshot ? ` · vs ${String(delta.previous_snapshot).slice(0, 19).replace('T', ' ')}` : ''}</h3>
      {scores.length > 0 && (
        <div className="table-wrap" style={{ marginTop: '0.5rem' }}>
          <table>
            <thead><tr><th>Metric</th><th>Before</th><th>After</th><th>Δ</th></tr></thead>
            <tbody>
              {scores.map(([k, v]: any) => (
                <tr key={k}>
                  <td style={{ fontWeight: 600 }}>{k.replace(/_/g, ' ')}</td>
                  <td>{fmt(v.before)}</td><td>{fmt(v.after)}</td>
                  <td style={{ fontWeight: 700, color: Number(v.delta) < 0 ? 'var(--danger)' : 'var(--success)' }}>
                    {Number(v.delta) > 0 ? '+' : ''}{fmt(v.delta)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {mods.length > 0 && (
        <p className="deliverable-note" style={{ marginBottom: 0 }}>
          Module status changes: {mods.slice(0, 8).map(([k, v]: any) => `${k} (${v.before}→${v.after})`).join(' · ')}{mods.length > 8 ? ` · +${mods.length - 8} more` : ''}
        </p>
      )}
      {scores.length === 0 && mods.length === 0 && (
        <p className="deliverable-note" style={{ marginBottom: 0 }}>No changes vs previous run — scores and module mix are stable.</p>
      )}
    </div>
  );
}
