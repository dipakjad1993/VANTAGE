import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Search, X } from 'lucide-react';
import { APP, NAV_SECTIONS } from '../config/app';
import { FEATURES } from '../data/features';

interface Command {
  label: string;
  description: string;
  group: string;
  to: string;
}

const COMMANDS: Command[] = [
  { label: 'Explore sample run (demo)', description: 'A populated, clearly-labelled sample of the whole product', group: 'Start here', to: '/demo' },
  ...NAV_SECTIONS.flatMap((section) =>
    section.items.map((item) => ({ label: item.label, description: item.hint, group: section.label, to: item.to })),
  ),
  ...FEATURES.map((feature) => ({
    label: feature.name,
    description: feature.tagline || feature.what,
    group: `Module ${feature.num} / ${APP.sections}`,
    to: `/modules/${feature.key}`,
  })),
];

function optionId(index: number): string {
  return `command-option-${index}`;
}

export default function CommandPalette({
  open,
  onClose,
  initialQuery = '',
}: {
  open: boolean;
  onClose: () => void;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const navigate = useNavigate();

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMANDS.slice(0, 12);
    const words = q.split(/\s+/);
    return COMMANDS.filter((command) => {
      const haystack = `${command.label} ${command.description} ${command.group}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    }).slice(0, 20);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement as HTMLElement | null;
    setQuery(initialQuery);
    setActive(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previous;
      restoreRef.current?.focus?.();
    };
  }, [open, initialQuery]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;

  const go = (to: string) => {
    navigate(to);
    onClose();
  };

  const trapFocus = (event: React.KeyboardEvent) => {
    if (event.key !== 'Tab') return;
    const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
      'input, button, [href], select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    if (!focusables || focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter' && results[active]) {
      event.preventDefault();
      go(results[active].to);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActive(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActive(Math.max(0, results.length - 1));
    } else {
      trapFocus(event);
    }
  };

  return (
    <div className="command-scrim" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="command-input-row">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search pages, ${APP.sections} modules, signals and actions…`}
            aria-label="Search VANTAGE commands"
            aria-controls="command-results"
            aria-activedescendant={results[active] ? optionId(active) : undefined}
            aria-autocomplete="list"
            role="combobox"
            aria-expanded="true"
          />
          <kbd>Esc</kbd>
        </div>
        <div id="command-results" ref={listRef} className="command-results" role="listbox" aria-label="Results">
          {results.length === 0 && (
            <p className="v-muted command-empty">No match. Try a module name, a signal or a page.</p>
          )}
          {results.map((command, index) => (
            <div
              id={optionId(index)}
              role="option"
              aria-selected={index === active}
              data-index={index}
              key={`${command.group}-${command.label}`}
              className={`command-result ${index === active ? 'active' : ''}`}
              onMouseEnter={() => setActive(index)}
              onClick={() => go(command.to)}
              tabIndex={-1}
            >
              <span className="command-result-copy">
                <strong>{command.label}</strong>
                <small>{command.description}</small>
              </span>
              <span className="command-result-group">{command.group}</span>
              {index === active && <CornerDownLeft size={14} aria-hidden="true" />}
            </div>
          ))}
        </div>
        <div className="command-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>↵</kbd> open</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}><X size={13} /> Close</button>
        </div>
      </div>
    </div>
  );
}
