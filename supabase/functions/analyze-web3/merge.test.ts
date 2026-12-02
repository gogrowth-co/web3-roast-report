import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { mergeFull } from "./report.ts";

const fix = (issue: string, onPage: string, replaceWith: string) => ({ issue, severity: "high", onPage, onPageType: "copy", replaceWith, where: "Hero", effort: "5 min", why: "Clearer." });

// pendle.finance on 2026-12-02: the free call kept 2 top fixes, so the report said "Fix These 2 Today".
Deno.test("mergeFull tops the list up to 3 from the full fixes, skipping quotes already used", () => {
  const free = {
    isWeb3: true,
    topFixes: [
      { title: "Clarify navigation", onPage: "Boros App V2 App", onPageType: "copy", replaceWith: "Launch Boros Launch V2", where: "Nav", effort: "5 min", why: "x" },
      { title: "Name the auditors", onPage: "Nothing: no auditor logos", onPageType: "missing", replaceWith: "Audited by ChainSecurity", where: "Hero", effort: "1 hour", why: "x" },
    ],
  };
  const full = {
    fixMap: [
      fix("Nav labels unclear", "Boros App V2 App", "Open Boros or Open V2"),
      fix("Headline names the category only", "Yield trading", "Pendle: lock in a fixed yield on your ETH today"),
      fix("Button has no outcome", "Start Trading Yield", "Start earning a fixed rate"),
    ],
  };
  const out = mergeFull(free, full);
  assertEquals(out.topFixes.length, 3);
  assertEquals(out.topFixes[2].onPage, "Yield trading");
  assertEquals(out.topFixes[2].replaceWith, "Pendle: lock in a fixed yield on your ETH today");
});

Deno.test("mergeFull leaves a short list short when the full report has nothing new", () => {
  const free = { isWeb3: true, topFixes: [{ title: "A", onPage: "Old headline", onPageType: "copy", replaceWith: "New headline here", where: "Hero", effort: "5 min", why: "x" }] };
  const out = mergeFull(free, { fixMap: [fix("Same quote", "Old headline", "Another headline")] });
  assertEquals(out.topFixes.length, 1);
});
