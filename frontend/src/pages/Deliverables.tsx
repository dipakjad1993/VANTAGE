import { useMemo } from 'react';
import { APP } from '../config/app';
import ExecSummary from './deliverables/ExecSummary';
import Output1 from './deliverables/Output1';
import Output2 from './deliverables/Output2';
import Output3 from './deliverables/Output3';
import Output4 from './deliverables/Output4';
import Output5 from './deliverables/Output5';
import Appendix from './deliverables/Appendix';
import { vectorIndexFrom } from './deliverables/primitives';

interface Props {
  summary: Record<string, any>;
  sections: Record<string, any>;
  brandId?: number | null;
  brandName?: string;
  brandDomain?: string;
}

export default function Deliverables({ summary, sections, brandId, brandName, brandDomain }: Props) {
  const health = useMemo(() => {
    let ok = 0, un = 0, er = 0;
    for (const k of Object.keys(sections || {})) {
      const s: any = (sections as any)[k];
      if (s?.status === 'ok') ok++;
      else if (s?.status === 'unavailable') un++;
      else if (s?.status === 'error') er++;
    }
    const total = Object.keys(sections || {}).length || APP.sections;
    return { ok, un, er, total };
  }, [sections]);

  const signalBars = useMemo(() => {
    const pick: Array<{ name: string; value: number }> = [];
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    const sos = num((sections as any)?.revenue_sim?.share_of_search_branded_query);
    const aeoS = num((sections as any)?.aeo?.aeo_score);
    const kgC = num((sections as any)?.kg_arbitrage?.triple_coverage_pct);
    const ent = num((sections as any)?.anchor_entropy?.normalized_entropy);
    const ftcS = num((sections as any)?.ftc_compliance?.ftc_score);
    const vecI = vectorIndexFrom((sections as any)?.vector_mapping ?? {});
    if (sos !== null) pick.push({ name: 'SoS branded %', value: sos });
    if (aeoS !== null) pick.push({ name: 'AEO score', value: aeoS });
    if (kgC !== null) pick.push({ name: 'KG coverage %', value: kgC });
    if (ent !== null) pick.push({ name: 'Anchor entropy ×100', value: Math.round(ent * 1000) / 10 });
    if (ftcS !== null) pick.push({ name: 'FTC score', value: ftcS });
    if (typeof vecI === 'number') pick.push({ name: 'Vector index', value: vecI });
    const hookC = num((sections as any)?.pr_hooks?.hook_count);
    if (hookC !== null) pick.push({ name: 'PR hooks', value: hookC });
    const unlC = num((sections as any)?.unlinked_citations?.unlinked_count);
    if (unlC !== null) pick.push({ name: 'Unlinked', value: unlC });
    return pick;
  }, [sections]);

  const openRisks = useMemo(() => {
    const ftc: any = (sections as any)?.ftc_compliance ?? {};
    const pbn: any = (sections as any)?.pbn_detector ?? {};
    return (Number(ftc?.total_compliance_issues) || 0) + (Number(pbn?.suspicious_count) || 0);
  }, [sections]);

  return (
    <div className="deliverables">
      <ExecSummary
        summary={summary}
        sections={sections}
        brandId={brandId}
        brandName={brandName}
        brandDomain={brandDomain}
        health={health}
        signalBars={signalBars}
        openRisks={openRisks}
      />
      <Output1 sections={sections} />
      <Output2 sections={sections} />
      <Output3 sections={sections} brandName={brandName} brandDomain={brandDomain} />
      <Output4 sections={sections} />
      <Output5 sections={sections} brandName={brandName} brandDomain={brandDomain} />
      <Appendix sections={sections} health={health} brandId={brandId} brandName={brandName} />
    </div>
  );
}
