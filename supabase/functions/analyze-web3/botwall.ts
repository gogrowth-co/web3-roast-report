// Bot walls: the page a site (or its host) shows our scanners instead of
// itself. Google-hosted sites (Blogger, Sites) answer APIFlash's AWS IPs
// with the reCAPTCHA "unusual traffic" page; Cloudflare, Akamai, Incapsula
// and friends have their own. Caught live 2026-12-01 on gotoworld.today: the
// roast graded the CAPTCHA and scored the site 0/100.
//
// Only short pages count: a wall is a few hundred characters, a real page
// that merely mentions "verify you are human" in an article is not a wall.
const MAX_WALL_TEXT = 2500;

const WALL_PATTERNS: RegExp[] = [
  /unusual traffic from your computer network/i,
  /i'?m not a robot/i,
  /are you a robot\??/i,
  /verify (that )?you are (a )?human/i,
  /verifying you are human/i,
  /checking (if the site connection is secure|your browser before accessing)/i,
  /just a moment\.\.\./i,
  /attention required!? \| cloudflare/i,
  /enable javascript and cookies to continue/i,
  /please complete the security check/i,
  /ddos protection by/i,
  /pardon our interruption/i,
  /request unsuccessful\. incapsula/i,
  /access denied.{0,80}(reference|you don'?t have permission)/i,
  /press (&|and) hold to confirm you are a human/i,
  /sorry, you have been blocked/i,
];

export function looksLikeBotWall(text: string | null | undefined): boolean {
  if (!text) return false;
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length === 0 || t.length > MAX_WALL_TEXT) return false;
  return WALL_PATTERNS.some((p) => p.test(t));
}

export class BotWallError extends Error {
  constructor(source: string) {
    super(`${source} was shown a bot check (CAPTCHA) instead of the site`);
    this.name = 'BotWallError';
  }
}
