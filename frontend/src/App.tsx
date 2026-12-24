import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { SettingsProvider } from './context/SettingsContext';
import { RoleProvider, useRole } from './context/RoleContext';
import { AppProvider } from './context/AppContext';
import AppShell from './components/AppShell';
import ErrorBoundary from './components/ErrorBoundary';
import { Link } from 'react-router-dom';
import { EmptyState, PageHeader, Skeleton } from './components/ui';

const Overview = lazy(() => import('./pages/Overview'));
const RunPage = lazy(() => import('./pages/RunPage'));
const Demo = lazy(() => import('./pages/Demo'));
const AiVisibility = lazy(() => import('./pages/AiVisibility'));
const EntityGraph = lazy(() => import('./pages/EntityGraph'));
const PrMentions = lazy(() => import('./pages/PrMentions'));
const RiskCompliance = lazy(() => import('./pages/RiskCompliance'));
const TechnicalGeo = lazy(() => import('./pages/TechnicalGeo'));
const Runs = lazy(() => import('./pages/Runs'));
const ModuleExplorer = lazy(() => import('./pages/ModuleExplorer'));
const DeliverablesPage = lazy(() => import('./pages/DeliverablesPage'));
const ActionCenter = lazy(() => import('./pages/ActionCenter'));
const ReportBuilder = lazy(() => import('./pages/ReportBuilder'));
const Integrations = lazy(() => import('./pages/Integrations'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const Admin = lazy(() => import('./pages/Admin'));
const NotFound = lazy(() => import('./pages/NotFound'));

function PageFallback() {
  return (
    <div className="page-fallback">
      <Skeleton width="38%" height={11} />
      <Skeleton width="62%" height={30} />
      <div className="page-fallback-grid"><Skeleton count={4} height={96} /></div>
    </div>
  );
}

function AppAlias() {
  const location = useLocation();
  const path = location.pathname.replace(/^\/app/, '') || '/overview';
  return <Navigate to={`${path}${location.search}${location.hash}`} replace />;
}

function Protected({ children }: { children: React.ReactNode }) {
  const { canAccess, role } = useRole();
  const location = useLocation();
  if (canAccess(location.pathname)) return <>{children}</>;
  return (
    <>
      <PageHeader eyebrow="Access" title="View not available in this role" subtitle={`Current role view: ${role}. Switch roles in the top bar to open this surface.`} />
      <EmptyState
        title="Restricted surface"
        message="Your role view does not include this workspace. Nothing was loaded or changed."
        action={<Link to="/overview" className="btn btn-primary">Go to Overview</Link>}
      />
    </>
  );
}

export default function App() {
  useEffect(() => {
    const connection = (navigator as Navigator & {
      connection?: {
        saveData?: boolean;
        effectiveType?: string;
        addEventListener?: (type: string, listener: () => void) => void;
        removeEventListener?: (type: string, listener: () => void) => void;
      };
    }).connection;
    const update = () => {
      const lowBandwidth = Boolean(
        connection?.saveData ||
        connection?.effectiveType === 'slow-2g' ||
        connection?.effectiveType === '2g',
      );
      document.documentElement.dataset.lowBandwidth = String(lowBandwidth);
    };
    update();
    connection?.addEventListener?.('change', update);
    return () => connection?.removeEventListener?.('change', update);
  }, []);

  return (
    <ThemeProvider>
      <SettingsProvider>
        <AppProvider>
          <BrowserRouter>
            <RoleProvider>
              <ErrorBoundary label="The application shell could not render">
                <Suspense fallback={<PageFallback />}>
                  <Routes>
                    <Route element={<AppShell />}>
                      <Route path="/" element={<Navigate to="/overview" replace />} />
                      <Route path="/app/*" element={<AppAlias />} />
                      <Route path="/overview" element={<Protected><Overview /></Protected>} />
                      <Route path="/run" element={<Protected><RunPage /></Protected>} />
                      <Route path="/demo" element={<Demo />} />
                      <Route path="/ai-visibility" element={<Protected><AiVisibility /></Protected>} />
                      <Route path="/entity" element={<Protected><EntityGraph /></Protected>} />
                      <Route path="/pr-mentions" element={<Protected><PrMentions /></Protected>} />
                      <Route path="/risk" element={<Protected><RiskCompliance /></Protected>} />
                      <Route path="/technical" element={<Protected><TechnicalGeo /></Protected>} />
                      <Route path="/runs" element={<Protected><Runs /></Protected>} />
                      <Route path="/runs/:runId" element={<Protected><Runs /></Protected>} />
                      <Route path="/modules" element={<Protected><ModuleExplorer /></Protected>} />
                      <Route path="/modules/:key" element={<Protected><ModuleExplorer /></Protected>} />
                      <Route path="/deliverables" element={<Protected><DeliverablesPage /></Protected>} />
                      <Route path="/deliverables/:runId" element={<Protected><DeliverablesPage /></Protected>} />
                      <Route path="/actions" element={<Protected><ActionCenter /></Protected>} />
                      <Route path="/reports" element={<Protected><ReportBuilder /></Protected>} />
                      <Route path="/integrations" element={<Protected><Integrations /></Protected>} />
                      <Route path="/settings" element={<Protected><SettingsPage /></Protected>} />
                      <Route path="/admin" element={<Protected><Admin /></Protected>} />
                      <Route path="*" element={<NotFound />} />
                    </Route>
                  </Routes>
                </Suspense>
              </ErrorBoundary>
            </RoleProvider>
          </BrowserRouter>
        </AppProvider>
      </SettingsProvider>
    </ThemeProvider>
  );
}
