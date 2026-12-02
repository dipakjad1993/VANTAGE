import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import IntakeForm, { emptyIntake, type IntakeState } from './IntakeForm';
import { runAnalysis, pollAnalysisUntilDone, latestAnalysis } from '../services/api';
import { useApp } from '../context/AppContext';
import { PageHeader, Card, LoadingBlock, DataState } from '../components/ui';
import { Play, Sparkles } from 'lucide-react';

export default function RunPage() {
  const [intake, setIntake] = useState<IntakeState>(emptyIntake);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const { refreshBrands, selectBrand, notify } = useApp();
  const navigate = useNavigate();

  const handleRun = async () => {
    setBusy(true);
    setError(null);
    setProgress(null);
    try {
      const start = await runAnalysis(intake);
      const final = await pollAnalysisUntilDone(start.brand_id, (p) => setProgress(p), 2000);
      if (final?.status === 'failed' || final?.status === 'error') {
        throw new Error(final?.reason || final?.error || 'Analysis failed');
      }
      const brands = await refreshBrands();
      const match = brands.find((b) => b.id === start.brand_id) ?? brands[0];
      if (match) selectBrand(match.id);
      // ensure latest is cached server-side; ignore result
      if (match) await latestAnalysis(match.id).catch(() => null);
      notify('Analysis complete. Dashboards updated with live data.', 'success');
      navigate('/overview');
    } catch (e: any) {
      setError(e?.message || 'Analysis failed');
      notify(e?.message || 'Analysis failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Run engine"
        title={<>New <span className="gradient-text">VANTAGE</span> analysis</>}
        subtitle="42-section entity-first off-page intelligence. Real data only - missing signals return honest unavailable states."
        actions={
          <button type="button" className="btn btn-primary" onClick={handleRun} disabled={busy}>
            {busy ? <><Sparkles size={15} className="animate-spin" /> Running&hellip;</> : <><Play size={15} /> Run analysis</>}
          </button>
        }
      />

      {error && <DataState status="error" title="Analysis error" message={error} />}
      {busy && (
        <Card>
          <LoadingBlock label={progress?.message || 'Running analysis\u2026'} />
          {typeof progress?.percent === 'number' && (
            <div style={{ marginTop: 12 }}>
              <div className="v-progress" role="progressbar" aria-valuenow={Math.round(progress.percent)} aria-valuemin={0} aria-valuemax={100}>
                <div className="v-progress-fill" style={{ width: `${Math.max(0, Math.min(100, progress.percent))}%` }} />
              </div>
              <p className="v-muted" style={{ marginTop: 8, fontSize: 13 }}>{Math.round(progress.percent)}% complete</p>
            </div>
          )}
        </Card>
      )}

      <IntakeForm value={intake} onChange={setIntake} onSubmit={handleRun} busy={busy} />
    </>
  );
}
