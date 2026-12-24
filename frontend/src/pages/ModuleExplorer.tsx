import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Boxes, Search, Filter, ShieldCheck, Share2 } from 'lucide-react';
import { FEATURES, type FeatureDef } from '../data/features';
import { APP, PROVENANCE_COPY } from '../config/app';
import { freshnessLabel, sourceUrls, type AnalysisResult, type ModuleSection } from '../config/evidence';
import { useApp } from '../context/AppContext';
import { useSettings } from '../context/SettingsContext';
import { safeGet, formatValue } from '../lib/http';
import {
  Badge, Card, CardHeader, CopyButton, DataState, EmptyState, EvidenceDrawer,
  FreshnessChip, LoadingBlock, PageHeader, ScoreRing,
} from '../components/ui';
import { NoBrandState } from '../components/BrandGate';

type Tier = 'all' | 'core' | 'extended';
type StatusFilter = 'all' | 'ok' | 'unavailable' | 'unscored';

export default function ModuleExplorer() {
  const { selectedBrand, selectedBrandId } = useApp();
  const { settings } = useSettings();
  const { key: pathKey } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const q = params.get('q') || '';
  const tier = (['all', 'core', 'extended'].includes(params.get('tier') || '') ? params.get('tier') : 'all') as Tier;
  const status = (['all', 'ok', 'unavailable', 'unscored'].includes(params.get('status') || '') ? params.get('status') : 'all') as StatusFilter;
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const selected = pathKey || null;
  const selectedFeature = FEATURES.find((f) => f.key === selected || String(f.num) === selected) || null;

  useEffect(() => {
    if (!selectedBrandId) return;
    let live = true;
    setLoading(true);
    safeGet<AnalysisResult>(`/analysis/results/${selectedBrandId}`).then((data) => {
      if (live) {
        setResult(data && data.status !== 'no_results' ? data : null);
        setLoading(false);
      }
    });
    return () => { live = false; };
  }, [selectedBrandId]);

  const updateParams = (patch: { q?: string; tier?: Tier; status?: StatusFilter }) => {
    const next = new URLSearchParams(params);
    if (patch.q !== undefined) {
      if (patch.q) next.set('q', patch.q); else next.delete('q');
    }
    if (patch.tier !== undefined) {
      if (patch.tier !== 'all') next.set('tier', patch.tier); else next.delete('tier');
    }
    if (patch.status !== undefined) {
      if (patch.status !== 'all') next.set('status', patch.status); else next.delete('status');
    }
    setParams(next, { replace: true });
  };

  const sectionFor = (feature: FeatureDef | null): ModuleSection | null => {
    if (!feature || !result?.sections) return null;
    const sections = result.sections;
    return sections[feature.key] || sections[feature.name] || sections[String(feature.num)] || null;
  };

  const filtered = useMemo(() => FEATURES.filter((feature) => {
    const hay = `${feature.name} ${feature.tagline} ${feature.key} ${feature.num} ${feature.what} ${feature.value}`.toLowerCase();
    const data = sectionFor(feature);
    const dataStatus = String(data?.status || '').toLowerCase();
    const statusMatch =
      status === 'all'
      || (status === 'ok' && (dataStatus === 'ok' || dataStatus === 'verified'))
      || (status === 'unavailable' && (dataStatus === 'unavailable' || dataStatus === 'error'))
      || (status === 'unscored' && !data);
    return (!q || hay.includes(q.toLowerCase()))
      && (tier === 'all' || (tier === 'core' && feature.num <= APP.coreModules) || (tier === 'extended' && feature.num > APP.coreModules))
      && statusMatch;
  }), [q, tier, status, result]);

  const moduleData = sectionFor(selectedFeature);
  const retrieved = result?.completed_at || result?.started_at || null;
  const permalink = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <>
      <PageHeader
        eyebrow="Module explorer"
        title={`${APP.sections}-section intelligence engine`}
        subtitle={PROVENANCE_COPY}
        actions={<CopyButton text={permalink} label="Copy permalink" />}
      />
      <Card>
        <div className="module-toolbar">
          <label className="v-field grow">
            <span className="sr-only">Search modules</span>
            <Search size={15} />
            <input
              value={q}
              onChange={(event) => updateParams({ q: event.target.value })}
              placeholder="Search modules by name, key, signal or outcome…"
            />
          </label>
          <label className="v-field">
            <Filter size={15} />
            <select value={tier} onChange={(event) => updateParams({ tier: event.target.value as Tier })} aria-label="Filter by tier">
              <option value="all">All tiers</option>
              <option value="core">Core {APP.coreModules}</option>
              <option value="extended">Extended {APP.extendedModules}</option>
            </select>
          </label>
          <label className="v-field">
            <Filter size={15} />
            <select value={status} onChange={(event) => updateParams({ status: event.target.value as StatusFilter })} aria-label="Filter by evidence status">
              <option value="all">All statuses</option>
              <option value="ok">Verified</option>
              <option value="unavailable">Unavailable</option>
              <option value="unscored">Not measured</option>
            </select>
          </label>
          {q && <button type="button" className="btn btn-ghost btn-sm" onClick={() => updateParams({ q: '' })}>Clear search</button>}
        </div>
        <p className="v-muted">
          Showing {filtered.length} of {FEATURES.length} modules · <FreshnessChip retrievedAt={retrieved} thresholdDays={settings.freshnessDays} />
        </p>
      </Card>

      {loading && <LoadingBlock label="Loading module results…" />}
      {!selectedBrand && <NoBrandState icon={Boxes} message="Select a brand or run an analysis to browse every module with per-module evidence, freshness and unavailable states." preview={['Module scores', 'Evidence coverage', 'Run to run deltas']} />}

      <div className="module-browser">
        <div className="module-list" aria-label="Module list">
          {filtered.map((feature) => {
            const data = sectionFor(feature);
            const score = data && typeof data.score === 'number' ? data.score : null;
            const isSelected = selected === feature.key || selected === String(feature.num);
            return (
              <Card key={feature.key} as="article" className={`module-card ${isSelected ? 'selected' : ''}`}>
                <button
                  type="button"
                  className="module-card-btn"
                  aria-current={isSelected ? 'page' : undefined}
                  aria-pressed={isSelected}
                  onClick={() => navigate(`/modules/${feature.key}${window.location.search}`)}
                >
                  <div className="module-card-top">
                    <span className="module-number">{String(feature.num).padStart(2, '0')}</span>
                    <Badge tone={feature.num > APP.coreModules ? 'info' : 'neutral'}>{feature.num > APP.coreModules ? 'Extended' : 'Core'}</Badge>
                    {score !== null && <Badge tone={score >= 70 ? 'good' : score >= 45 ? 'warn' : 'bad'}>{formatValue(score)}</Badge>}
                  </div>
                  <span className="module-card-title">{feature.name}</span>
                  <p className="v-muted">{feature.tagline}</p>
                  <div className="module-card-foot"><span>{data?.status || (data ? 'measured' : 'not run')}</span><Share2 size={13} /></div>
                </button>
              </Card>
            );
          })}
          {filtered.length === 0 && <EmptyState title="No modules match" message="Clear a filter or search for another signal." />}
        </div>

        <div className="module-detail-pane">
          {selectedFeature ? (
            <Card className="module-detail">
          <CardHeader
            title={selectedFeature.name}
            subtitle={`Module ${selectedFeature.num} of ${APP.sections} · ${selectedFeature.tagline}`}
            icon={Boxes}
            actions={moduleData ? <button type="button" className="btn btn-ghost" onClick={() => setDrawerOpen(true)}>View evidence</button> : undefined}
          />
          <div className="module-detail-grid">
            <div>
              <h3 className="module-subheading">What it measures</h3>
              <p className="v-muted">{selectedFeature.what}</p>
              <h3 className="module-subheading">How it works</h3>
              <p className="v-muted">{selectedFeature.how}</p>
              <h3 className="module-subheading">Why it matters</h3>
              <p className="v-muted">{selectedFeature.value}</p>
            </div>
            <div>
              {moduleData ? (
                <>
                  {typeof moduleData.score === 'number' && <ScoreRing score={moduleData.score} size={112} />}
                  <p>{moduleData.executive_takeaway || moduleData.assessment || moduleData.recommendation || 'No narrative summary available.'}</p>
                  <div className="quick-actions">
                    {moduleData.confidence != null && <Badge tone="info">Confidence {formatValue(moduleData.confidence)}</Badge>}
                    {moduleData.status && <Badge tone={moduleData.status === 'ok' ? 'good' : 'warn'}>{moduleData.status}</Badge>}
                    <FreshnessChip retrievedAt={moduleData.retrieved_at || retrieved} thresholdDays={settings.freshnessDays} />
                  </div>
                  {sourceUrls(moduleData).length > 0 ? (
                    <ul className="v-source-list" style={{ marginTop: 12 }}>
                      {sourceUrls(moduleData).slice(0, 12).map((url) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{url}</a></li>)}
                    </ul>
                  ) : <DataState status="unavailable" message="No live sources were linked to this module in the selected run." />}
                  {moduleData.limitations && <p className="v-muted"><ShieldCheck size={13} /> {Array.isArray(moduleData.limitations) ? moduleData.limitations.join('; ') : String(moduleData.limitations)}</p>}
                </>
              ) : (
                <DataState status="unavailable" title="Module not measured in latest run" message="Run a full analysis to populate this module. VANTAGE will not fill the gap with estimates." />
              )}
            </div>
          </div>
            </Card>
          ) : (
            <Card>
              <DataState status="info" title="Select a module" message="Choose a module from the list to inspect its method, current evidence, limitations and source links." />
            </Card>
          )}
        </div>
      </div>

      <EvidenceDrawer
        open={drawerOpen && !!moduleData}
        onClose={() => setDrawerOpen(false)}
        title={selectedFeature?.name || selected || 'Module'}
        subtitle="Raw module evidence from the latest completed run"
        data={moduleData}
      />
      {retrieved && <p className="field-hint">Latest snapshot verified {freshnessLabel(retrieved).label}.</p>}
    </>
  );
}
