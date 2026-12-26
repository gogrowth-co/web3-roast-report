// Run: deno test --no-check --sloppy-imports --import-map=<{"imports":{"@/":"./src/"}}> tests/source.client.test.ts
import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { readTouch } from "../src/lib/source.ts";

const sm = (s: string, r = "") => { const t = readTouch(s, r); return t && `${t.source} / ${t.medium}`; };

Deno.test("tagged links win over the referrer", () => {
  assertEquals(sm("?utm_source=Google&utm_medium=CPC&utm_campaign=x", "https://www.google.com/"), "google / cpc");
  assertEquals(sm("?utm_source=chatgpt&utm_medium=paid_conversational&oppref=1", "https://chatgpt.com/"), "chatgpt / paid_conversational");
});
Deno.test("an untagged ad click is still paid; a shared Facebook link is not", () => {
  assertEquals(sm("?gclid=abc", "https://www.google.com/"), "google / cpc");
  assertEquals(sm("?fbclid=abc", "https://l.facebook.com/"), "facebook / social");
});
Deno.test("referrers: search, AI assistant, our own site, other site", () => {
  assertEquals(sm("", "https://www.google.com.br/"), "google / organic");
  assertEquals(sm("", "https://gemini.google.com/app"), "gemini.google.com / ai-assistant");
  assertEquals(sm("", "https://chatgpt.com/"), "chatgpt.com / ai-assistant");
  assertEquals(sm("", "https://mangabeira.net/tools"), "mangabeira.net / referral");
});
Deno.test("direct visits and our own flow are never a source", () => {
  for (const r of ["", "https://checkout.stripe.com/c/pay", "https://roast.mangabeira.net/", "https://accounts.google.com/", "nonsense"]) assertEquals(sm("", r), null);
});
Deno.test("no click id is kept", () => {
  assertEquals(JSON.stringify(readTouch("?gclid=SECRET&utm_source=google", "")).includes("SECRET"), false);
});
