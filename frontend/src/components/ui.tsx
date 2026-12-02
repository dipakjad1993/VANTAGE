import React from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, ShieldAlert, X, XCircle } from 'lucide-react';

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header-copy">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}

export function Card({
  children,
  className = '',
  style,
  as: Tag = 'section',
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  as?: 'section' | 'div' | 'article';
}) {
  return <Tag className={`v-card ${className}`.trim()} style={style}>{children}</Tag>;
}

export function CardHeader({
  title,
  subtitle,
  icon: Icon,
  actions,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ComponentType<{ size?: number | string; className?: string }>;
  actions?: React.ReactNode;
}) {
  return (
    <div className="v-card-head">
      <div className="v-card-head-copy">
        {Icon && (
          <span className="v-card-icon">
            <Icon size={16} />
          </span>
        )}
        <div>
          <h2 className="v-card-title">{title}</h2>
          {subtitle && <p className="v-card-sub">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="v-card-actions">{actions}</div>}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  sub,
  tone = 'indigo',
  icon: Icon,
  delta,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: 'indigo' | 'cyan' | 'emerald' | 'amber' | 'rose' | 'violet';
  icon?: React.ComponentType<{ size?: number | string; className?: string }>;
  delta?: number | null;
}) {
  return (
    <div className={`v-kpi tone-${tone}`}>
      <div className="v-kpi-top">
        <span className="v-kpi-label">{label}</span>
        {Icon && <span className="v-kpi-icon"><Icon size={16} /></span>}
      </div>
      <div className="v-kpi-value">{value}</div>
      <div className="v-kpi-foot">
        {sub && <span>{sub}</span>}
        {typeof delta === 'number' && (
          <span className={delta < 0 ? 'delta-neg' : delta > 0 ? 'delta-pos' : 'delta-flat'}>
            {delta > 0 ? '+' : ''}{delta}
          </span>
        )}
      </div>
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'info' | 'verified' | 'modeled';
}) {
  return <span className={`v-badge ${tone}`}>{children}</span>;
}

export function StatusPill({ status }: { status?: string }) {
  const s = (status || 'unknown').toLowerCase();
  const tone =
    s === 'ok' || s === 'verified' || s === 'completed' || s === 'healthy'
      ? 'good'
      : s === 'unavailable' || s === 'no_data' || s === 'no-data' || s === 'idle'
        ? 'warn'
        : s === 'error' || s === 'failed'
          ? 'bad'
          : 'info';
  return <Badge tone={tone as any}>{status || 'unknown'}</Badge>;
}

export function DataState({
  status,
  title,
  message,
  requires,
  action,
}: {
  status?: string;
  title?: string;
  message?: React.ReactNode;
  requires?: string;
  action?: React.ReactNode;
}) {
  const s = (status || '').toLowerCase();
  const isError = s === 'error' || s === 'failed';
  const Icon = isError ? XCircle : s === 'unavailable' ? ShieldAlert : AlertTriangle;
  return (
    <div className={`v-state ${isError ? 'bad' : 'warn'}`}>
      <Icon size={16} />
      <div>
        <strong>{title || (isError ? 'Request failed' : 'No verified data available')}</strong>
        <p>{message || 'This module never fabricates results. Connect a data source or run a new analysis to populate it.'}</p>
        {requires && <p className="v-state-req">Requires: {requires}</p>}
        {action && <div className="v-state-action">{action}</div>}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
  icon: Icon = Info,
}: {
  title: string;
  message: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ComponentType<{ size?: number | string; className?: string }>;
}) {
  return (
    <div className="v-empty">
      <span className="v-empty-icon"><Icon size={22} /></span>
      <h3>{title}</h3>
      <p>{message}</p>
      {action && <div className="v-empty-action">{action}</div>}
    </div>
  );
}

export function LoadingBlock({ label = 'Loading live data\u2026' }: { label?: string }) {
  return (
    <div className="v-loading">
      <Loader2 size={18} className="animate-spin" />
      <span>{label}</span>
    </div>
  );
}

export function SectionTitle({ children, hint }: { children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="v-section-title">
      <h2>{children}</h2>
      {hint && <span>{hint}</span>}
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="v-progress" aria-label={label || 'Progress'} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="v-progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function ScoreRing({ score, size = 132 }: { score: number; size?: number }) {
  const pct = Math.max(0, Math.min(100, score));
  const grade = pct >= 80 ? 'A' : pct >= 65 ? 'B' : pct >= 50 ? 'C' : pct >= 35 ? 'D' : 'F';
  const color = pct >= 80 ? 'var(--success)' : pct >= 65 ? 'var(--accent)' : pct >= 50 ? 'var(--warning)' : 'var(--danger)';
  const r = size / 2 - 10;
  const c = 2 * Math.PI * r;
  return (
    <div className="v-score" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bg-inset)" strokeWidth="10" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="v-score-center">
        <strong style={{ color }}>{Math.round(pct)}</strong>
        <span>Grade {grade}</span>
      </div>
    </div>
  );
}

export function EvidenceDrawer({
  open,
  onClose,
  title,
  subtitle,
  data,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  data: any;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  const sources = Array.isArray(data?.sources) ? data.sources : [];
  const evidenceRows = Array.isArray(data?.evidence_table) ? data.evidence_table : [];
  const columns = evidenceRows.length > 0 && typeof evidenceRows[0] === 'object'
    ? Object.keys(evidenceRows[0]).slice(0, 5)
    : [];

  return (
    <div className="evidence-scrim" role="presentation" onClick={onClose}>
      <aside className="evidence-drawer" role="dialog" aria-modal="true" aria-label="Evidence drawer" onClick={(e) => e.stopPropagation()}>
        <div className="evidence-head">
          <div>
            <p className="v-eyebrow">Evidence</p>
            <h2>{title}</h2>
            {subtitle && <p className="v-muted">{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close evidence"><X size={18} /></button>
        </div>
        <div className="evidence-body">
          <div className="evidence-facts">
            <MetricTile label="Status" value={data?.status || 'not measured'} />
            <MetricTile label="Confidence" value={data?.confidence ?? '\u2014'} />
            <MetricTile label="Provider" value={data?.provider || '\u2014'} />
            <MetricTile label="Retrieved" value={data?.retrieved_at ? String(data.retrieved_at).slice(0, 19).replace('T', ' ') : '\u2014'} />
          </div>
          {data?.executive_takeaway || data?.assessment || data?.recommendation ? (
            <div className="evidence-block">
              <h3>Assessment</h3>
              <p>{String(data.executive_takeaway || data.assessment || data.recommendation)}</p>
            </div>
          ) : null}
          {data?.methodology && (
            <div className="evidence-block">
              <h3>Methodology</h3>
              <p className="v-muted">{typeof data.methodology === 'string' ? data.methodology : JSON.stringify(data.methodology)}</p>
            </div>
          )}
          {evidenceRows.length > 0 && columns.length > 0 && (
            <div className="evidence-block">
              <h3>Evidence table</h3>
              <DataTable columns={columns} rows={evidenceRows.slice(0, 20).map((row: any) => columns.map((col) => formatCell(row[col])))} />
            </div>
          )}
          {sources.length > 0 && (
            <div className="evidence-block">
              <h3>Live sources</h3>
              <ul className="v-source-list">
                {sources.slice(0, 30).map((source: any, i: number) => {
                  const url = typeof source === 'string' ? source : source?.url;
                  const label = typeof source === 'string' ? source : source?.title || source?.url;
                  return url ? <li key={i}><a href={url} target="_blank" rel="noreferrer">{label}</a></li> : null;
                })}
              </ul>
            </div>
          )}
          {data?.limitations && (
            <div className="evidence-block">
              <h3>Limitations</h3>
              <p className="v-muted">{typeof data.limitations === 'string' ? data.limitations : JSON.stringify(data.limitations)}</p>
            </div>
          )}
          <details className="evidence-raw">
            <summary>Raw module payload</summary>
            <pre>{JSON.stringify(data ?? {}, null, 2)}</pre>
          </details>
        </div>
      </aside>
    </div>
  );
}

function formatCell(value: unknown): React.ReactNode {
  if (value == null || value === '') return '\u2014';
  if (typeof value === 'object') return <code>{JSON.stringify(value).slice(0, 120)}</code>;
  return String(value);
}

export function DataTable({
  columns,
  rows,
  empty = 'No rows',
}: {
  columns: string[];
  rows: React.ReactNode[][];
  empty?: string;
}) {
  if (!rows.length) return <p className="v-muted">{empty}</p>;
  return (
    <div className="v-table-wrap">
      <table className="v-table">
        <thead>
          <tr>{columns.map((c) => <th key={c}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => <td key={j}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SourceList({ sources }: { sources: string[] }) {
  const clean = Array.from(new Set(sources.filter((s) => typeof s === 'string' && /^https?:\/\//i.test(s))));
  if (!clean.length) return null;
  return (
    <div className="v-sources">
      {clean.slice(0, 16).map((url) => {
        let host = url;
        try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { /* keep */ }
        return (
          <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="v-source" title={url}>
            <CheckCircle2 size={12} />
            <span>{host}</span>
          </a>
        );
      })}
    </div>
  );
}

export function MetricTile({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="v-metric-tile">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
