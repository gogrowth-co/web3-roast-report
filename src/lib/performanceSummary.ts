// The words under the score. Report v2 writes its own 2-sentence summary
// for this page (ai_analysis.overview); older reports fall back to a short
// line built from the section scores, never the old canned paragraph.
export function performanceSummary(score: number, categories: { [key: string]: number }, overview?: string): string {
  if (overview && overview.trim()) return overview.trim();
  const sorted = Object.entries(categories ?? {}).sort((a, b) => b[1] - a[1]);
  const top = sorted[0];
  const weakest = sorted[sorted.length - 1];
  if (!top || !weakest) return `Your page scores ${score} out of 100.`;
  return `Your page scores ${score} out of 100. Your strongest part is ${top[0]} (${top[1]}). Start with ${weakest[0]} (${weakest[1]}): the fixes on this page are the fastest way up.`;
}
