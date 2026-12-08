import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, FileJson, FileSpreadsheet, Send, CalendarClock, Eye } from 'lucide-react';
import { APP } from '../config/app';
import { freshnessLabel, type AnalysisResult } from '../config/evidence';
import { useApp } from '../context/AppContext';
import { useSettings } from '../context/SettingsContext';
import { apiUrl, postJson, safeGet, formatValue } from '../lib/http';
import { Badge, Card, CardHeader, DataState, FreshnessChip, PageHeader } from '../components/ui';
import { NoBrandState } from '../components/BrandGate';

interface ThemeMap { [key: string]: { brand: string; accent: string; header_bg: string } }

export default function ReportBuilder() {
  const { selectedBrand, notify } = useApp();
  const { settings } = useSettings();
  const [hour, setHour] = useState(8);
  const [webhook, setWebhook] = useState('');
  const [theme, setTheme] = useState('default');
  const [themes, setThemes] = useState<ThemeMap | null>(null);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [busy, setBusy] = useState(false);

  const loadSchedules = useCallback(() => {
    safeGet<any>('/scheduled-reports/list').then((data) => {
      setSchedules(Array.isArray(data?.schedules) ? data.schedules : []);
    });
  }, []);

  useEffect(() => {
    safeGet<any>('/scheduled-reports/themes').then((data) => setThemes(data?.themes ?? null));
    loadSchedules();
  }, [loadSchedules]);

  useEffect(() => {
    if (!selectedBrand) return;
    safeGet<AnalysisResult>(`/analysis/results/${selectedBrand.id}`).then((data) => {
      setResult(data && data.status !== 'no_results' ? data : null);
    });
  }, [selectedBrand]);

  if (!selectedBrand) return <><PageHeader eyebrow="Reports" title="Report Builder" subtitle="Build client-ready exports and scheduled deliveries." /><NoBrandState icon={FileText} message="Select a brand to build PDF/CSV/JSON exports and schedule deliveries. Exports only ever contain the latest verified run." preview={['Latest run', 'Export formats', 'Scheduled delivery']} /></>;

  const webhookValid = !webhook || /^https:\/\//i.test(webhook);

  const download = (format: 'pdf' | 'csv' | 'json') => {
    const anchor = document.createElement('a');
    anchor.href = apiUrl(`/analysis/export/${selectedBrand.id}?format=${format}`);
    anchor.download = `vantage-${selectedBrand.domain}-${new Date().toISOString().slice(0, 10)}.${format}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    notify(`${format.toUpperCase()} export requested from the latest run.`, 'info');
  };

  const schedule = async () => {
    if (!webhookValid) { notify('Webhook URL must use HTTPS.', 'error'); return; }
    setBusy(true);
    try {
      const response = await postJson<any>('/scheduled-reports/enable', {
        brand_id: selectedBrand.id,
        hour_utc: hour,
        webhook_url: webhook || undefined,
        theme,
      });
      if (response?.status !== 'ok') throw new Error(response?.reason || 'Schedule failed');
      notify('Daily report schedule enabled.', 'success');
      loadSchedules();
    } catch (caught: any) {
      notify(caught?.message || 'Schedule failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const completed = result?.completed_at || result?.started_at || null;
  const summary = result?.summary ?? {};
  const sectionCount = Object.keys(result?.sections ?? {}).length;
  const previewTheme = themes?.[theme];
  const brandLabel = settings.reportBrandName || selectedBrand.name;

  return (
    <>
      <PageHeader
        eyebrow="Reports"
        title={<>Report <span className="gradient-text">Builder</span></>}
        subtitle={`${brandLabel} · every export is generated from the latest verified run.`}
        actions={<Link to="/deliverables" className="btn btn-ghost"><Eye size={15} /> Open deliverables</Link>}
      />

      <div className="v-tabs" role="tablist" aria-label="Reports sections">
        <span className="v-tab active" role="tab" aria-selected="true">Builder</span>
        <Link className="v-tab" role="tab" aria-selected="false" to="/deliverables">Deliverables</Link>
        <a className="v-tab" role="tab" aria-selected="false" href="#scheduled-reports">Schedule</a>
      </div>

      <div className="overview-grid">
        <Card>
          <CardHeader title="Instant exports" subtitle="Generated from real run data" icon={FileText} />
          <div className="export-grid">
            <button type="button" className="export-card" onClick={() => download('pdf')}><FileText size={20} /><strong>PDF</strong><span>Executive-ready report</span></button>
            <button type="button" className="export-card" onClick={() => download('csv')}><FileSpreadsheet size={20} /><strong>CSV</strong><span>Module-level data</span></button>
            <button type="button" className="export-card" onClick={() => download('json')}><FileJson size={20} /><strong>JSON</strong><span>Full machine payload</span></button>
          </div>
          <DataState status="info" title="White-label branding" message={`Report brand is "${brandLabel}" with a ${settings.reportTheme} workspace theme. Change both in Settings.`} action={<Link to="/settings" className="btn btn-ghost">Open Settings</Link>} />
        </Card>

        <Card>
          <CardHeader title="Report preview" subtitle="Live fields from the latest snapshot" icon={Eye} />
          {result ? (
            <>
              <div className="report-preview" style={{ borderTopColor: previewTheme?.accent || 'var(--primary)' }}>
                <strong>{brandLabel}</strong>
                <span>{selectedBrand.domain} · {new Date(completed || Date.now()).toLocaleDateString()}</span>
                <div className="metric-tiles" style={{ marginTop: 12 }}>
                  <div className="v-metric-tile"><span>Overall</span><strong>{formatValue(summary.overall_score)}</strong></div>
                  <div className="v-metric-tile"><span>Entity authority</span><strong>{formatValue(summary.entity_authority)}</strong></div>
                  <div className="v-metric-tile"><span>Sections</span><strong>{sectionCount || APP.sections}</strong></div>
                  <div className="v-metric-tile"><span>Verified</span><strong>{formatValue(summary.modules_ok)}</strong></div>
                </div>
              </div>
              <FreshnessChip retrievedAt={completed} />
            </>
          ) : <DataState status="unavailable" title="No completed run to preview" requires="A completed analysis snapshot" action={<Link to="/run" className="btn btn-ghost">Run analysis</Link>} />}
        </Card>
      </div>

      <div id="scheduled-reports" />
      <div className="overview-grid">
        <Card>
          <CardHeader title="Scheduled delivery" subtitle="Daily PDF posted to webhook or Slack" icon={CalendarClock} />
          <div className="form-stack">
            <label className="v-field"><span>UTC hour</span><input className="v-input" type="number" min={0} max={23} value={hour} onChange={(event) => setHour(Math.max(0, Math.min(23, Number(event.target.value) || 0)))} /></label>
            <label className="v-field">
              <span>Webhook / Slack URL (HTTPS only)</span>
              <input className="v-input" value={webhook} onChange={(event) => setWebhook(event.target.value)} placeholder="https://hooks.slack.com/services/…" aria-invalid={!webhookValid} />
            </label>
            {!webhookValid && <p className="field-hint" style={{ color: 'var(--danger)' }}>Use an HTTPS URL or leave empty.</p>}
            <label className="v-field">
              <span>Theme</span>
              <select className="v-input" value={theme} onChange={(event) => setTheme(event.target.value)}>
                {themes
                  ? Object.entries(themes).map(([key, value]) => <option key={key} value={key}>{value.brand}</option>)
                  : <option value="default">Default</option>}
              </select>
            </label>
            <button type="button" className="btn btn-primary" onClick={schedule} disabled={busy || !webhookValid}><Send size={15} /> {busy ? 'Scheduling…' : 'Enable daily report'}</button>
          </div>
        </Card>

        <Card>
          <CardHeader title="Active schedules" subtitle="Read from /scheduled-reports/list" icon={CalendarClock} />
          {schedules.length === 0 ? (
            <p className="v-muted">No schedules registered for any brand.</p>
          ) : (
            <div className="delta-list">
              {schedules.map((entry, index) => (
                <div key={`${entry.brand_id}-${index}`} className="delta-row">
                  <span>Brand {entry.brand_id}</span>
                  <span className="v-muted">{entry.next_run || `hour ${entry.hour_utc}`}</span>
                  <Badge tone={entry.theme ? 'info' : 'warn'}>{entry.theme || 'default'}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="What is inside" subtitle="Evidence-first report structure" icon={FileText} />
        <div className="quick-actions">
          <Badge tone="info">Executive summary</Badge>
          <Badge tone="info">Score &amp; deltas</Badge>
          <Badge tone="info">{sectionCount || APP.sections} module findings</Badge>
          <Badge tone="info">Source library</Badge>
          <Badge tone="info">Prioritized actions</Badge>
          <Badge tone="info">Unavailable states</Badge>
        </div>
        <p className="field-hint">Preview verified {freshnessLabel(completed).label}.</p>
      </Card>
    </>
  );
}
