import { Link } from 'react-router-dom';
import { Settings as SettingsIcon, Moon, Sun, Save, UserRound } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { Card, CardHeader, EmptyState, PageHeader, Badge } from '../components/ui';

export default function SettingsPage() {
  const { selectedBrand, meta, notify } = useApp();
  const { theme, toggleTheme } = useTheme();

  return (
    <>
      <PageHeader eyebrow="Workspace" title="Settings" subtitle="Appearance, defaults and workspace identity for this VANTAGE deployment." />
      {!selectedBrand && <EmptyState title="No active brand" message="Register or select a brand to configure brand-specific defaults." action={<Link to="/run" className="btn btn-primary">Run analysis</Link>} />}

      <div className="overview-grid">
        <Card>
          <CardHeader title="Appearance" subtitle="Theme persists across sessions" icon={theme === 'dark' ? Moon : Sun} />
          <div className="settings-row">
            <div>
              <strong>Theme</strong>
              <p className="v-muted">Current: {theme}. Toggle for high-contrast day or night operation.</p>
            </div>
            <button type="button" className="btn btn-ghost" onClick={toggleTheme}>
              {theme === 'dark' ? <><Sun size={15} /> Light</> : <><Moon size={15} /> Dark</>}
            </button>
          </div>
        </Card>

        <Card>
          <CardHeader title="Deployment identity" subtitle="Read live from backend /meta" icon={SettingsIcon} />
          <div className="metric-tiles">
            <div className="v-metric-tile"><span>Product</span><strong>{meta.name}</strong></div>
            <div className="v-metric-tile"><span>Version</span><strong>{meta.version}</strong></div>
            <div className="v-metric-tile"><span>Sections</span><strong>{meta.enterprise_sections}</strong></div>
            <div className="v-metric-tile"><span>Routers</span><strong>{meta.routers}</strong></div>
          </div>
          <p className="v-muted" style={{ marginTop: 10 }}>{meta.search_chain}</p>
        </Card>
      </div>

      <Card>
        <CardHeader title="Brand defaults" subtitle="Applied to new analysis runs" icon={UserRound} />
        {selectedBrand ? (
          <div className="form-grid">
            <label className="v-field"><span>Active brand</span><input className="v-input" value={selectedBrand.name} readOnly /></label>
            <label className="v-field"><span>Domain</span><input className="v-input" value={selectedBrand.domain} readOnly /></label>
            <label className="v-field"><span>Wikidata</span><input className="v-input" value={selectedBrand.wikidata_id || ''} placeholder="Not set" readOnly /></label>
            <label className="v-field"><span>Knowledge Graph MID</span><input className="v-input" value={selectedBrand.kg_mid || ''} placeholder="Not set" readOnly /></label>
          </div>
        ) : <p className="v-muted">Select a brand to view defaults.</p>}
        <button type="button" className="btn btn-primary" onClick={() => notify('Workspace defaults are stored server-side. Use the API to update brand records.', 'info')}><Save size={15} /> Save defaults</button>
      </Card>

      <Card>
        <CardHeader title="Data policy" subtitle="Non-negotiable product rules" icon={SettingsIcon} />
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
