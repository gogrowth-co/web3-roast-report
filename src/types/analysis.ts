
export interface Finding {
  category: string;
  severity: 'low' | 'medium' | 'high';
  feedback: string;
  // One-sentence instruction for this section (roasts from 2026-11-30 on).
  quickWin?: string;
  // Report v2: the one-sentence free verdict (feedback becomes the full
  // diagnosis once the full report lands).
  verdict?: string;
}

// Report v2 (2026-12-01): a ship-today fix with the text to paste.
export interface TopFix {
  title: string;
  onPage: string;
  onPageType: 'copy' | 'visual' | 'missing' | string;
  replaceWith: string;
  where: string;
  effort: string;
  why: string;
}

export interface FiveSecondRead {
  readsAs: string;
  pass: boolean;
  missing?: string;
}

export interface FixSuggestion {
  issue: string;
  severity: 'low' | 'medium' | 'high';
  suggestedFix: string;
  onPage?: string;
  onPageType?: string;
  replaceWith?: string;
  where?: string;
  effort?: string;
  why?: string;
}

export interface SuggestedRewrite {
  headline?: string;
  subheadline?: string;
  cta?: string;
}

export interface RawWeb3Analysis {
  heroSection: {
    score: number;
    severity: 'low' | 'medium' | 'high';
    feedback: string;
  };
  trustAndSocialProof: {
    score: number;
    severity: 'low' | 'medium' | 'high';
    feedback: string;
  };
  messagingClarity: {
    score: number;
    severity: 'low' | 'medium' | 'high';
    feedback: string;
  };
  ctaStrategy: {
    score: number;
    severity: 'low' | 'medium' | 'high';
    feedback: string;
  };
  visualFlow: {
    score: number;
    severity: 'low' | 'medium' | 'high';
    feedback: string;
  };
  web3Relevance: {
    score: number;
    severity: 'low' | 'medium' | 'high';
    feedback: string;
  };
  fixMap: FixSuggestion[];
  suggestedRewrite: SuggestedRewrite;
  overallScore: number;
}

export interface AIAnalysis {
  score: number;
  summary: string;
  findings: Finding[];
  categories: { [key: string]: number };
  
  // Raw analysis data for advanced usage
  rawAnalysis?: RawWeb3Analysis;

  // Report v2: shown first in the free report.
  topFixes?: TopFix[];
  fiveSecond?: FiveSecondRead | null;
  // Two sentences under the score, written for this page.
  overview?: string;
  // True between the free report landing and the full report landing.
  fullPending?: boolean;
  
  // Legacy API fields (for compatibility)
  overallScore?: number;
  categoryScores?: { [key: string]: number };
  feedback?: {
    category: string;
    severity: 'low' | 'medium' | 'high';
    feedback: string;
  }[];
  error?: string;
}
