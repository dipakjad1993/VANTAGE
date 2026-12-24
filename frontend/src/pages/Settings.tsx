import { Link, useNavigate } from 'react-router-dom';
import { Settings as SettingsIcon, Moon, Sun, RotateCcw, Save } from 'lucide-react';
import { DENSITIES, ENGINES, PROVENANCE_COPY, ROLE_VIEWS, type Density, type RoleKey } from '../config/app';
import { useApp } from '../context/AppContext';
import { useSettings } from '../context/SettingsContext';
import { useTheme } from '../context/ThemeContext';
import { useRole } from '../context/RoleContext';
import { Badge, Card, CardHeader, DataState, EmptyState, PageHeader } from '../components/ui';
import { MethodologyNote } from '../components/Footnote';

export default function SettingsPage() {
  const { selectedBrand, meta, metaStatus, notify } = useApp();
  const { settings, updateSettings, resetSettings } = useSettings();
  const { theme, toggleTheme } = useTheme();
  const { role, setRole } = useRole();
  const navigate = useNavigate();

  const changeRole = (next: RoleKey) => {
    setRole(next);
    const paths = ROLE_VIEWS[next].paths;
    if (paths.length > 0) navigate(paths[0]);
  };

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        subtitle="Appearance, defaults and data policy. Settings persist in this browser and apply immediately."
        actions={<button type="button" className="btn btn-ghost" onClick={() => { resetSettings(); notify('Workspace defaults restored.', 'success'); }}><RotateCcw size={14} /> Reset defaults</button>}
      />
      {!selectedBrand && <EmptyState title="No active brand" message="Register or select a brand to configure brand-specific defaults." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}

      <div className="overview-grid">
        <Card>
          <CardHeader title="Appearance" subtitle="Theme and table density" icon={theme === 'dark' ? Moon : Sun} />
          <div className="settings-row">
            <div>
              <strong>Theme</strong>
              <p className="v-muted">Current: {theme}. Follows your OS until you choose explicitly.</p>
            </div>

            <Card>
              <CardHeader title="Role preview" subtitle="Local QA only — server authorization remains the production control" icon={SettingsIcon} />
              <label className="v-field">
                <span>Preview workspace role</span>
                <select className="v-input" value={role} onChange={(event) => changeRole(event.target.value as RoleKey)}>
                  {Object.entries(ROLE_VIEWS).map(([key, view]) => (
                    <option key={key} value={key}>{view.label}</option>
                  ))}
                </select>
              </label>
              <p className="field-hint">This changes the navigation preview in this browser. It does not grant API permissions or replace server-side RBAC.</p>
            </Card>
            <button type="button" className="btn btn-ghost" onClick={toggleTheme}>
              {theme === 'dark' ? <><Sun size={15} /> Light</> : <><Moon size={15} /> Dark</>}
            </button>
          </div>
          <div className="settings-row">
            <div>
              <strong>Table density</strong>
              <p className="v-muted">Compact and dense keep tabular numerals and full labels.</p>
            </div>
            <div className="segmented" role="group" aria-label="Table density">
              {DENSITIES.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className={settings.density === option.key ? 'active' : ''}
                  aria-pressed={settings.density === option.key}
                  onClick={() => updateSettings({ density: option.key as Density })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Intelligence defaults" subtitle="Applied to every dashboard" icon={SettingsIcon} />
          <label className="v-field">
            <span>Default engine view</span>
            <select className="v-input" value={settings.defaultEngine} onChange={(event) => updateSettings({ defaultEngine: event.target.value })}>
              {ENGINES.map((engine) => <option key={engine.key} value={engine.key}>{engine.label}</option>)}
            </select>
          </label>
          <p className="field-hint">Engines rarely agree on cited sources. A single blended view is a starting point, not the answer — open a per-engine view for detail.</p>
          <label className="v-field" style={{ marginTop: 12 }}>
            <span>Freshness threshold (days)</span>
            <input
              className="v-input"
              type="number"
              min={1}
              max={90}
              value={settings.freshnessDays}
              onChange={(event) => updateSettings({ freshnessDays: Math.max(1, Math.min(90, Number(event.target.value) || 7)) })}
            />
          </label>
          <p className="field-hint">Evidence older than this is flagged as stale across the tool.</p>
        </Card>
      </div>

      <Card>
        <CardHeader title="Report identity" subtitle="Used by the Report Builder preview and exports" icon={Save} />
        <div className="form-grid">
          <label className="v-field">
            <span>Brand name on reports</span>
            <input className="v-input" value={settings.reportBrandName} onChange={(event) => updateSettings({ reportBrandName: event.target.value })} placeholder={selectedBrand?.name || 'Your organisation'} />
          </label>
          <label className="v-field">
            <span>Report theme</span>
            <select className="v-input" value={settings.reportTheme} onChange={(event) => updateSettings({ reportTheme: event.target.value as 'light' | 'dark' })}>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </label>
        </div>
        <p className="field-hint">Stored locally. Server-side tenant white-label values come from the billing API.</p>
      </Card>

      <Card>
        <CardHeader title="Deployment identity" subtitle={metaStatus === 'live' ? 'Read live from /api/v1/meta' : 'Backend metadata unavailable — local build values shown'} icon={SettingsIcon} />
        <div className="metric-tiles">
          <div className="v-metric-tile"><span>Product</span><strong>{meta.name}</strong></div>
          <div className="v-metric-tile"><span>Version</span><strong>{meta.version}</strong></div>
          <div className="v-metric-tile"><span>Sections</span><strong>{meta.enterprise_sections}</strong></div>
          <div className="v-metric-tile"><span>Routers</span><strong>{metaStatus === 'live' ? meta.routers : '\u2014'}</strong></div>
        </div>
        {meta.search_chain
          ? <p className="v-muted" style={{ marginTop: 10 }}>{meta.search_chain}</p>
          : <DataState status="unavailable" title="Provider chain unavailable" message="The /meta endpoint did not respond. No fallback chain is presented as live." requires="GET /api/v1/meta" />}
      </Card>

      <Card>
        <CardHeader title="Research & methodology" subtitle="How external claims are handled" icon={SettingsIcon} />
        <p className="v-muted">External research is optional context, never a substitute for a measured signal. Any statistic shown in the product must carry a publisher, date and link; otherwise it is removed.</p>
        <MethodologyNote />
      </Card>

      <Card>
        <CardHeader title="Data policy" subtitle="Non-negotiable product rules" icon={SettingsIcon} />
        <p className="v-muted">{PROVENANCE_COPY}</p>
        <div className="quick-actions">
          <Badge tone="good">Real data only</Badge>
          <Badge tone="good">No fabricated metrics</Badge>
          <Badge tone="good">Evidence-linked claims</Badge>
          <Badge tone="good">Unavailable is a valid state</Badge>
        </div>
      </Card>
    </>
  );
}
