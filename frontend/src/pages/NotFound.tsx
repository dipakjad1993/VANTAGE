import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState, PageHeader } from '../components/ui';

export default function NotFound() {
  return (
    <>
      <PageHeader eyebrow="404" title="Page not found" subtitle="The route does not exist in VANTAGE." />
      <EmptyState
        icon={Compass}
        title="This page is unavailable"
        message="Use the sidebar to navigate to a live VANTAGE surface."
        action={<Link to="/overview" className="btn btn-primary">Go to Overview</Link>}
      />
    </>
  );
}
