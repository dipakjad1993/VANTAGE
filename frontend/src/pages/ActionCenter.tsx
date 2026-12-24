import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ListChecks, Plus, Download, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiUrl, deleteJson, getJson, patchJson, postJson, safeGet } from '../lib/http';
import { Badge, Card, CardHeader, ConfirmDialog, DataState, EmptyState, KpiCard, LoadingBlock, PageHeader, Tabs } from '../components/ui';
import { NoBrandState } from '../components/BrandGate';

type Priority = 'P0' | 'P1' | 'P2';
type Status = 'open' | 'in-progress' | 'blocked' | 'waiting' | 'done';

interface ActionItem {
  id: string;
  title: string;
  module?: string;
  priority: Priority;
  owner: string;
  due: string;
  status: Status;
  evidence?: string;
  createdAt: string;
}

function normalize(row: any): ActionItem {
  return {
    id: String(row?.id ?? ''),
    title: String(row?.title ?? ''),
    module: row?.module || undefined,
    priority: (['P0', 'P1', 'P2'].includes(row?.priority) ? row.priority : 'P1') as Priority,
    owner: String(row?.owner ?? ''),
    due: String(row?.due ?? ''),
    status: (['open', 'in-progress', 'blocked', 'waiting', 'done'].includes(row?.status) ? row.status : 'open') as Status,
    evidence: row?.evidence || undefined,
    createdAt: String(row?.created_at ?? row?.createdAt ?? new Date().toISOString()),
  };
}

function scoreOf(module: any): number | undefined {
  if (!module || typeof module !== 'object') return undefined;
  for (const key of ['score', 'health_score', 'aeo_score', 'international_readiness_score', 'geo_coverage_score', 'schema_score', 'governance_score_0_100', 'ftc_score', 'crawl_priority_score']) {
    if (typeof module[key] === 'number') return module[key];
  }
  return undefined;
}

export default function ActionCenter() {
  const { selectedBrand, selectedBrandId, notify } = useApp();
  const [actions, setActions] = useState<ActionItem[]>([]);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | Status>('all');
  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newOwner, setNewOwner] = useState('');
  const [newPriority, setNewPriority] = useState<Priority>('P1');
  const saveTimers = useRef<Record<string, number>>({});
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<Status>('open');
  const [saveStates, setSaveStates] = useState<Record<string, 'saving' | 'saved' | 'error'>>({});

  const load = useCallback(async (brandId: number) => {
    const res = await getJson<{ actions?: any[] }>(`/actions/${brandId}`);
    return (res.actions || []).map(normalize);
  }, []);

  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true;
    setLoading(true);
    Promise.all([
      load(selectedBrandId),
      safeGet<any>(`/analysis/results/${selectedBrandId}`),
    ]).then(([rows, r]) => {
      if (!live) return;
      setActions(rows);
      setResult(r && r.status !== 'no_results' ? r : null);
      setLoading(false);
    }).catch((err) => {
      if (!live) return;
      notify(err instanceof Error ? err.message : 'Could not load action queue', 'error');
      setLoading(false);
    });
    return () => { live = false; };
  }, [selectedBrandId, load, notify]);

  const seedFromRun = () => {
    if (!selectedBrandId || !result) return;
    const sec = result?.sections ?? {};
    const candidates = Object.entries(sec)
      .map(([key, module]: any) => ({ key, module, score: scoreOf(module) }))
      .filter(({ module, score }) => module?.recommendation && (score == null || score < 60))
      .slice(0, 10);
    if (!candidates.length) {
      notify('No low-scoring module recommendations are available to seed.', 'info');
      return;
    }
    Promise.all(candidates.map(({ key, module, score }) => postJson(`/actions/${selectedBrandId}`, {
      title: String(module.recommendation || module.executive_takeaway || `Improve ${key.replace(/_/g, ' ')}`).slice(0, 240),
      module: key,
      priority: score != null && score < 30 ? 'P0' : score != null && score < 45 ? 'P1' : 'P2',
      evidence: `/modules/${key}`,
      status: 'open',
    }))).then(() => load(selectedBrandId)).then((rows) => {
      setActions(rows);
      notify(`Seeded ${Math.min(rows.length, candidates.length)} actions from the latest run.`, 'success');
    }).catch((err) => notify(err instanceof Error ? err.message : 'Could not seed actions', 'error'));
  };

  const update = (id: string, patch: Partial<ActionItem>) => {
    const previous = actions.find((action) => action.id === id);
    if (!previous) return;
    setActions(actions.map((action) => action.id === id ? { ...action, ...patch } : action));
    setSaveStates((current) => ({ ...current, [id]: 'saving' }));
    if (!selectedBrandId) return;
    const timer = saveTimers.current[id];
    if (timer) window.clearTimeout(timer);
    saveTimers.current[id] = window.setTimeout(() => {
      delete saveTimers.current[id];
      patchJson(`/actions/${selectedBrandId}/${id}`, patch).then(() => {
        setSaveStates((current) => ({ ...current, [id]: 'saved' }));
      }).catch((err) => {
        setActions((current) => current.map((action) => action.id === id ? previous : action));
        setSaveStates((current) => ({ ...current, [id]: 'error' }));
        notify(err instanceof Error ? err.message : 'Could not update action', 'error');
      });
    }, 450);
  };

  const remove = (id: string) => {
    const previous = actions;
    setActions(actions.filter((action) => action.id !== id));
    if (!selectedBrandId) return;
    deleteJson(`/actions/${selectedBrandId}/${id}`).catch((err) => {
      setActions(previous);
      notify(err instanceof Error ? err.message : 'Could not delete action', 'error');
    });
  };

  const add = () => {
    if (!newTitle.trim() || !selectedBrandId) return;
    const body = { title: newTitle.trim(), priority: newPriority, owner: newOwner, due: '', status: 'open' };
    postJson<{ action?: any }>(`/actions/${selectedBrandId}`, body).then((res) => {
      if (res.action) setActions((prev) => [normalize(res.action), ...prev]);
      setNewTitle(''); setNewOwner(''); setShowNew(false);
      notify('Action created', 'success');
    }).catch((err) => notify(err instanceof Error ? err.message : 'Could not create action', 'error'));
  };

  const filtered = useMemo(() => actions.filter((a) => filter === 'all' || a.status === filter), [actions, filter]);
  const counts = useMemo(() => ({
    open: actions.filter((a) => a.status === 'open').length,
    progress: actions.filter((a) => a.status === 'in-progress').length,
    done: actions.filter((a) => a.status === 'done').length,
    blocked: actions.filter((a) => a.status === 'blocked').length,
    waiting: actions.filter((a) => a.status === 'waiting').length,
  }), [actions]);

  const toggleSelected = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const applyBulkStatus = () => {
    if (!selectedBrandId || selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    Promise.all(ids.map((id) => patchJson(`/actions/${selectedBrandId}/${id}`, { status: bulkStatus })))
      .then(() => {
        setActions((current) => current.map((action) => selectedIds.has(action.id) ? { ...action, status: bulkStatus } : action));
        setSelectedIds(new Set());
        notify(`${ids.length} action${ids.length === 1 ? '' : 's'} updated`, 'success');
      })
      .catch((err) => notify(err instanceof Error ? err.message : 'Could not update selected actions', 'error'));
  };

  const exportApi = (format: 'jira' | 'asana' | 'slack') => {
    if (!selectedBrandId) return;
    const ext = format === 'slack' ? 'txt' : 'csv';
    const a = document.createElement('a');
    a.href = apiUrl(`/actions/${selectedBrandId}/export?format=${format}`);
    a.download = `vantage-${format}-actions-${selectedBrand?.domain || 'brand'}.${ext}`;
    a.click();
  };

  const exportCsv = () => {
    const rows = [['Title', 'Module', 'Priority', 'Owner', 'Due', 'Status', 'Evidence'], ...actions.map((a) => [a.title, a.module || '', a.priority, a.owner, a.due, a.status, a.evidence || ''])];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `vantage-actions-${selectedBrand?.domain || 'brand'}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        eyebrow="Execution"
        title={<>Action <span className="gradient-text">Center</span></>}
        subtitle="Turn every recommendation into owned, prioritized work with evidence links and export to CSV or your task tracker."
        actions={<><button type="button" className="btn btn-ghost" onClick={seedFromRun} disabled={!result} title="Create actions from low-scoring modules in the latest run">Seed from run</button><button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={!actions.length}><Download size={15} /> Export CSV</button><select className="v-input slim" defaultValue="" disabled={!actions.length} onChange={(e) => { if (e.target.value) exportApi(e.target.value as 'jira' | 'asana' | 'slack'); e.currentTarget.value = ''; }} aria-label="Export to task tracker">
          <option value="" disabled>Export to…</option>
          <option value="jira">Jira CSV</option>
          <option value="asana">Asana CSV</option>
          <option value="slack">Slack digest</option>
        </select><button type="button" className="btn btn-primary" onClick={() => setShowNew(true)}><Plus size={15} /> New action</button></>}
      />
      {!selectedBrand && <NoBrandState icon={ListChecks} message="Select a brand to manage its action queue — every action is generated from a scored module and carries an owner, priority and evidence link." preview={['Open actions', 'P0 risk queue', 'Completion rate']} />}
      {selectedBrand && loading && <LoadingBlock label="Loading action queue…" />}

      {selectedBrand && !loading && (
        <>
          <div className="kpi-grid">
            <KpiCard label="Open" value={counts.open} tone="indigo" sub="Awaiting an owner" />
            <KpiCard label="In progress" value={counts.progress} tone="cyan" sub="Being remediated" />
            <KpiCard label="Done" value={counts.done} tone="emerald" sub="Completed work" />
            <KpiCard label="Total" value={actions.length} tone="violet" sub="Persisted per brand" />
          </div>

          {!result && !actions.length && <DataState status="info" title="No recommendations yet" message="Run an analysis so VANTAGE can seed actions from low-scoring modules, or add a manual action." />}

          <Card>
            <CardHeader
              title="Action queue"
              subtitle="Persisted per brand by the API, so owners and status survive reloads and clients."
              icon={ListChecks}
              actions={
                <Tabs
                  value={filter}
                  onChange={setFilter}
                  items={[
                    { key: 'all' as const, label: 'All', count: actions.length },
                    { key: 'open' as const, label: 'Open', count: counts.open },
                    { key: 'in-progress' as const, label: 'In progress', count: counts.progress },
                    { key: 'blocked' as const, label: 'Blocked', count: counts.blocked },
                    { key: 'waiting' as const, label: 'Waiting', count: counts.waiting },
                    { key: 'done' as const, label: 'Done', count: counts.done },
                  ]}
                />
              }
            />
            {showNew && (
              <div className="action-new">
                <input className="v-input" placeholder="Action title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} aria-label="Action title" />
                <input className="v-input" placeholder="Owner" value={newOwner} onChange={(e) => setNewOwner(e.target.value)} aria-label="Owner" />
                <select className="v-input" value={newPriority} onChange={(e) => setNewPriority(e.target.value as Priority)} aria-label="Priority">
                  <option value="P0">P0</option><option value="P1">P1</option><option value="P2">P2</option>
                </select>
                <button className="btn btn-primary" type="button" onClick={add}>Add</button>
              </div>
            )}
            {selectedIds.size > 0 && (
              <div className="action-bulk" role="region" aria-label="Bulk action controls">
                <strong>{selectedIds.size} selected</strong>
                <select className="v-input slim" value={bulkStatus} onChange={(event) => setBulkStatus(event.target.value as Status)} aria-label="Bulk status">
                  <option value="open">Open</option>
                  <option value="in-progress">In progress</option>
                  <option value="blocked">Blocked</option>
                  <option value="waiting">Waiting</option>
                  <option value="done">Done</option>
                </select>
                <button type="button" className="btn btn-ghost btn-sm" onClick={applyBulkStatus}>Apply status</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedIds(new Set())}>Clear</button>
              </div>
            )}
            {filtered.length === 0 ? <EmptyState title="No actions in this view" message="Add an action or change the filter." /> : (
              <div className="action-list">
                {filtered.map((a) => (
                  <article key={a.id} className={`action-row ${a.status === 'done' ? 'done' : ''}`}>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(a.id)}
                      onChange={() => toggleSelected(a.id)}
                      aria-label={`Select ${a.title}`}
                    />
                    <div className="action-main">
                      <div className="action-title-line">
                        <Badge tone={a.priority === 'P0' ? 'bad' : a.priority === 'P1' ? 'warn' : 'info'}>{a.priority}</Badge>
                        <strong>{a.title}</strong>
                      </div>
                      <div className="action-meta">
                        {a.module && <span>Module: {a.module.replace(/_/g, ' ')}</span>}
                        {a.evidence && <Link to={a.evidence}>Evidence</Link>}
                      </div>
                    </div>
                    <div className="action-controls">
                      <input className="v-input slim" placeholder="Owner" value={a.owner} onChange={(e) => update(a.id, { owner: e.target.value })} aria-label={`Owner for ${a.title}`} />
                      <input className="v-input slim" type="date" value={a.due} onChange={(e) => update(a.id, { due: e.target.value })} aria-label={`Due date for ${a.title}`} />
                      <select className="v-input slim" value={a.status} onChange={(e) => update(a.id, { status: e.target.value as Status })} aria-label={`Status for ${a.title}`}>
                        <option value="open">Open</option><option value="in-progress">In progress</option><option value="done">Done</option>
                        <option value="blocked">Blocked</option><option value="waiting">Waiting</option>
                      </select>
                      <span className={`action-save ${saveStates[a.id] || ''}`} aria-live="polite">
                        {saveStates[a.id] === 'saving' ? 'Saving…' : saveStates[a.id] === 'saved' ? 'Saved' : saveStates[a.id] === 'error' ? 'Save failed' : ''}
                      </span>
                      <button type="button" className="icon-btn danger" onClick={() => setDeleteId(a.id)} aria-label={`Delete ${a.title}`}><Trash2 size={15} /></button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </Card>

          <ConfirmDialog
            open={deleteId !== null}
            onCancel={() => setDeleteId(null)}
            onConfirm={() => { if (deleteId) remove(deleteId); setDeleteId(null); }}
            title="Delete this action?"
            message="This removes the action from the persisted queue. The underlying evidence and run snapshot are not changed."
            confirmLabel="Delete action"
          />
        </>
      )}
    </>
  );
}
