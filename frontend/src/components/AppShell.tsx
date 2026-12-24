import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Boxes, Command, FileText, History, LayoutDashboard, ListChecks, Menu, Network,
  PenTool, Play, Plug, Search, Server, Settings, ShieldAlert, ShieldCheck,
  Sparkles, X,
} from 'lucide-react';
import { APP, NAV_SECTIONS } from '../config/app';
import { useApp } from '../context/AppContext';
import { useRole } from '../context/RoleContext';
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
  const {
    meta, metaStatus, brands, brandsLoading, selectedBrand, selectedBrandId,
    selectBrand, toasts, dismissToast,
  } = useApp();
  const { allowed } = useRole();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setMobileOpen(false), [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => {
      sidebarRef.current?.querySelector<HTMLElement>('button, a, select')?.focus();
    }, 0);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !sidebarRef.current) return;
      const focusable = Array.from(sidebarRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      (previouslyFocused || menuButtonRef.current)?.focus?.();
    };
  }, [mobileOpen]);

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

  const onBrandChange = (value: string) => {
    if (value === '__new') {
      navigate('/run');
      return;
    }
    selectBrand(value ? Number(value) : null);
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">Skip to main content</a>

      <div
        className={`sidebar-scrim ${mobileOpen ? 'show' : ''}`}
        onClick={() => setMobileOpen(false)}
        onKeyDown={(event) => { if (event.key === 'Escape') setMobileOpen(false); }}
        aria-hidden="true"
      />

      <aside
        ref={sidebarRef}
        className={`sidebar vantage-sidebar ${mobileOpen ? 'open' : ''}`}
        aria-label="Primary navigation"
        role={mobileOpen ? 'dialog' : undefined}
        aria-modal={mobileOpen ? true : undefined}
      >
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
            <button ref={menuButtonRef} type="button" className="icon-btn mobile-menu-btn" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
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
          </div>
        </header>

        <div className="v-context-bar">
          <Breadcrumbs />
          <span className="v-context-source">
            <span className={`status-dot ${metaStatus === 'live' ? '' : 'warn'}`} aria-hidden="true" />
            {' '}{selectedBrand ? `${selectedBrand.name} · ` : 'No active brand · '}
            {metaStatus === 'live' ? 'API live' : metaStatus === 'loading' ? 'Connecting' : 'API offline'} ·{' '}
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
