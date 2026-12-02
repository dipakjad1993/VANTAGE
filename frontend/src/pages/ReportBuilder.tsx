import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, FileJson, FileSpreadsheet, Send, CalendarClock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { postJson, apiUrl } from '../lib/http';
import { Card, CardHeader, EmptyState, PageHeader, DataState, Badge } from '../components/ui';

export default function ReportBuilder() {
  const { selectedBrand, notify } = useApp();
  const [hour, setHour] = useState(8);
  const [webhook, setWebhook] = useState('');
  const [theme, setTheme] = useState('default');
  const [busy, setBusy] = useState(false);

  if (!selectedBrand) return <><PageHeader eyebrow="Reports" title="Report Builder" subtitle="Build client-ready exports and scheduled deliveries." /><EmptyState title="No brand selected" message="Select a brand to build reports." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} /></>;

  const download = (format: 'pdf' | 'csv' | 'json') => {
    window.open(apiUrl(`/analysis/export/${selectedBrand.id}?format=${format}`), '_blank', 'noopener');
  };

  const schedule = async () => {
    setBusy(true);
    try {
      const res = await postJson<any>('/scheduled-reports/enable', {
        brand_id: selectedBrand.id,
        hour_utc: hour,
        webhook_url: webhook || undefined,
        theme,
      });
      if (res?.status !== 'ok') throw new Error(res?.reason || 'Schedule failed');
      notify('Daily report schedule enabled.', 'success');
    } catch (e: any) {
      notify(e?.message || 'Schedule failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Reports" title={<>Report <span className="gradient-text">Builder</span></>} subtitle={`Brand: ${selectedBrand.name} - every export is generated from the latest verified run.`} />
      <div className="overview-grid">
        <Card>
          <CardHeader title="Instant exports" subtitle="All formats are generated from real run data" icon={FileText} />
          <div className="export-grid">
            <button type="button" className="export-card" onClick={() => download('pdf')}>
              <FileText size={20} /><strong>PDF</strong><span>Executive-ready report</span>
            </button>
            <button type="button" className="export-card" onClick={() => download('csv')}>
              <FileSpreadsheet size={20} /><strong>CSV</strong><span>Module-level data</span>
            </button>
            <button type="button" className="export-card" onClick={() => download('json')}>
              <FileJson size={20} /><strong>JSON</strong><span>Full machine payload</span>
            </button>
          </div>
          <DataState status="info" title="White-label branding" message="Set report theme and brand name in Settings. Deliverables inherit your workspace brand, not placeholder lorem ipsum." />
        </Card>

        <Card>
          <CardHeader title="Scheduled delivery" subtitle="Daily PDF posted to webhook or Slack" icon={CalendarClock} />
          <div className="form-stack">
            <label className="v-field"><span>UTC hour</span><input className="v-input" type="number" min={0} max={23} value={hour} onChange={(e) => setHour(Number(e.target.value))} /></label>
            <label className="v-field"><span>Webhook / Slack URL</span><input className="v-input" value={webhook} onChange={(e) => setWebhook(e.target.value)} placeholder="https://hooks.slack.com/services/…" /></label>
            <label className="v-field"><span>Theme</span><select className="v-input" value={theme} onChange={(e) => setTheme(e.target.value)}><option value="default">Default</option><option value="executive">Executive</option><option value="client">Client white-label</option></select></label>
            <button type="button" className="btn btn-primary" onClick={schedule} disabled={busy}><Send size={15} /> {busy ? 'Scheduling…' : 'Enable daily report'}</button>
          </div>
          <p className="v-muted" style={{ marginTop: 12 }}>Schedules run against the latest completed analysis. Trigger an immediate send from the scheduled reports API if needed.</p>
        </Card>
      </div>

      <Card>
        <CardHeader title="What is inside" subtitle="Evidence-first report structure" icon={FileText} />
        <div className="quick-actions">
          <Badge tone="info">Executive summary</Badge>
          <Badge tone="info">Score &amp; deltas</Badge>
          <Badge tone="info">42 module findings</Badge>
          <Badge tone="info">Source library</Badge>
          <Badge tone="info">Prioritized actions</Badge>
          <Badge tone="info">Unavailable states</Badge>
        </div>
      </Card>
    </>
  );
}
