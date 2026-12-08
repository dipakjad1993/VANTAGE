import { useId } from 'react';
import { BookOpen } from 'lucide-react';

/**
 * Inline citation for any external research claim.
 *
 * VANTAGE's rule is "no uncited numbers". If you must quote a statistic, wrap it:
 *   <Footnote source="Publisher / paper title" date="2026-03" href="https://…">42%</Footnote>
 *
 * Renders a superscript marker that expands an accessible source note. Without a
 * href it still shows the source + date, so the claim is never orphaned.
 */
export function Footnote({
  children,
  source,
  date,
  href,
}: {
  children: React.ReactNode;
  source: string;
  date?: string;
  href?: string;
}) {
  const id = useId();
  return (
    <span className="v-footnote">
      {children}
      <sup>
        <a href={`#${id}`} aria-describedby={`${id}-note`} aria-label={`Source: ${source}`}>
          <BookOpen size={11} aria-hidden="true" />
        </a>
      </sup>
      <span id={`${id}-note`} role="note" className="v-footnote-note">
        {href ? <a href={href} target="_blank" rel="noopener noreferrer">{source}</a> : source}
        {date ? ` · ${date}` : ''}
      </span>
      <span id={id} className="sr-only">{source}{date ? `, ${date}` : ''}</span>
    </span>
  );
}

/** A short, honest methodology statement for pages that discuss research. */
export function MethodologyNote({ children }: { children?: React.ReactNode }) {
  return (
    <p className="v-methodology">
      <BookOpen size={13} aria-hidden="true" /> {children || 'External research is cited with a publisher and date. Uncited numbers are removed rather than presented as measured.'}
    </p>
  );
}
