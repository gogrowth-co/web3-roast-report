import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { looksLikeBotWall } from "./botwall.ts";

// The page APIFlash got for gotoworld.today on 2026-12-01.
const googleSorry = "I'm not a robot reCAPTCHA About this page Our systems have detected unusual traffic from your computer network. This page checks to see if it's really you sending the requests, and not a robot. Why did this happen? IP address: 18.218.208.0 Time: 2026-12-01T02:30:42Z URL: https://www.gotoworld.today/";
const cloudflare = "Just a moment... Enable JavaScript and cookies to continue";
const realPage = "Uniswap Interface Swap anytime, anywhere. The largest onchain marketplace. Buy and sell crypto on Ethereum and 12+ other chains. ".repeat(30);
const article = ("A long article about bots. Sites ask you to verify you are human with a CAPTCHA. " + "x".repeat(3000));

Deno.test("Google unusual-traffic page is a wall", () => assertEquals(looksLikeBotWall(googleSorry), true));
Deno.test("Cloudflare interstitial is a wall", () => assertEquals(looksLikeBotWall(cloudflare), true));
Deno.test("real page is not a wall", () => assertEquals(looksLikeBotWall(realPage), false));
Deno.test("long article mentioning CAPTCHAs is not a wall", () => assertEquals(looksLikeBotWall(article), false));
Deno.test("empty text is not a wall", () => assertEquals(looksLikeBotWall(""), false));
