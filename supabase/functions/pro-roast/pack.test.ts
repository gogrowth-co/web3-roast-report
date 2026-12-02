import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { attentionSummary, isWidgetPlaceholder, repeatedFixes } from "./pack.ts";
import { rankAgainstBenchmark, DEFI_BENCHMARK } from "./benchmark.ts";
import { weekStart } from "../_shared/pro.ts";

const el = (role: string, text: string, share: number, below = false) => ({ role, text, attention_share: share, below_fold: below, box: { x: 0, y: 0, width: 10, height: 10 } });

Deno.test("main button is the most-seen short label, not a swap widget (uniswap.org 2026-12-02)", () => {
  const a = attentionSummary({
    clarity: 4.3, focal_points: 7,
    elements: [
      el("headline", "Swap anytime, anywhere.", 0.175),
      el("cta", "Buy\n0\nSelect token\n$0", 0.101),
      el("cta", "Get started", 0.053),
      el("cta", "Contact us", 0.2, true),
      el("image", "", 0.03),
    ],
  })!;
  assertEquals(a.topCta?.text, "Get started");
  assertEquals(a.topCta?.share, 5.3);
  assertEquals(a.ctaBelowAverage, false);
  assertEquals(a.topHeadline?.share, 17.5);
  assertEquals(a.others.map((o: { text: string }) => o.text), ["Buy 0 Select token $0", "an image"]);
});

Deno.test("no heatmap gives no attention section", () => {
  assertEquals(attentionSummary(null), null);
});

Deno.test("benchmark is the published run: 23 pages, 11 failed", () => {
  assertEquals(DEFI_BENCHMARK.length, 23);
  const r = rankAgainstBenchmark(58);
  assertEquals(r.failed, 11);
  assertEquals(r.of, 23);
});

Deno.test("week starts Monday 00:00 UTC", () => {
  assertEquals(weekStart(new Date("2026-12-02T20:00:00Z")).toISOString(), "2026-11-30T00:00:00.000Z");
  assertEquals(weekStart(new Date("2026-12-06T23:59:00Z")).toISOString(), "2026-11-30T00:00:00.000Z");
  assertEquals(weekStart(new Date("2026-12-07T00:00:00Z")).toISOString(), "2026-12-07T00:00:00.000Z");
});

Deno.test("a fix that repeats the free report, or quotes a swap widget, is caught (uniswap.org replay 2026-12-02)", () => {
  const free = [{ replaceWith: "Uniswap: Swap crypto anytime, anywhere." }];
  assertEquals(repeatedFixes([{ replaceWith: "Uniswap: swap crypto anytime, anywhere" }, { replaceWith: "Something new for the hero" }], free), [0]);
  assertEquals(isWidgetPlaceholder({ onPage: "Sell 0 ETH $0" }), true);
  assertEquals(isWidgetPlaceholder({ onPage: "Select token" }), true);
  assertEquals(isWidgetPlaceholder({ onPage: "Swap anytime, anywhere." }), false);
  assertEquals(isWidgetPlaceholder({ onPage: "Earn $0 fees on every swap" }), false);
});
