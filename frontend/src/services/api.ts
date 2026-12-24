import { getJson, postJson } from '../lib/http';

/** Single HTTP stack for the frontend. All calls go through lib/http (fetch). */
export async function latestAnalysis(brandId: number): Promise<any> {
  return getJson(`/analysis/results/${brandId}`);
}

export async function saveIntakeDraft(draftId: string, value: any): Promise<any> {
  return postJson('/intake/drafts', { draft_id: draftId, value });
}

export async function loadIntakeDraft(draftId: string): Promise<any> {
  return getJson(`/intake/drafts/${encodeURIComponent(draftId)}`);
}

export async function cancelAnalysis(brandId: number): Promise<any> {
  return postJson(`/analysis/cancel/${brandId}`, {});
}

function split(value: unknown): string[] {
  return String(value ?? '').split(',').map((item) => item.trim()).filter(Boolean);
}

async function saveOptional(path: string, body: Record<string, unknown>): Promise<void> {
  try {
    await postJson(path, body);
  } catch {
    /* non-fatal config write; analysis still runs on live data */
  }
}

export async function runAnalysis(intake: any): Promise<{ job_id: string; brand_id: number }> {
  const domain = String(intake.domain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0];
  if (!domain) throw new Error('Enter the brand domain first.');

  const brands = await getJson<any[]>('/brands/');
  let brand = Array.isArray(brands)
    ? brands.find((candidate: any) => String(candidate.domain || '').toLowerCase() === domain)
    : null;
  if (!brand) {
    brand = await postJson<any>('/brands/', {
      name: intake.name || domain.split('.')[0],
      domain,
      description: intake.description || '',
      primary_categories: split(intake.categories),
      seed_keywords: split(intake.keywords),
    });
  }

  await saveOptional('/intake/brand-schema', {
    brand_id: brand.id,
    name: intake.name || domain.split('.')[0],
    kg_mid: intake.kgMid || '',
    wikidata_id: intake.wikidataId || '',
    crunchbase_id: intake.crunchbaseId || '',
    wikipedia_url: intake.wikipediaUrl || '',
    description: intake.description || '',
    primary_categories: split(intake.categories),
    seed_keywords: split(intake.keywords),
    official_messaging: intake.officialMessaging || null,
    topical_taxonomy: { pillars: split(intake.taxonomy), categories: split(intake.categories) },
    gsc_property_id: intake.gscProperty || '',
    ga4_property_id: intake.ga4Id || '',
    bot_crawl_api: intake.botCrawlApi || '',
    link_graph_providers: intake.linkProviders || [],
  });

  await saveOptional('/intake/scraper-config', {
    brand_id: brand.id,
    sources: intake.sources || [],
    frequency: 'daily',
    enabled: true,
    listening_streams: intake.listeningStreams || [],
    include_transcripts: true,
    crawl_depth: 2,
  });

  await saveOptional('/intake/risk-config', {
    brand_id: brand.id,
    risk_level: intake.riskLevel || 'enterprise_safe',
    risk_score: intake.riskScore ?? 10,
    allowed_tactics: intake.tactics || [],
    blocked_domains: split(intake.blockedDomains),
    blocked_topics: split(intake.blockedTopics),
    ftc_compliance: true,
    sec_compliance: true,
    max_outreach_per_day: intake.maxOutreach ?? 10,
  });

  const spokes = Array.isArray(intake.spokes) ? intake.spokes.filter((person: any) => String(person?.name || '').trim()) : [];
  if (spokes.length) {
    await saveOptional('/intake/executives/bulk', {
      brand_id: brand.id,
      executives: spokes.map((person: any) => ({
        name: String(person.name).trim(),
        title: person.title || null,
        bio: person.bio || null,
        credentials: split(person.credentials),
        quotes: split(person.quotes),
        social_profiles: { linkedin: person.linkedin || '', twitter: person.twitter || '' },
        expertise_areas: split(person.expertise),
        kg_mid: person.kgMid || null,
        wikidata_id: person.wikidataId || null,
        is_sme: Boolean(person.isSme),
      })),
    });
  }

  const competitors = Array.isArray(intake.competitors)
    ? intake.competitors.filter((item: any) => String(item?.name || '').trim())
    : [];
  if (competitors.length) {
    try {
      const existing = await getJson<any[]>(`/intake/competitors/${brand.id}`);
      const known = new Set((Array.isArray(existing) ? existing : []).map((item: any) => String(item.name || '').toLowerCase()));
      for (const competitor of competitors) {
        const name = String(competitor.name).toLowerCase();
        if (known.has(name)) continue;
        await postJson('/intake/competitors', {
          brand_id: brand.id,
          name: String(competitor.name).trim(),
          domain: competitor.domain || null,
          wikidata_id: competitor.wikidata_id || null,
        });
        known.add(name);
      }
    } catch {
      /* non-fatal config write */
    }
  }

  const started = await postJson<any>('/analysis/run-async', { brand_id: brand.id, analysis_type: 'full' });
  const jobId = started?.job_id || started?.job || `brand-${brand.id}`;
  return { job_id: String(jobId), brand_id: brand.id };
}

export async function pollAnalysisUntilDone(
  brandId: number,
  onProgress?: (progress: any) => void,
  intervalMs = 2000,
  maxWaitMs = 360000,
  isCancelled?: () => boolean,
): Promise<any> {
  const started = Date.now();
  while (!isCancelled?.()) {
    const data = await getJson<any>(`/analysis/progress/${brandId}`);
    if (onProgress) {
      try { onProgress(data); } catch { /* ignore */ }
    }
    if (data?.status === 'completed' || data?.status === 'failed' || data?.status === 'error') return data;
    if (Date.now() - started > maxWaitMs) return { ...data, status: 'timeout' };
    await new Promise((resolve) => window.setTimeout(resolve, intervalMs));
  }
  return { status: 'cancelled' };
}

export const analysisAPI = {
  runAsync: (brandId: number, analysisType = 'full') => postJson('/analysis/run-async', { brand_id: brandId, analysis_type: analysisType }),
  progress: (brandId: number) => getJson(`/analysis/progress/${brandId}`),
  results: (brandId: number) => getJson(`/analysis/results/${brandId}`),
  status: (brandId: number) => getJson(`/analysis/status/${brandId}`),
  pollUntilDone: pollAnalysisUntilDone,
};
