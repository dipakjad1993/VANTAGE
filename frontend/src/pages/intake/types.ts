export interface Spokesperson {
  name: string;
  title: string;
  bio: string;
  credentials: string;
  expertise: string;
  linkedin: string;
  twitter: string;
  quotes: string;
  kgMid: string;
  wikidataId: string;
  isSme: boolean;
  department: string;
}

export interface CompetitorInput {
  name: string;
  domain: string;
  wikidata_id: string;
}

export interface IntakeState {
  // A. Core Entity & Brand Schema Data
  name: string;
  domain: string;
  description: string;
  kgMid: string;
  wikidataId: string;
  crunchbaseId: string;
  wikipediaUrl: string;
  officialMessaging: string;
  taxonomy: string;
  categories: string;
  keywords: string;
  spokes: Spokesperson[];
  competitors: CompetitorInput[];
  // B. Technical & Performance APIs
  gscFile: string;
  gscProperty: string;
  ga4Id: string;
  botCrawlApi: string;
  ahrefs: string;
  majestic: string;
  mozId: string;
  mozSecret: string;
  linkProviders: string[];
  // C. Real-Time Web & Social Listening Streams
  sources: string[];
  aiEngines: string[];
  listeningStreams: string[];
  // D. Governance & Guardrail Parameters
  riskLevel: string;
  riskScore: number;
  tactics: string[];
  blockedDomains: string;
  blockedTopics: string;
  maxOutreach: number;
  compName: string;
  compType: string;
  compContent: string;
}

export const emptyIntake = (): IntakeState => ({
  name: '',
  domain: '',
  description: '',
  kgMid: '',
  wikidataId: '',
  crunchbaseId: '',
  wikipediaUrl: '',
  officialMessaging: '',
  taxonomy: '',
  categories: '',
  keywords: '',
  spokes: [{ name: '', title: '', bio: '', credentials: '', expertise: '', linkedin: '', twitter: '', quotes: '', kgMid: '', wikidataId: '', isSme: false, department: '' }],
  competitors: [{ name: '', domain: '', wikidata_id: '' }],
  gscFile: '',
  gscProperty: '',
  ga4Id: '',
  botCrawlApi: '',
  ahrefs: '',
  majestic: '',
  mozId: '',
  mozSecret: '',
  linkProviders: [],
  sources: ['news', 'indpub', 'medium', 'substack', 'reddit', 'twitter', 'youtube', 'podcasts', 'stackoverflow', 'github', 'quora', 'trustpilot', 'g2', 'linkedin'],
  aiEngines: ['perplexity', 'chatgpt', 'gemini'],
  listeningStreams: ['podcast_transcripts', 'youtube_transcripts', 'news_rss', 'reddit_stream'],
  riskLevel: 'enterprise_safe',
  riskScore: 10,
  tactics: ['digital_pr', 'guest_posts', 'podcasts', 'data_studies', 'expert_quotes'],
  blockedDomains: '',
  blockedTopics: '',
  maxOutreach: 10,
  compName: '',
  compType: 'restricted_keywords',
  compContent: '',
});
