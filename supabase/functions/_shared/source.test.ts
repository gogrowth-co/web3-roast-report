import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { cleanSource, sourceLabel, trafficOf } from "./source.ts";

const UA = "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/143.0 Safari/537.36";

Deno.test("cleanSource keeps the known keys, trims them and drops the rest", () => {
  assertEquals(cleanSource({ source: " google ", medium: "cpc", email: "x@y.z", campaign: "a".repeat(300), content: 5 }), { source: "google", medium: "cpc", campaign: "a".repeat(100) });
  assertEquals(cleanSource({ source: "<b>x\u0000</b>" }), { source: "bx/b" });
});
Deno.test("cleanSource refuses anything without a source", () => {
  for (const v of [null, undefined, "google", [], {}, { medium: "cpc" }]) assertEquals(cleanSource(v), null);
});
Deno.test("trafficOf: test label, own device, bot, outside, unknown", () => {
  assertEquals(trafficOf({ source: { source: "google", campaign: "test-42954" }, userAgent: "HeadlessChrome" }), "test");
  assertEquals(trafficOf({ source: { source: "google" }, own: true, userAgent: UA }), "own");
  assertEquals(trafficOf({ source: { source: "google" }, own: "yes", userAgent: UA }), "outside");
  assertEquals(trafficOf({ source: { source: "google" }, userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1)" }), "bot");
  assertEquals(trafficOf({ source: { source: "google" }, userAgent: null }), "bot");
  assertEquals(trafficOf({ source: null, userAgent: UA }), "unknown");
});
Deno.test("sourceLabel reads as one line", () => {
  assertEquals(sourceLabel({ source: "google", medium: "cpc", campaign: "c1" }), "google / cpc / c1");
  assertEquals(sourceLabel(null), "unknown");
});
