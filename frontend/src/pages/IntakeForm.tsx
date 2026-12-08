import { Link } from 'react-router-dom';
import { type IntakeState, type Spokesperson, emptyIntake } from './intake/types';
import { type Setter, type SpokeSetter, type Toggler } from './intake/fields';
import UrlFetchBar from './intake/UrlFetchBar';
import CoreEntitySection from './intake/CoreEntitySection';
import TechnicalSection from './intake/TechnicalSection';
import ListeningSection from './intake/ListeningSection';
import GovernanceSection from './intake/GovernanceSection';

export { emptyIntake };
export type { IntakeState, Spokesperson };
export type { CompetitorInput } from './intake/types';

interface Props {
  value: IntakeState;
  onChange: (v: IntakeState) => void;
  onSubmit?: () => void;
  busy?: boolean;
}

export default function IntakeForm({ value, onChange, onSubmit, busy }: Props) {
  const set: Setter = (k, v) => onChange({ ...value, [k]: v });
  const setSpoke: SpokeSetter = (i, k, v) => {
    const spokes = value.spokes.map((s, j) => (j === i ? { ...s, [k]: v } : s));
    set('spokes', spokes);
  };
  const toggle: Toggler = (key, v) => {
    const arr = value[key] as string[];
    set(key, (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]) as IntakeState[typeof key]);
  };

  return (
    <form
      className="intake-form"
      onSubmit={(event) => { event.preventDefault(); onSubmit?.(); }}
      aria-label="Brand intake"
    >
      <div className="intake-form-head">
        <div>
          <strong>Intake scope</strong>
          <p className="field-hint">Fields marked as measured are stored with the brand and used to scope analysis. Provider credentials are configured server-side.</p>
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Starting analysis…' : 'Save intake & run analysis'}</button>
      </div>

      <UrlFetchBar value={value} onChange={onChange} />

      <div className="intake-warning">
        <strong>Honest-data mode.</strong> This tool never fabricates results. Fields below are stored per brand and
        used to scope real analysis. Provider keys also read from <code>.env</code> (see <code>config/.env.example</code>).
        Modules without configured live sources report an explicit "no data" state instead of inventing numbers.
      </div>

      <CoreEntitySection value={value} set={set} setSpoke={setSpoke} />
      <TechnicalSection value={value} set={set} />
      <ListeningSection value={value} set={set} toggle={toggle} />
      <GovernanceSection value={value} set={set} toggle={toggle} />

      <div className="intake-form-foot">
        <p className="field-hint">Ready to run? VANTAGE only reports signals it can verify from live sources. Unavailable modules stay unavailable. <Link to="/integrations" className="inline-link">Provider status</Link></p>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Starting analysis…' : 'Save intake & run analysis'}</button>
      </div>
    </form>
  );
}
