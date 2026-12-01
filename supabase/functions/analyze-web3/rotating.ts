// Rotating headline words ("Liquid / Decentralized / Simple staking with
// stETH" on lido.fi, 2026-12-01): sibling leaf elements of one word each,
// with no space between them, inside a heading. A visitor sees one word at a
// time; read flat, they become a word salad the report quoted as copy. Keep
// the first word, mark the others, so the model quotes what a visitor reads.
export function markRotatingWords(html: string): string {
  return html.replace(/<(h[1-3])\b[^>]*>[\s\S]*?<\/\1>/gi, (block) =>
    block.replace(/(?:<([a-z0-9]+)\b[^>]*>[^<\s]{1,24}<\/\1>){3,}/gi, (run) => {
      const words = Array.from(run.matchAll(/>([^<\s]{1,24})</g)).map((m) => m[1]);
      return `<span>${words[0]} [rotating word, also: ${words.slice(1).join(" / ")}] </span>`;
    }));
}
