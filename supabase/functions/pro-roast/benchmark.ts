// The 23 DeFi homepages behind the landing page's "11 of 23 failed" (run 1 Dec 2026,
// compound.finance and raydium.io re-run 2 Dec). Frozen so every Pro Roast is ranked
// against the same published numbers: score = free report overall score,
// pass = the 5-second test.
export const DEFI_BENCHMARK = [
  { host: "aave.com", score: 54, pass: false },
  { host: "babylonlabs.io", score: 77, pass: true },
  { host: "balancer.fi", score: 82, pass: true },
  { host: "compound.finance", score: 69, pass: true },
  { host: "curve.finance", score: 52, pass: false },
  { host: "eigencloud.xyz", score: 56, pass: false },
  { host: "ethena.fi", score: 75, pass: true },
  { host: "ether.fi", score: 69, pass: true },
  { host: "euler.finance", score: 59, pass: false },
  { host: "fluid.io", score: 54, pass: false },
  { host: "gmx.io", score: 77, pass: true },
  { host: "hyperliquid.xyz", score: 50, pass: false },
  { host: "jito.network", score: 54, pass: false },
  { host: "jup.ag", score: 46, pass: false },
  { host: "lido.fi", score: 77, pass: true },
  { host: "morpho.org", score: 71, pass: true },
  { host: "pendle.finance", score: 67, pass: true },
  { host: "raydium.io", score: 47, pass: true },
  { host: "rocketpool.net", score: 69, pass: true },
  { host: "sky.money", score: 68, pass: true },
  { host: "spark.fi", score: 54, pass: false },
  { host: "symbiotic.fi", score: 46, pass: false },
  { host: "uniswap.org", score: 58, pass: false },
] as const;

export function rankAgainstBenchmark(score: number) {
  const scores = DEFI_BENCHMARK.map((b) => b.score).sort((a, b) => b - a);
  const beats = scores.filter((s) => s < score).length;
  const median = scores[Math.floor(scores.length / 2)];
  const top = [...DEFI_BENCHMARK].sort((a, b) => b.score - a.score).slice(0, 3).map((b) => `${b.host} ${b.score}`);
  return { score, beats, of: scores.length, median, failed: DEFI_BENCHMARK.filter((b) => !b.pass).length, top };
}
