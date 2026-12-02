// Real report links (relative, so they work on preview too). Keep exact.
export const REPORTS = {
  ethena: "/results/0c1270df-eb19-4bfb-a108-93a5a04be325?k=eea2420b90346032d28c5dbfefbdfc922a35807b92e703c8",
  sky: "/results/a2d024c9-587f-4021-b828-089c0e13e286?k=bc2f5c3acfdbaf3f56845840e6b178aace3adcefd3926009",
  eigencloud: "/results/9e4a7993-e9f5-4ec8-af2e-93964a6dc881?k=1d0f0cceb74e2676f19829e754895fd030d3988214130ea6",
  jito: "/results/ec780200-1648-4eda-9b90-20136a1b7253?k=67a9079ff85de736a30493173154d19ce497210765b4bbf1",
  hyperliquid: "/results/96169e24-a61a-4ca3-bb21-89087e925ffc?k=ac52b6b489c5aa8e7bcdbb28a555c8f47f0cc842ad27d32e",
  uniswap: "/results/f0864ee2-a70f-4a55-bc01-237033753298?k=de4e33da9955a22b879aa6f3480098a5eed6b9efa60202d6",
} as const;

const AUDIT = "https://mangabeira.net/services/web3-growth-audit";
export const AUDIT_PRICING = `${AUDIT}?utm_source=web3roast&utm_medium=landing&utm_campaign=landing_pricing`;
export const AUDIT_FOUNDER = `${AUDIT}?utm_source=web3roast&utm_medium=landing&utm_campaign=landing_founder`;

export const HERO_INPUT_ID = "hero-url";

/** Scroll to the hero and put the cursor in its URL field (the Pro Roast is bought from the report page, there is no direct checkout). */
export function goToHeroInput(): void {
  const hero = document.getElementById("hero-section");
  const input = document.getElementById(HERO_INPUT_ID) as HTMLInputElement | null;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  hero?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  input?.focus({ preventScroll: true });
}
