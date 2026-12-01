import { useState } from 'react';
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Check, Copy, Eye } from "lucide-react";
import type { FiveSecondRead, TopFix } from '@/types/analysis';

interface TopFixesProps {
  fixes?: TopFix[];
  fiveSecond?: FiveSecondRead | null;
}

// The first thing in the free report (2026-12-01): what a visitor reads in
// 5 seconds, then 3 fixes to ship today, each with the text to paste.
const CopyButton = ({ text }: { text: string }) => {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }).catch(() => {});
      }}
      className="inline-flex items-center gap-1 rounded-md border border-zinc-700 px-2 py-1 text-xs text-gray-300 hover:border-web3-orange hover:text-white"
      aria-label="Copy the new text"
    >
      {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {done ? 'Copied' : 'Copy'}
    </button>
  );
};

const TopFixes = ({ fixes, fiveSecond }: TopFixesProps) => {
  const list = (fixes ?? []).filter((f) => f.title && f.replaceWith);
  if (list.length === 0 && !fiveSecond?.readsAs) return null;

  return (
    <Card className="border-web3-orange/40 bg-zinc-900">
      <CardHeader className="pb-2">
        <h2 className="text-xl font-semibold">Fix These {list.length || ''} Today</h2>
        <p className="text-gray-400">Ranked by impact for the effort. Each one comes with the text to paste.</p>
      </CardHeader>
      <CardContent className="space-y-5">
        {fiveSecond?.readsAs && (
          <div className="rounded-lg bg-web3-dark/60 p-4 border border-zinc-800">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
              <Eye className="h-4 w-4" /> What a first-time visitor gets in 5 seconds
            </p>
            <p className="text-gray-100">"{fiveSecond.readsAs}"</p>
            {!fiveSecond.pass && fiveSecond.missing && (
              <p className="text-sm text-red-300 mt-1">Missing: {fiveSecond.missing}</p>
            )}
          </div>
        )}

        {list.map((f, i) => (
          <div key={i} className="rounded-lg border border-zinc-800 p-4">
            <div className="flex items-start justify-between gap-3 mb-3">
              <h3 className="font-semibold text-gray-100">
                <span className="text-web3-orange mr-2">{i + 1}.</span>{f.title}
              </h3>
              {f.effort && (
                <span className="shrink-0 rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-gray-300">{f.effort}</span>
              )}
            </div>

            {f.onPage && (
              <div className="mb-2">
                <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">On your page now</p>
                <p className={`text-sm ${f.onPageType === 'missing' ? 'text-gray-400 italic' : 'text-gray-300 line-through decoration-red-400/60'}`}>
                  {f.onPageType === 'copy' ? `"${f.onPage}"` : f.onPage}
                </p>
              </div>
            )}

            <div className="rounded-md bg-green-500/10 border border-green-500/30 p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-green-400 mb-1">Replace with</p>
                  <p className="text-gray-100">{f.replaceWith}</p>
                </div>
                <CopyButton text={f.replaceWith} />
              </div>
            </div>

            {(f.where || f.why) && (
              <p className="text-sm text-gray-400 mt-2">
                {f.where && <><span className="text-gray-300">Where:</span> {f.where}. </>}
                {f.why}
              </p>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

export default TopFixes;
