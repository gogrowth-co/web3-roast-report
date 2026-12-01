import { ArrowUpRight, Compass } from "lucide-react";

// The upsell path from Web3 Roast (automated AI scan) into the Growth Audit
// (human-led, mangabeira.net) -- previously nothing on this site linked
// there at all. Deliberately styled off the orange/pink Pro Roast palette so
// it reads as a different, bigger offer rather than competing with it, and
// shown to every visitor regardless of tier (free, claimed, or Pro) since
// the Audit is a step up from all three, not a replacement for the Roast.
const GROWTH_AUDIT_URL =
  "https://mangabeira.net/services/web3-growth-audit?utm_source=web3roast&utm_medium=results_page&utm_campaign=roast_to_audit_bridge";

const GrowthAuditBridge = () => {
  return (
    <div className="rounded-xl border border-web3-purple/30 bg-web3-gray p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="bg-web3-purple/20 p-2 rounded-full shrink-0">
          <Compass className="h-5 w-5 text-web3-purple" />
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-web3-purple font-semibold mb-1">
            Want a hand with it?
          </p>
          <p className="text-white font-semibold">
            Want a growth expert to help you ship these fixes?
          </p>
          <p className="text-gray-400 text-sm mt-1">
            Follow this report and you'll get quick wins. If you'd like help putting it in
            place, or a plan for what comes next, the Web3 Growth Audit is me working on
            your growth with you: page, on-chain data, community and a step-by-step plan.
          </p>
        </div>
      </div>
      <a
        href={GROWTH_AUDIT_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 shrink-0 rounded-lg border border-web3-purple/40 px-4 py-2.5 text-sm font-medium text-web3-purple hover:bg-web3-purple/10 transition-colors whitespace-nowrap"
      >
        Get expert help
        <ArrowUpRight className="h-4 w-4" />
      </a>
    </div>
  );
};

export default GrowthAuditBridge;
