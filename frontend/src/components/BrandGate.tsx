import { Link } from 'react-router-dom';
import { Info, Sparkles } from 'lucide-react';
import { Card, EmptyState } from './ui';

/**
 * The single first-run surface for every dashboard.
 *
 * Instead of a bare "No brand selected" wall, each page passes the KPIs it
 * would render so a first-time visitor can see the product shape, plus two
 * clear next steps (run on your brand, or explore the labelled sample).
 */
export function NoBrandState({
  message,
  preview = [],
  icon: Icon = Info,
}: {
  message: string;
  preview?: string[];
  icon?: React.ComponentType<{ size?: number | string; className?: string }>;
}) {
  return (
    <Card>
      <EmptyState
        icon={Icon}
        title="No brand selected"
        message={message}
        action={
          <div className="quick-actions" style={{ justifyContent: 'center' }}>
            <Link to="/run" className="btn btn-primary"><Sparkles size={15} /> Register a brand &amp; run analysis</Link>
            <Link to="/demo" className="btn btn-ghost">Explore a sample run</Link>
          </div>
        }
      />
      {preview.length > 0 && (
        <>
          <p className="preview-kpis-label">This dashboard will show</p>
          <div className="preview-kpis">
            {preview.map((label) => (
              <div key={label} className="v-kpi tone-indigo preview-kpi">
                <div className="v-kpi-top"><span className="v-kpi-label">{label}</span></div>
                <div className="v-kpi-value">—</div>
                <div className="v-kpi-foot"><span>Unlocks after your first run</span></div>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
