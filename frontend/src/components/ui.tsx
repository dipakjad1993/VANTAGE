import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, Check, CheckCircle2, Clock, Copy, Info, Loader2, ShieldAlert, X, XCircle,
} from 'lucide-react';
import { freshnessLabel } from '../config/evidence';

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
    <div className={`v-state ${isError ? 'bad' : 'warn'}`} role={isError ? 'alert' : 'status'} aria-live={isError ? 'assertive' : 'polite'}>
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
    <div className="v-loading" role="status" aria-live="polite" aria-busy="true">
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
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !drawerRef.current) return;
      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input, select, textarea, summary, [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => drawerRef.current?.querySelector<HTMLElement>('button')?.focus(), 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
      previouslyFocused?.focus?.();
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
      <aside ref={drawerRef} className="evidence-drawer" role="dialog" aria-modal="true" aria-label="Evidence drawer" onClick={(e) => e.stopPropagation()}>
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
        <caption className="sr-only">{`${rows.length} row${rows.length === 1 ? '' : 's'} of ${columns.join(', ')}`}</caption>
        <thead>
          <tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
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

export function Skeleton({ width = '100%', height = 14, count = 1 }: { width?: string | number; height?: number; count?: number }) {
  return (
    <div className="v-skeleton-group" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="v-skeleton" style={{ width, height }} />
      ))}
    </div>
  );
}

export function FreshnessChip({ retrievedAt, thresholdDays = 7 }: { retrievedAt?: string | null; thresholdDays?: number }) {
  const info = freshnessLabel(retrievedAt);
  const stale = info.stale || (retrievedAt ? (Date.now() - Date.parse(retrievedAt)) / 86_400_000 > thresholdDays : true);
  return (
    <span className={`v-freshness ${stale ? 'stale' : 'fresh'}`} title={retrievedAt ? `Retrieved ${retrievedAt}` : 'No retrieval timestamp'}>
      <Clock size={12} aria-hidden="true" /> {info.label}{stale ? ' · stale' : ''}
    </span>
  );
}

export function ProvenanceChip({ label = 'Verified source', href }: { label?: string; href?: string }) {
  if (!href) return <span className="v-provenance unavailable"><ShieldAlert size={12} /> No source</span>;
  return (
    <a className="v-provenance" href={href} target="_blank" rel="noopener noreferrer" title={href}>
      <CheckCircle2 size={12} /> {label}
    </a>
  );
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button type="button" className="btn btn-ghost btn-sm" onClick={copy} aria-label={label}>
      {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : label}
    </button>
  );
}

export function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
  return <span className="v-tooltip" tabIndex={0} role="note" aria-label={text}><span className="v-tooltip-body">{text}</span>{children}</span>;
}

export function Modal({ open, onClose, title, children, actions }: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !modalRef.current) return;
      const focusable = Array.from(modalRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => modalRef.current?.querySelector<HTMLElement>('button, input, select, textarea')?.focus(), 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-scrim" onMouseDown={onClose}>
      <div ref={modalRef} className="v-modal" role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : 'Dialog'} onMouseDown={(e) => e.stopPropagation()}>
        <div className="v-modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        <div className="v-modal-body">{children}</div>
        {actions && <div className="v-modal-actions">{actions}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, onCancel, onConfirm, title, message, confirmLabel = 'Confirm' }: {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      actions={
        <>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>{confirmLabel}</button>
        </>
      }
    >
      <p className="v-muted">{message}</p>
    </Modal>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: {
  value: T;
  onChange: (next: T) => void;
  items: Array<{ key: T; label: string; count?: number }>;
}) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const select = (index: number) => {
    const item = items[index];
    if (!item) return;
    onChange(item.key);
    tabRefs.current[index]?.focus();
  };
  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      select((index + 1) % items.length);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      select((index - 1 + items.length) % items.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      select(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      select(items.length - 1);
    }
  };
  return (
    <div className="v-tabs" role="tablist">
      {items.map((item, index) => (
        <button
          key={item.key}
          ref={(node) => { tabRefs.current[index] = node; }}
          type="button"
          role="tab"
          aria-selected={value === item.key}
          tabIndex={value === item.key ? 0 : -1}
          className={`v-tab ${value === item.key ? 'active' : ''}`}
          onClick={() => onChange(item.key)}
          onKeyDown={(event) => onKeyDown(event, index)}
        >
          {item.label}{typeof item.count === 'number' && <span className="v-tab-count">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Pagination({ page, pageSize, total, onPage }: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav className="v-pagination" aria-label="Pagination">
      <button type="button" className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span aria-live="polite">Page {page} of {pages}</span>
      <button type="button" className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}
