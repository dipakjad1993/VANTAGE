import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Boxes, Command, FileText, History, LayoutDashboard, ListChecks, Menu, Network,
  PenTool, Play, Plug, Search, Server, Settings, ShieldAlert, ShieldCheck,
  Sparkles, X,
} from 'lucide-react';
import {
  APP, NAV_SECTIONS, ROLE_VIEWS, WORKFLOW_STEPS, stageForPath, type RoleKey,
} from '../config/app';
import { useApp } from '../context/AppContext';
import { useRole } from '../context/RoleContext';
import ThemeToggle from './ThemeToggle';
import CommandPalette from './CommandPalette';
import Breadcrumbs from './Breadcrumbs';

const ICONS: Record<string, React.ComponentType<{ size?: number | string; className?: string }>> = {
  LayoutDashboard,
  Sparkles,
  Network,
  PenTool,
  ShieldAlert,
  Server,
  Boxes,
  History,
  Play,
  ListChecks,
  FileText,
  Plug,
  Settings,
  ShieldCheck,
};

export default function AppShell() {
  const { meta, metaStatus, brands, brandsLoading, selectedBrandId, selectBrand, toasts, dismissToast } = useApp();
  const { role, setRole, allowed } = useRole();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => setMobileOpen(false), [location.pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const navSections = useMemo(
    () => NAV_SECTIONS.map((section) => ({
      ...section,
      items: allowed.length === 0 ? section.items : section.items.filter((item) => allowed.includes(item.to)),
    })).filter((section) => section.items.length > 0),
    [allowed],
  );

  const changeRole = (value: RoleKey) => {
    setRole(value);
    const nextPaths = ROLE_VIEWS[value].paths;
    // Empty path list = unrestricted persona (full workspace / admin).
    if (nextPaths.length > 0 && !nextPaths.some((p) => location.pathname === p || location.pathname.startsWith(`${p}/`))) {
      navigate(nextPaths[0]);
    }
  };

  const onBrandChange = (value: string) => {
    if (value === '__new') {
      navigate('/run');
      return;
    }
    selectBrand(value ? Number(value) : null);
  };

  const activeStage = stageForPath(location.pathname);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">Skip to main content</a>

      <div
        className={`sidebar-scrim ${mobileOpen ? 'show' : ''}`}
        onClick={() => setMobileOpen(false)}
        onKeyDown={(event) => { if (event.key === 'Escape') setMobileOpen(false); }}
        aria-hidden="true"
      />

      <aside className={`sidebar vantage-sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true"><Sparkles size={19} /></div>
          <div className="sidebar-brand-copy">
            <div className="sidebar-brand-name">{APP.name}</div>
            <div className="sidebar-brand-sub">Off-Page Intelligence</div>
          </div>
          <button type="button" className="sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-workflow" aria-label="Workflow progress">
          {WORKFLOW_STEPS.map((step, index) => (
            <button
              type="button"
              key={step.key}
              className={`workflow-step ${activeStage === step.key ? 'active' : ''}`}
              onClick={() => navigate(step.to)}
              aria-current={activeStage === step.key ? 'step' : undefined}
            >
              <span className="workflow-index">{index + 1}</span>
              <span>{step.label}</span>
            </button>
          ))}
        </div>

        <nav className="sidebar-nav">
          {navSections.map((section) => (
            <div key={section.label} className="nav-section">
              <div className="nav-section-label">{section.label}</div>
              {section.items.map((item) => {
                const Icon = ICONS[item.icon] || LayoutDashboard;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={item.hint}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="sidebar-version">
            <span>{APP.name} v{meta.version}</span>
            <span>{meta.enterprise_sections} sections</span>
          </div>
          <div className="sidebar-rule">{meta.rule || APP.rule}</div>
        </div>
      </aside>

      <div className="app-main">
        <header className="v-topbar">
          <div className="v-topbar-left">
            <button type="button" className="icon-btn mobile-menu-btn" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu size={19} />
            </button>

            <label className="brand-switcher" title="Active brand">
              <span className="sr-only">Active brand</span>
              <select
                value={selectedBrandId ?? ''}
                onChange={(event) => onBrandChange(event.target.value)}
                disabled={brandsLoading}
              >
                {brands.length === 0 && <option value="">{brandsLoading ? 'Loading brands…' : 'No brands yet'}</option>}
                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>{brand.name} ({brand.domain})</option>
                ))}
                <option value="__new">+ Register a new brand</option>
              </select>
            </label>

            <button
              type="button"
              className="global-search global-search-trigger"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette (Ctrl or Command + K)"
            >
              <Search size={15} aria-hidden="true" />
              <span className="global-search-placeholder">Search pages, modules, signals…</span>
              <span className="command-trigger" aria-hidden="true"><Command size={14} /> K</span>
            </button>
          </div>

          <div className="v-topbar-right">
            <Link to="/run" className="btn btn-primary btn-sm new-analysis-btn"><Play size={14} /> New analysis</Link>
            <label className="role-switcher" title="Persona preview — not server-enforced RBAC">
              <span className="sr-only">Persona preview</span>
              <select value={role} onChange={(event) => changeRole(event.target.value as RoleKey)}>
                {Object.entries(ROLE_VIEWS).map(([key, view]) => <option key={key} value={key}>{view.label}</option>)}
              </select>
            </label>
            <span className={`status-badge ${metaStatus === 'live' ? 'active' : 'idle'}`} title={`Product metadata: ${metaStatus}`}>
              <span className="status-dot" aria-hidden="true" />
              {metaStatus === 'live' ? 'Live' : metaStatus === 'loading' ? 'Connecting' : 'API offline'}
            </span>
            <ThemeToggle />
            <div className="v-avatar" title="Workspace admin">VA</div>
          </div>
        </header>

        <div className="v-context-bar">
          <Breadcrumbs />
          <span className="v-context-source">
            <span className={`status-dot ${metaStatus === 'live' ? '' : 'warn'}`} aria-hidden="true" />
            {' '}Real data only · evidence-linked ·{' '}
            <Link to="/integrations">provider chain &amp; data policy</Link>
          </span>
        </div>

        <main id="main-content" className="app-content" tabIndex={-1}>
          <Outlet />
        </main>

        <footer className="app-footer">
          <span>{APP.fullName} · v{meta.version}</span>
          <span>
            <Link to="/settings">Data policy</Link> · <Link to="/integrations">Integrations</Link> · <Link to="/admin">Governance</Link>
          </span>
        </footer>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      <div className="v-toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`v-toast ${toast.type}`}>
            <span>{toast.message}</span>
            <button type="button" onClick={() => dismissToast(toast.id)} aria-label="Dismiss notification">
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
