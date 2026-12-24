import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import IntakeForm, { emptyIntake, type IntakeState } from './IntakeForm';
import { runAnalysis, pollAnalysisUntilDone, latestAnalysis, loadIntakeDraft, saveIntakeDraft, cancelAnalysis } from '../services/api';
import { useApp } from '../context/AppContext';
import { PageHeader, Card, LoadingBlock, DataState, ProgressBar } from '../components/ui';
import { Save } from 'lucide-react';

const DRAFT_ID = 'vantage-intake-draft';

function progressView(progress: any): { percent: number | null; label: string } {
  if (!progress) return { percent: null, label: 'Starting analysis…' };
  if (typeof progress.percent === 'number') {
    return { percent: progress.percent, label: progress.message || 'Running analysis…' };
  }
  const index = Number(progress.module_index || 0);
  const total = Number(progress.total_modules || 0);
  const percent = total > 0 ? Math.min(100, Math.round(((index + 1) / total) * 100)) : null;
  const label = progress.current_module_label || progress.current_module
    ? `${String(progress.current_module_label || progress.current_module).slice(0, 80)}`
    : progress.status === 'running' ? 'Running analysis…' : 'Collecting live evidence…';
  return { percent, label };
}

export default function RunPage() {
  const [intake, setIntake] = useState<IntakeState>(emptyIntake);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const cancelled = useRef(false);
  const { refreshBrands, selectBrand, notify } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    loadIntakeDraft(DRAFT_ID).then((response) => {
      if (response?.draft?.value) setIntake(response.draft.value);
    }).catch(() => undefined);
  }, []);

  const handleSaveDraft = async () => {
    try {
      await saveIntakeDraft(DRAFT_ID, intake);
      notify('Analysis setup draft saved.', 'success');
    } catch (caught: any) {
      notify(caught?.message || 'Could not save draft', 'error');
    }
  };

  const handleStop = async () => {
    cancelled.current = true;
    notify('Stopping the server run after the current module…', 'info');
    if (progress?.brand_id) {
      try {
        await cancelAnalysis(Number(progress.brand_id));
      } catch (caught: any) {
        notify(caught?.message || 'The server cancellation request failed', 'error');
      }
    }
  };

  const handleRun = async () => {
    cancelled.current = false;
    setBusy(true);
    setError(null);
    setProgress(null);
    try {
      const start = await runAnalysis(intake);
      const final = await pollAnalysisUntilDone(start.brand_id, (p) => setProgress(p), 2000, 360000, () => cancelled.current);
      if (final?.status === 'cancelled') {
        notify('Analysis stopped. No dashboards were changed.', 'info');
        return;
      }
      if (final?.status === 'timeout') throw new Error('Analysis exceeded the 6-minute wait. The run may still finish server-side; check Runs & Deltas.');
      if (final?.status === 'failed' || final?.status === 'error') {
        throw new Error(final?.reason || final?.error || 'Analysis failed');
      }
      const brands = await refreshBrands();
      const match = brands.find((brand) => brand.id === start.brand_id) ?? brands[0];
      if (match) selectBrand(match.id);
      if (match) await latestAnalysis(match.id).catch(() => null);
      notify('Analysis complete. Dashboards updated with live data.', 'success');
      navigate('/overview');
    } catch (caught: any) {
      setError(caught?.message || 'Analysis failed');
      notify(caught?.message || 'Analysis failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const view = progressView(progress);

  return (
    <>
      <PageHeader
        eyebrow="Run engine"
        title={<>New <span className="gradient-text">VANTAGE</span> analysis</>}
        subtitle="42-section entity-first off-page intelligence. Real data only — missing signals return honest unavailable states."
        actions={
          busy ? (
            <button type="button" className="btn btn-ghost" onClick={handleStop}>
              Stop run
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={handleSaveDraft}><Save size={15} /> Save draft</button>
          )
        }
      />

      {error && <DataState status="error" title="Analysis error" message={error} requires="Backend analysis engine" />}
      {busy && (
        <Card>
          <LoadingBlock label={view.label} />
          {view.percent !== null && (
            <div style={{ marginTop: 12 }}>
              <ProgressBar value={view.percent} label="Analysis progress" />
              <p className="v-muted" style={{ marginTop: 8, fontSize: 13 }}>{view.percent}% complete · {view.label}</p>
            </div>
          )}
          {progress?.eta_secs != null && <p className="field-hint">Estimated {Math.round(Number(progress.eta_secs))}s remaining.</p>}
        </Card>
      )}

      <IntakeForm value={intake} onChange={setIntake} onSubmit={handleRun} busy={busy} />
    </>
  );
}
