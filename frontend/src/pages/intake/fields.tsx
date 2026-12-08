import React from 'react';
import type { IntakeState, Spokesperson } from './types';

export type Setter = <K extends keyof IntakeState>(key: K, value: IntakeState[K]) => void;
export type SpokeSetter = (index: number, key: keyof Spokesperson, value: string | boolean) => void;
export type Toggler = <K extends 'sources' | 'tactics'>(key: K, value: string) => void;

export interface SectionProps {
  value: IntakeState;
  set: Setter;
  setSpoke: SpokeSetter;
  toggle: Toggler;
}

export const F = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => {
  const id = React.useId();
  const hintId = `${id}-hint`;
  const field = React.isValidElement<{ id?: string; 'aria-describedby'?: string }>(children)
    ? React.cloneElement(children, { id, 'aria-describedby': hint ? hintId : undefined })
    : children;
  return (
    <div className="fg">
      <label htmlFor={id}>{label}</label>
      {field}
      {hint && <div className="field-hint" id={hintId}>{hint}</div>}
    </div>
  );
};

export const I = (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />;
export const TA = (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...props} />;

export const CHECKBOX_GROUPS: { key: 'sources' | 'tactics'; title: string; options: { v: string; l: string }[] }[] = [
  {
    key: 'sources',
    title: 'Web & social listening sources',
    options: [
      { v: 'news', l: 'High-authority news' },
      { v: 'indpub', l: 'Industry publications' },
      { v: 'medium', l: 'Medium' },
      { v: 'substack', l: 'Substack' },
      { v: 'reddit', l: 'Reddit' },
      { v: 'twitter', l: 'X / Twitter' },
      { v: 'youtube', l: 'YouTube' },
      { v: 'podcasts', l: 'Podcast transcripts' },
      { v: 'stackoverflow', l: 'Stack Overflow' },
      { v: 'github', l: 'GitHub' },
      { v: 'quora', l: 'Quora' },
      { v: 'trustpilot', l: 'Trustpilot' },
      { v: 'g2', l: 'G2' },
      { v: 'linkedin', l: 'LinkedIn' },
    ],
  },
  {
    key: 'tactics',
    title: 'Allowed outreach tactics',
    options: [
      { v: 'digital_pr', l: 'Digital PR' },
      { v: 'guest_posts', l: 'Guest posts' },
      { v: 'podcasts', l: 'Podcasts' },
      { v: 'data_studies', l: 'Data studies' },
      { v: 'expert_quotes', l: 'Expert quotes' },
      { v: 'expired', l: 'Expired domain redirects (aggressive)' },
      { v: 'sponsorship', l: 'Sponsorships' },
      { v: 'forum', l: 'Forum / community' },
      { v: 'reddit', l: 'Reddit participation' },
      { v: 'conference', l: 'Conference mentions' },
    ],
  },
];

export const AI_ENGINE_OPTIONS = [
  { v: 'perplexity', l: 'Perplexity' },
  { v: 'chatgpt', l: 'ChatGPT / OpenAI Search' },
  { v: 'gemini', l: 'Google Gemini / AI Overviews' },
];

export const LISTENING_OPTIONS = [
  { v: 'podcast_transcripts', l: 'Podcast transcripts (Whisper-vector monitor)' },
  { v: 'youtube_transcripts', l: 'YouTube transcripts' },
  { v: 'news_rss', l: 'News RSS firehose' },
  { v: 'reddit_stream', l: 'Reddit / forum streams' },
  { v: 'github_stream', l: 'GitHub / Stack Overflow' },
  { v: 'substack_stream', l: 'Substack / Medium' },
];

export const LINK_PROVIDER_OPTIONS = [
  { v: 'ahrefs', l: 'Ahrefs link graph' },
  { v: 'majestic', l: 'Majestic link graph' },
  { v: 'moz', l: 'Moz link graph' },
  { v: 'serpapi', l: 'SerpAPI Google SERPs' },
];
