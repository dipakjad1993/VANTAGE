import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, PageHeader } from '../components/ui';

export default function NotFound() {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  return (
    <>
      <PageHeader eyebrow="Route unavailable" title="Page not found" subtitle={`No VANTAGE surface is registered at ${location.pathname}.`} />
      <form
        className="not-found-search"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = query.trim();
          navigate(trimmed ? `/modules?q=${encodeURIComponent(trimmed)}` : '/overview');
        }}
      >
        <Search size={15} aria-hidden="true" />
        <input className="v-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a module or page…" aria-label="Search VANTAGE" />
        <button type="submit" className="btn btn-ghost">Search</button>
      </form>
      <EmptyState
        title="Back to verified data"
        message="Return to Overview, open the command palette with Ctrl/Cmd + K, or search the 42 modules."
        action={<Link to="/overview" className="btn btn-primary">Go to Overview</Link>}
      />
    </>
  );
}
