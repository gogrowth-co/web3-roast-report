import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { interstitialTarget } from "./interstitial.ts";

const compound = "Compound.finance is now Compound.xyz Your positions stay the same. No migration required. Continue to Compound.xyz You will be automatically redirected in 9";

Deno.test("a moved notice points to the new site", () => {
  assertEquals(interstitialTarget(compound, ["https://compound.xyz/", "https://x.com/compoundfinance"], "https://compound.finance/"), "https://compound.xyz/");
});
Deno.test("the named domain is used when the scrape has no link", () => {
  assertEquals(interstitialTarget(compound, [], "https://compound.finance/"), "https://compound.xyz/");
});
Deno.test("a normal homepage is left alone", () => {
  assertEquals(interstitialTarget("Swap anytime, anywhere. Buy, sell and explore tokens on Ethereum and 12+ networks. Get started", ["https://app.uniswap.org/"], "https://uniswap.org/"), null);
});
