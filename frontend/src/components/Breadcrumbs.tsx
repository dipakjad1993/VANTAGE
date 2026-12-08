import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { ROUTE_LABELS } from '../config/app';
import { FEATURES } from '../data/features';
import { useApp } from '../context/AppContext';

function segmentFor(pathname: string): string {
  if (pathname.startsWith('/runs/') && pathname !== '/runs') return 'Run snapshot';
  if (pathname.startsWith('/modules/') && pathname !== '/modules') {
    const key = pathname.slice('/modules/'.length);
    return FEATURES.find((feature) => feature.key === key)?.name || 'Module detail';
  }
  if (pathname.startsWith('/deliverables/') && pathname !== '/deliverables') return 'Deliverable set';
  return ROUTE_LABELS[pathname] || 'VANTAGE';
}

export default function Breadcrumbs() {
  const location = useLocation();
  const { selectedBrand } = useApp();
  const current = segmentFor(location.pathname);
  const rootPath = location.pathname.split('/').filter(Boolean)[0] || 'overview';
  const root = `/${rootPath}`;

  return (
    <nav className="v-breadcrumbs" aria-label="Breadcrumb">
      <Link to="/overview" aria-label="Overview home"><Home size={13} /></Link>
      <ChevronRight size={12} aria-hidden="true" />
      {selectedBrand && (
        <>
          <span className="v-breadcrumb-brand">{selectedBrand.name}</span>
          <ChevronRight size={12} aria-hidden="true" />
        </>
      )}
      {location.pathname !== root && (
        <>
          <Link to={root}>{ROUTE_LABELS[root] || rootPath}</Link>
          <ChevronRight size={12} aria-hidden="true" />
        </>
      )}
      <span aria-current="page">{current}</span>
    </nav>
  );
}
