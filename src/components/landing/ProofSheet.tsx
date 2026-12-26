import React from "react";

const draw = (d: string): React.CSSProperties => ({ ["--d" as string]: d });

/** The made-up "Ondara" page, printed and marked up in red pen. Illustration only.
 *  No token, yield, rate or price wording here: ChatGPT ads read this page with the ad (paid test, 2026-12-26). */
const ProofSheet = () => (
  <div className="sheet" aria-hidden="true">
    <span className="crop c1" /><span className="crop c2" /><span className="crop c3" /><span className="crop c4" />
    <div className="sh-slug"><span>PROOF 01 &nbsp;·&nbsp; ondara.xyz</span><span>1440 px &nbsp;·&nbsp; 01 DEC 2026</span></div>

    <div className="print">
      <div className="p-hdr"><div className="p-logo">◐ ONDARA</div><div className="p-nav"><span>Docs</span><span>Governance</span><span>Ecosystem</span><span>Blog</span></div></div>

      <div className="p-h1" style={{ top: 58, fontSize: 22 }}>The Future of<br />Onchain Development</div>
      <svg className="oval" style={{ left: 26, top: 46 }} width="320" height="80" viewBox="0 0 290 80" preserveAspectRatio="none">
        <path className="pen draw" pathLength={1} style={draw(".5s")} strokeWidth="2.4" vectorEffect="non-scaling-stroke" d="M30 10 C 90 0, 220 -2, 262 12 C 296 26, 290 62, 248 72 C 180 84, 80 82, 36 70 C 4 60, 2 22, 44 8" />
        <path className="pen draw" pathLength={1} style={draw("1.15s")} strokeWidth="2.2" vectorEffect="non-scaling-stroke" d="M74 26 C 130 24, 170 25, 218 23" />
        <path className="pen draw" pathLength={1} style={draw("1.4s")} strokeWidth="2.2" vectorEffect="non-scaling-stroke" d="M22 53 C 110 51, 200 52, 268 49" />
      </svg>

      <div className="p-sub" style={{ top: 128 }}>Unlock the power of Web3 with next-generation developer tooling, powered by cutting-edge cross-chain infrastructure.</div>

      <div className="p-form" style={{ top: 186, left: 88, right: 88, gap: 8 }}>
        <div className="p-btn" style={{ flex: 1, textAlign: "center", padding: "0 4px", background: "#16181C", color: "#fff" }}>Launch App</div>
        <div className="p-btn" style={{ flex: 1, textAlign: "center", padding: "0 4px", borderColor: "#BFC4CB", color: "#5E636B" }}>Learn More</div>
      </div>
      <svg className="oval" style={{ left: 80, top: 178 }} width="110" height="44" viewBox="0 0 104 44" preserveAspectRatio="none">
        <path className="pen draw" pathLength={1} style={draw("1.75s")} strokeWidth="2.3" vectorEffect="non-scaling-stroke" d="M8 7 C 40 3, 80 4, 98 7 C 101 18, 101 30, 97 38 C 70 41, 34 41, 7 38 C 4 28, 4 16, 10 6" />
      </svg>

      <div style={{ position: "absolute", left: 30, right: 30, top: 238, display: "flex", justifyContent: "space-between", textAlign: "center" }}>
        <div><div style={{ font: "800 15px/1 var(--display)" }}>40K+</div><div style={{ font: "500 6.5px/1.8 var(--body)", color: "#5E636B" }}>BUILDERS</div></div>
        <div><div style={{ font: "800 15px/1 var(--display)" }}><span style={{ color: "var(--print)", textDecoration: "underline wavy var(--pen)", textDecorationThickness: "1.6px", textUnderlineOffset: 4 }}>Up to 10x</span></div><div style={{ font: "500 6.5px/1.8 var(--body)", color: "#5E636B", marginTop: 4 }}>FASTER*</div></div>
        <div><div style={{ font: "800 15px/1 var(--display)" }}>12+</div><div style={{ font: "500 6.5px/1.8 var(--body)", color: "#5E636B" }}>CHAINS</div></div>
      </div>

      <div style={{ position: "absolute", left: 131, top: 290, width: 110, height: 110, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%,#fff 0,#D7DADF 35%,#9AA0A8 75%,#6E747C 100%)", border: "1px solid #C9CDD3" }} />
      <div style={{ position: "absolute", left: 111, top: 310, width: 150, height: 70, border: "1px solid #C9CDD3", borderRadius: "50%", transform: "rotate(-14deg)" }} />

      <div style={{ position: "absolute", left: 0, right: 0, top: 430, textAlign: "center", font: "500 6.5px/1 var(--body)", color: "#5E636B", letterSpacing: ".08em" }}>BACKED BY LEADING INVESTORS</div>
      <div style={{ position: "absolute", left: 40, right: 40, top: 446, display: "flex", gap: 14, justifyContent: "center" }}>
        {[54, 46, 58, 44].map((w) => (<i key={w} style={{ width: w, height: 12, background: "#D6D9DE", borderRadius: 2, display: "block" }} />))}
      </div>
    </div>

    <svg className="oval" style={{ left: 0, top: 0 }} width="600" height="690" viewBox="0 0 600 690">
      <path className="pen" strokeWidth="1.8" d="M374 118 C 390 108, 402 98, 418 88" />
      <path className="pen" strokeWidth="1.8" d="M376 144 C 392 148, 404 152, 416 156" />
      <path className="pen" strokeWidth="1.8" d="M170 274 C 240 292, 340 290, 414 274" />
      <path className="pen" strokeWidth="1.8" d="M403 271 L 415 274 L 405 282" />
      <path className="pen" strokeWidth="1.8" d="M246 302 C 320 310, 370 330, 414 344" />
      <path className="pen" strokeWidth="1.8" d="M274 400 C 330 410, 380 424, 414 432" />
    </svg>

    <div className="sh-tag" style={{ left: 420, top: 40, transform: "rotate(-1.5deg)" }}>5 SEC · FAIL</div>
    <div className="sh-hand" style={{ left: 420, top: 66, width: 166, transform: "rotate(-1.5deg)" }}>Could be any protocol. <b>What is it?</b></div>
    <div className="sh-ins" style={{ left: 420, top: 136, width: 166, transform: "rotate(-1.5deg)" }}>{'Try: "Find bugs in your smart contract before you deploy it."'}</div>
    <div className="sh-hand" style={{ left: 420, top: 252, width: 166, transform: "rotate(-2deg)" }}>Login is the only door. Add <b>{'"See a sample report"'}</b></div>
    <div className="sh-hand" style={{ left: 420, top: 334, width: 166, transform: "rotate(-1.5deg)" }}>{'"Up to"? Show '}<b>one real test</b> and the date.</div>
    <div className="sh-hand" style={{ left: 420, top: 420, width: 166, transform: "rotate(-1.5deg)" }}>An orb. Show the <b>report</b> instead.</div>

    <div className="sh-foot">
      <div className="sh-score">SCORE<b>38<small>&nbsp;/ 100</small></b></div>
      <div className="verdict">Looks great. A stranger<br />still cannot tell what it is.</div>
    </div>
  </div>
);

export default ProofSheet;
