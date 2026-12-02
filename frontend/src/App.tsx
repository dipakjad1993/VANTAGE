import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AppProvider } from './context/AppContext';
import AppShell from './components/AppShell';
import { LoadingBlock } from './components/ui';

const Overview = lazy(() => import('./pages/Overview'));
const RunPage = lazy(() => import('./pages/RunPage'));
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
  return <div style={{ padding: '3rem 0' }}><LoadingBlock label="Loading page\u2026" /></div>;
}

function AppAlias() {
  const location = useLocation();
  return <Navigate to={location.pathname.replace(/^\/app/, '') || '/overview'} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <BrowserRouter>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<Navigate to="/overview" replace />} />
                <Route path="/app/*" element={<AppAlias />} />
                <Route path="/overview" element={<Overview />} />
                <Route path="/run" element={<RunPage />} />
                <Route path="/ai-visibility" element={<AiVisibility />} />
                <Route path="/entity" element={<EntityGraph />} />
                <Route path="/pr-mentions" element={<PrMentions />} />
                <Route path="/risk" element={<RiskCompliance />} />
                <Route path="/technical" element={<TechnicalGeo />} />
                <Route path="/runs" element={<Runs />} />
                <Route path="/runs/:runId" element={<Runs />} />
                <Route path="/modules" element={<ModuleExplorer />} />
                <Route path="/modules/:key" element={<ModuleExplorer />} />
                <Route path="/deliverables" element={<DeliverablesPage />} />
                <Route path="/deliverables/:runId" element={<DeliverablesPage />} />
                <Route path="/actions" element={<ActionCenter />} />
                <Route path="/reports" element={<ReportBuilder />} />
                <Route path="/integrations" element={<Integrations />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AppProvider>
    </ThemeProvider>
  );
}
