// Red-pen path helpers for the Pro Roast pack. Every path is drawn in PAGE
// pixels (the 1440-wide full screenshot), so an SVG with a viewBox in page
// coordinates can lay them straight over a crop of the screenshot.

export type Box = { x: number; y: number; width: number; height: number };
export type Pt = [number, number];

const f = (n: number) => Math.round(n * 10) / 10;

/** Small deterministic random source, so a mark looks the same on every render. */
export function rng(seed: number) {
  let s = Math.abs(Math.floor(seed * 9973 + 17)) % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Smooth path through points (Catmull-Rom turned into cubic Beziers). */
export function smooth(p: Pt[]): string {
  if (p.length < 2) return "";
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])} ${f(c1[1])}, ${f(c2[0])} ${f(c2[1])}, ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

/** A hand-drawn loop around a box, ending a little past where it started. */
export function ovalPath(b: Box, seed = 1, pad = 12): string {
  const r = rng(seed);
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  const rx = (b.width / 2) * 1.08 + pad, ry = (b.height / 2) * 1.22 + pad * 0.8;
  const n = 12, start = -Math.PI * 0.7 + r() * 0.4, sweep = Math.PI * 2 + 0.5;
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = start + sweep * t;
    const k = 1.05 - 0.1 * t + (r() - 0.5) * 0.05;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return smooth(pts);
}

/** Estimated extent of the words inside a (often much wider) block box. */
export function tightBox(b: Box, text?: string, pageW = 1440): Box {
  if (!text) return b;
  const lineH = b.height > 40 && b.height < 70 && text.length > 40 ? b.height / 2 : b.height;
  const lines = Math.max(1, Math.round(b.height / lineH));
  const fs = lineH * 0.78;
  const est = Math.min(b.width, (text.length / lines) * fs * (lineH > 50 ? 0.56 : 0.5) + 8);
  if (est >= b.width * 0.92) return b;
  const centred = Math.abs(b.x + b.width / 2 - pageW / 2) < 60;
  return { x: centred ? b.x + (b.width - est) / 2 : b.x, y: b.y, width: est, height: b.height };
}

/** A strike-through per line of text in the box. */
export function strikePaths(b: Box, seed = 1): string[] {
  const r = rng(seed + 3);
  const n = Math.max(1, Math.round(b.height / 30));
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const y = b.y + ((i + 0.55) * b.height) / n;
    const x0 = b.x - 6, x1 = b.x + b.width + 6, w = x1 - x0;
    out.push(smooth([[x0, y + (r() - 0.5) * 3], [x0 + w * 0.33, y + (r() - 0.5) * 4], [x0 + w * 0.66, y + (r() - 0.5) * 4], [x1, y - 2 + (r() - 0.5) * 3]]));
  }
  return out;
}

/** A wavy underline under the box. */
export function wavyPath(b: Box, seed = 1): string {
  const r = rng(seed + 5);
  const y = b.y + b.height + 6, step = 14;
  const pts: Pt[] = [];
  for (let x = b.x - 4, i = 0; x <= b.x + b.width + 4; x += step, i++) pts.push([x, y + (i % 2 ? 4 : -4) + (r() - 0.5) * 1.5]);
  return smooth(pts);
}

/** A curved arrow from a to b with an open head at b. */
export function arrowPaths(a: Pt, b: Pt, bend = 0.18): string[] {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const mx = a[0] + dx / 2 - dy * bend, my = a[1] + dy / 2 + dx * bend;
  const body = `M${f(a[0])} ${f(a[1])} Q${f(mx)} ${f(my)}, ${f(b[0])} ${f(b[1])}`;
  const ang = Math.atan2(b[1] - my, b[0] - mx), L = Math.max(10, Math.min(18, Math.hypot(dx, dy) * 0.12));
  const h1: Pt = [b[0] - L * Math.cos(ang - 0.45), b[1] - L * Math.sin(ang - 0.45)];
  const h2: Pt = [b[0] - L * Math.cos(ang + 0.45), b[1] - L * Math.sin(ang + 0.45)];
  return [body, `M${f(h1[0])} ${f(h1[1])} L${f(b[0])} ${f(b[1])} L${f(h2[0])} ${f(h2[1])}`];
}

/** A tick mark standing on (x, y), s pixels tall. */
export function tickPath(x: number, y: number, s = 24): string {
  return `M${f(x - s * 0.45)} ${f(y - s * 0.4)} C ${f(x - s * 0.3)} ${f(y - s * 0.25)}, ${f(x - s * 0.15)} ${f(y - s * 0.05)}, ${f(x - s * 0.08)} ${f(y)} C ${f(x + s * 0.1)} ${f(y - s * 0.45)}, ${f(x + s * 0.3)} ${f(y - s * 0.8)}, ${f(x + s * 0.55)} ${f(y - s)}`;
}

/** Crop region around a box: padded, at least minW x minH, kept on the page. */
export function regionAround(b: Box, pageH: number, o: { minW?: number; minH?: number; maxH?: number; padX?: number; padY?: number; pageW?: number } = {}): Box {
  const pageW = o.pageW ?? 1440;
  const padX = o.padX ?? 60, padY = o.padY ?? 50;
  let w = Math.max(o.minW ?? 520, b.width + padX * 2);
  let h = Math.max(o.minH ?? 170, b.height + padY * 2);
  if (o.maxH) h = Math.min(h, o.maxH);
  w = Math.min(w, pageW);
  h = Math.min(h, pageH);
  let x = b.x + b.width / 2 - w / 2, y = b.y + b.height / 2 - h / 2;
  x = Math.max(0, Math.min(x, pageW - w));
  y = Math.max(0, Math.min(y, pageH - h));
  return { x, y, width: w, height: h };
}
