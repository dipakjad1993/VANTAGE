import React from 'react';
import {
  BarChart3, ShieldAlert, Download, Loader2, FileText, FileCode2,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';

export interface DeliverableProps {
  summary: Record<string, any>;
  sections: Record<string, any>;
  brandId?: number | null;
  brandName?: string;
  brandDomain?: string;
}

export function fmt(v: unknown, unit = ''): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'number') return `${v % 1 === 0 ? v.toLocaleString() : v.toFixed(2)}${unit}`;
  return String(v);
}

export function isUnavail(section: any): boolean {
  return section?.status === 'unavailable' || section?.data_status === 'unavailable';
}

export function vectorIndexFrom(vec: any): number | null {
  const avg = typeof vec?.avg_cosine_similarity === 'number' ? vec.avg_cosine_similarity : null;
  return avg !== null ? Math.round(avg * 1000) / 10 : null;
}

export function Empty({ label, requires }: { label: string; requires?: string }) {
  return (
    <div className="deliverable-empty">
      <ShieldAlert size={14} />
      <span>{label} — no verified data was produced{requires ? ` (${requires} not configured)` : ''}. No numbers are fabricated.</span>
    </div>
  );
}

export function Block({ title, icon: Icon, children }: { title: string; icon: React.ComponentType<{ size?: number | string }>; children: React.ReactNode }) {
  return (
    <section className="deliverable-block">
      <h3 className="deliverable-title"><Icon size={16} /> {title}</h3>
      {children}
    </section>
  );
}

export function Takeaway({ text }: { text?: unknown }) {
  if (!text) return null;
  return <p className="deliverable-note" style={{ borderLeft: '3px solid var(--accent)', paddingLeft: '0.6rem' }}>{String(text)}</p>;
}

export function Conf({ value, limitations }: { value?: unknown; limitations?: unknown }) {
  const lims = Array.isArray(limitations) ? limitations.map(String).filter(Boolean) : [];
  if (typeof value !== 'number' && lims.length === 0) return null;
  const pct = typeof value === 'number' ? Math.max(0, Math.min(100, value > 1 && value <= 100 ? value : value * 100)) : null;
  return (
    <div style={{ marginTop: '0.6rem' }}>
      {pct !== null && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
          <div className="key-metric-track" style={{ flex: 1 }}>
            <div className="key-metric-fill" style={{ width: `${pct}%` }} />
          </div>
          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
            Confidence {typeof value === 'number' ? value : ''}{pct !== null && typeof value === 'number' && value <= 1 ? ' (coverage)' : ''}
          </span>
        </div>
      )}
      {lims.length > 0 && <p className="deliverable-note" style={{ margin: 0 }}>Limits: {lims.slice(0, 3).join(' · ')}</p>}
    </div>
  );
}

export function MetricTable({ rows }: { rows: Array<[string, React.ReactNode]> }) {
  const clean = rows.filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== '—');
  if (clean.length === 0) return null;
  return (
    <div className="table-wrap" style={{ marginTop: '0.65rem' }}>
      <table>
        <thead><tr><th style={{ width: '46%' }}>Metric</th><th>Observed (live)</th></tr></thead>
        <tbody>
          {clean.map(([k, v], i) => (
            <tr key={i}><td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{k}</td><td>{v}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function KpiCard({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="metric-card" style={{ minHeight: '110px' }}>
      <div className="metric-label" style={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: '0.66rem', fontWeight: 700 }}>{label}</div>
      <div className="metric-value" style={tone ? { color: tone } : undefined}>{value}</div>
      {sub && <div className="metric-label" style={{ marginTop: '0.15rem' }}>{sub}</div>}
    </div>
  );
}

export const CHART_COLORS = ['#4f5df0', '#0e9fb5', '#7c6cf0', '#f59e0b', '#10b981', '#f43f5e'];

export function HealthDonut({ ok, unavail, error }: { ok: number; unavail: number; error: number }) {
  const data = [
    { name: `Verified (${ok})`, value: ok },
    { name: `No data (${unavail})`, value: unavail },
    { name: `Error (${error})`, value: error },
  ].filter((d) => d.value > 0);
  const fills = ['#16a34a', '#f59e0b', '#dc2626'];
  if (data.length === 0) return <p className="deliverable-note">No module status data.</p>;
  return (
    <ResponsiveContainer width="100%" height={210}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3} strokeWidth={2}>
          {data.map((_, i) => <Cell key={i} fill={fills[i % fills.length]} />)}
        </Pie>
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: '0.72rem' }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function SignalsBar({ items }: { items: Array<{ name: string; value: number }> }) {
  const rows = items.filter((d) => typeof d.value === 'number' && !Number.isNaN(d.value)).slice(0, 8);
  if (rows.length === 0) return <p className="deliverable-note">No chartable numeric signals in this run.</p>;
  return (
    <ResponsiveContainer width="100%" height={210}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-14} height={44} />
        <YAxis tick={{ fontSize: 10 }} />
        <Tooltip />
        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
          {rows.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function linkify(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const re = /(https?:\/\/[^\s)"'<>]+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(<span key={`t${i++}`}>{text.slice(last, m.index)}</span>);
    const href = m[1].replace(/[.,;:]+$/, '');
    parts.push(<a key={`l${i++}`} href={href} target="_blank" rel="noopener noreferrer" className="inline-link">{href}</a>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(<span key={`e${i++}`}>{text.slice(last)}</span>);
  return parts;
}

export function UrlLine({ url, extra }: { url: unknown; extra?: React.ReactNode }) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return null;
  let domain = '';
  try { domain = new URL(url).hostname.replace(/^www\./, ''); } catch { domain = url; }
  return (
    <p className="deliverable-linkline">
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-link">{domain}</a>
      {' · '}<span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', wordBreak: 'break-all' }}>{url.length > 90 ? `${url.slice(0, 90)}…` : url}</span>
      {extra}
    </p>
  );
}

export function ExportButtons({ brandId, brandName }: { brandId?: number | null; brandName?: string }) {
  const [busy, setBusy] = React.useState('');
  const [err, setErr] = React.useState('');
  if (!brandId) return null;
  const dl = async (format: 'pdf' | 'csv' | 'json') => {
    setBusy(format);
    setErr('');
    try {
      const res = await fetch(`/api/v1/analysis/export/${brandId}?format=${format}`);
      if (!res.ok) throw new Error(`${format.toUpperCase()} export failed (${res.status})`);
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `brand-${brandId}-deliverables.${format}`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    } catch (e) {
      setErr((e as Error).message || 'Download failed.');
    } finally {
      setBusy('');
    }
  };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
      <button type="button" className="info-cta" onClick={() => dl('pdf')} disabled={!!busy} style={{ fontSize: '0.85rem', padding: '0.6rem 1.2rem' }}>
        {busy === 'pdf' ? <><Loader2 size={15} className="animate-spin" /> Building PDF…</> : <><Download size={15} /> PDF{brandName ? ` — ${brandName}` : ''}</>}
      </button>
      <button type="button" className="info-cta" onClick={() => dl('csv')} disabled={!!busy} style={{ fontSize: '0.85rem', padding: '0.6rem 1.2rem' }}>
        {busy === 'csv' ? <><Loader2 size={15} className="animate-spin" /> Building CSV…</> : <><FileText size={15} /> CSV (confidence+evidence)</>}
      </button>
      <button type="button" className="info-cta" onClick={() => dl('json')} disabled={!!busy} style={{ fontSize: '0.85rem', padding: '0.6rem 1.2rem' }}>
        {busy === 'json' ? <><Loader2 size={15} className="animate-spin" /> Building JSON…</> : <><FileCode2 size={15} /> JSON</>}
      </button>
      {err && <span style={{ color: 'var(--danger)', fontSize: '0.78rem' }}>{err}</span>}
    </span>
  );
}

export function PdfButton({ brandId, brandName }: { brandId?: number | null; brandName?: string }) {
  return <ExportButtons brandId={brandId} brandName={brandName} />;
}

export { BarChart3 };
