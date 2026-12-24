import { useState, type FormEvent } from 'react';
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
  const [step, setStep] = useState(0);
  const [validation, setValidation] = useState('');
  const steps = [
    { label: 'Brand identity', hint: 'Required entity and domain' },
    { label: 'Technical', hint: 'Optional provider and API context' },
    { label: 'Listening', hint: 'Sources and listening streams' },
    { label: 'Governance', hint: 'Risk and compliance guardrails' },
  ];
  const set: Setter = (k, v) => onChange({ ...value, [k]: v });
  const setSpoke: SpokeSetter = (i, k, v) => {
    const spokes = value.spokes.map((s, j) => (j === i ? { ...s, [k]: v } : s));
    set('spokes', spokes);
  };
  const toggle: Toggler = (key, v) => {
    const arr = value[key] as string[];
    set(key, (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]) as IntakeState[typeof key]);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step === 0 && !value.domain.trim()) {
      setValidation('Enter the canonical brand domain before continuing.');
      return;
    }
    setValidation('');
    if (step < steps.length - 1) {
      setStep((current) => current + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    onSubmit?.();
  };

  return (
    <form
      className="intake-form"
      onSubmit={submit}
      aria-label="Brand intake"
    >
      <div className="intake-form-head">
        <div>
          <strong>Analysis setup · Step {step + 1} of {steps.length}</strong>
          <p className="field-hint">{steps[step].hint}. Provider credentials are configured server-side.</p>
        </div>
        <span className="intake-progress" aria-live="polite">{Math.round(((step + 1) / steps.length) * 100)}% complete</span>
      </div>

      <nav className="intake-step-nav" aria-label="Analysis setup steps">
        {steps.map((item, index) => (
          <button
            type="button"
            key={item.label}
            className={step === index ? 'active' : ''}
            aria-current={step === index ? 'step' : undefined}
            onClick={() => { setValidation(''); setStep(index); }}
          >
            <span>{index + 1}</span>{item.label}
          </button>
        ))}
      </nav>

      {validation && <div className="intake-validation" role="alert">{validation}</div>}

      {step === 0 && <UrlFetchBar value={value} onChange={onChange} />}

      {step === 0 && <div className="intake-warning">
        <strong>Honest-data mode.</strong> This tool never fabricates results. Fields below are stored per brand and
        used to scope real analysis. Provider keys also read from <code>.env</code> (see <code>config/.env.example</code>).
        Modules without configured live sources report an explicit "no data" state instead of inventing numbers.
      </div>}

      {step === 0 && <CoreEntitySection value={value} set={set} setSpoke={setSpoke} />}
      {step === 1 && <TechnicalSection value={value} set={set} />}
      {step === 2 && <ListeningSection value={value} set={set} toggle={toggle} />}
      {step === 3 && <GovernanceSection value={value} set={set} toggle={toggle} />}

      <div className="intake-form-foot">
        <p className="field-hint">VANTAGE only reports signals it can verify from live sources. Unavailable modules stay unavailable. <Link to="/integrations" className="inline-link">Provider status</Link></p>
        <div className="intake-form-actions">
          {step > 0 && <button type="button" className="btn btn-ghost" onClick={() => setStep((current) => current - 1)}>Back</button>}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Starting analysis…' : step < steps.length - 1 ? 'Continue' : 'Save intake & run analysis'}
          </button>
        </div>
      </div>
    </form>
  );
}
