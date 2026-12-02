import { FormEvent, useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, Boxes, FileText, History, LayoutDashboard, ListChecks, Menu, Network,
  PenTool, Play, Plug, Search, Server, Settings, ShieldAlert, ShieldCheck,
  Sparkles, X,
} from 'lucide-react';
import { APP, NAV_SECTIONS } from '../config/app';
import { useApp } from '../context/AppContext';
import ThemeToggle from './ThemeToggle';
import { FEATURES } from '../data/features';

const ROLES: Record<string, { label: string; paths: string[] }> = {
  all: { label: 'Full workspace', paths: [] },
  exec: { label: 'Executive', paths: ['/overview', '/ai-visibility', '/entity', '/runs', '/reports', '/actions'] },
  seo: { label: 'SEO lead', paths: ['/overview', '/ai-visibility', '/entity', '/pr-mentions', '/risk', '/technical', '/runs', '/modules', '/deliverables', '/actions', '/reports'] },
  pr: { label: 'PR & comms', paths: ['/overview', '/ai-visibility', '/entity', '/pr-mentions', '/runs', '/deliverables', '/actions', '/reports'] },
  compliance: { label: 'Risk & compliance', paths: ['/overview', '/risk', '/technical', '/runs', '/modules', '/deliverables', '/actions', '/reports'] },
  admin: { label: 'Workspace admin', paths: [] },
};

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
  const { meta, brands, brandsLoading, selectedBrandId, selectBrand, toasts, dismissToast } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<string>(() => window.localStorage.getItem('vantage:role') || 'all');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const allowed = ROLES[role]?.paths ?? [];
  const navSections = useMemo(
    () => NAV_SECTIONS.map((section) => ({
      ...section,
      items: allowed.length === 0 ? section.items : section.items.filter((item) => allowed.includes(item.to)),
    })).filter((section) => section.items.length > 0),
    [allowed],
  );

  const searchIndex = useMemo(
    () => [
      ...navSections.flatMap((section) => section.items.map((item) => ({ label: item.label, hint: item.hint, to: item.to }))),
      ...FEATURES.map((f) => ({ label: f.name, hint: f.tagline, to: `/modules?q=${encodeURIComponent(f.name)}` })),
    ],
    [navSections],
  );

  const changeRole = (value: string) => {
    setRole(value);
    window.localStorage.setItem('vantage:role', value);
    if (value === 'pr' && location.pathname === '/technical') navigate('/pr-mentions');
    if (value === 'compliance' && location.pathname === '/pr-mentions') navigate('/risk');
    if (value === 'exec' && ['/technical', '/modules', '/settings', '/admin'].includes(location.pathname)) navigate('/overview');
  };

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    const hit = searchIndex.find((item) => item.label.toLowerCase().includes(q.toLowerCase()));
    if (hit && !hit.to.includes('?q=')) {
      navigate(hit.to);
    } else {
      navigate(`/modules?q=${encodeURIComponent(q)}`);
    }
    setQuery('');
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">Skip to main content</a>

      <div className={`sidebar-scrim ${mobileOpen ? 'show' : ''}`} onClick={() => setMobileOpen(false)} aria-hidden="true" />

      <aside className={`sidebar vantage-sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true"><Sparkles size={19} /></div>
          <div className="sidebar-brand-copy">
            <div className="sidebar-brand-name">{APP.name}</div>
            <div className="sidebar-brand-sub">Off-Page Intelligence</div>
          </div>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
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
          <div className="sidebar-rule">{APP.rule}</div>
        </div>
      </aside>

      <div className="app-main">
        <header className="v-topbar">
          <div className="v-topbar-left">
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={19} />
            </button>

            <label className="brand-switcher" title="Active brand">
              <span className="sr-only">Active brand</span>
              <select
                value={selectedBrandId ?? ''}
                onChange={(e) => selectBrand(e.target.value ? Number(e.target.value) : null)}
                disabled={brandsLoading}
              >
                {brands.length === 0 && <option value="">{brandsLoading ? 'Loading brands\u2026' : 'No brands yet'}</option>}
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({b.domain})</option>
                ))}
              </select>
            </label>

            <form className="global-search" onSubmit={submitSearch} role="search">
              <Search size={15} aria-hidden="true" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search pages, modules, signals\u2026"
                aria-label="Search VANTAGE"
                list="vantage-search-index"
              />
              <datalist id="vantage-search-index">
                {searchIndex.slice(0, 80).map((item, i) => <option key={i} value={item.label} />)}
              </datalist>
            </form>
          </div>

          <div className="v-topbar-right">
            <label className="role-switcher" title="Role view">
              <span className="sr-only">Role view</span>
              <select value={role} onChange={(e) => changeRole(e.target.value)}>
                {Object.entries(ROLES).map(([key, r]) => <option key={key} value={key}>{r.label}</option>)}
              </select>
            </label>
            <span className="status-badge active">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)] animate-pulse" />
              Live
            </span>
            <button type="button" className="icon-btn" aria-label="Notifications" title="Notifications">
              <Bell size={18} />
            </button>
            <ThemeToggle />
            <div className="v-avatar" title="Workspace admin">VA</div>
          </div>
        </header>

        <main id="main-content" className="app-content" tabIndex={-1}>
          <Outlet />
        </main>

        <footer className="app-footer">
          <span>{APP.fullName} &bull; v{meta.version}</span>
          <span>{APP.acronym}</span>
          <span>{meta.enterprise_sections} sections &bull; {meta.routers} routers &bull; {APP.rule}</span>
        </footer>
      </div>

      <div className="v-toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`v-toast ${t.type}`}>
            <span>{t.message}</span>
            <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss notification">
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
