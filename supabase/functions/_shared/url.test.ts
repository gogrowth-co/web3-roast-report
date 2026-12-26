import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { clientIp, isPublicWebUrl } from "./url.ts";

Deno.test("accepts real sites", () => {
  for (const u of ["https://uniswap.org", "http://example.com/path?q=1", "Https://Notyoursensei.com", "https://app.aave.com/", "https://xn--80ak6aa92e.com"]) {
    assertEquals(isPublicWebUrl(u), true, u);
  }
});

Deno.test("rejects local files, hosts and junk", () => {
  for (const u of [
    "https:///C:/Users/hyund/OneDrive/Documents/ChatGPT/Design/index.html",
    "file:///C:/index.html",
    "http://localhost:3000",
    "https://myapp.local",
    "https://192.168.0.1",
    "http://[::1]/",
    "https://intranet",
    "https://user:pass@example.com",
    "https://example.c0m",
    "ftp://example.com",
    "not a url",
    "",
  ]) {
    assertEquals(isPublicWebUrl(u), false, u);
  }
});

Deno.test("clientIp: the same visitor through different proxies is one address", () => {
  const of = (h: Record<string, string>) => clientIp(new Headers(h));
  assertEquals(of({ "x-forwarded-for": "203.0.113.7, 10.0.0.1, 10.0.0.2" }), of({ "x-forwarded-for": "203.0.113.7,10.9.9.9, 10.0.0.3" }));
  assertEquals(of({ "cf-connecting-ip": "2001:DB8::1", "x-forwarded-for": "198.51.100.1" }), "2001:db8::1");
  for (const h of [{}, { "x-forwarded-for": "<script>" }] as Record<string, string>[]) assertEquals(of(h), "unknown");
});
