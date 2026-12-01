import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { markRotatingWords } from "./rotating.ts";

// lido.fi's hero on 2026-12-01, trimmed to its markup shape.
const lido = '<h1 class="h"><span class="t"><span class="s"><span class="i">Liquid</span><span class="i">Decentralized</span><span class="i">Simple</span></span><br/>staking with</span><br/><span>stETH</span></h1>';
const flat = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

Deno.test("rotating hero words keep the first word and mark the others", () => {
  assertEquals(flat(markRotatingWords(lido)), "Liquid [rotating word, also: Decentralized / Simple] staking with stETH");
});

Deno.test("words split with spaces for an animation are left alone", () => {
  const split = "<h1><span>Trade</span> <span>crypto</span> <span>faster</span></h1>";
  assertEquals(markRotatingWords(split), split);
  const trailing = '<h1><span>Trade </span><span>crypto </span><span>faster</span></h1>';
  assertEquals(markRotatingWords(trailing), trailing);
});

Deno.test("lists outside headings are left alone", () => {
  const nav = "<nav><li>Swap</li><li>Pool</li><li>Earn</li></nav>";
  assertEquals(markRotatingWords(nav), nav);
});
