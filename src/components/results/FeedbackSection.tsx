
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import FeedbackItem from '@/components/FeedbackItem';
import { Finding } from '@/types/analysis';
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { ReactNode } from 'react';

interface FeedbackSectionProps {
  findings: Finding[];
  // Free view (no email yet): every section's verdict in one sentence; the
  // full diagnosis, the ranked fixes and the rewrite sit behind lockedSlot.
  locked?: boolean;
  lockedSlot?: ReactNode;
  fixCount?: number;
  hasRewrite?: boolean;
}

const SEVERITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };

// The first sentence of a diagnosis: the free "what's wrong here" line.
// Sentence ends inside quotes ('...here.') and decimals are rare enough in
// this copy that a simple split is fine; cap the length either way.
const firstSentence = (text: string): string => {
  const t = (text || '').trim();
  const m = t.match(/^[\s\S]{20,}?[.!?](?=\s|$)/);
  const s = m ? m[0] : t;
  return s.length > 240 ? s.slice(0, 237).replace(/\s+\S*$/, '') + '…' : s;
};

const FeedbackSection = ({ findings, locked = false, lockedSlot, fixCount = 0, hasRewrite = false }: FeedbackSectionProps) => {
  if (locked) {
    const ranked = [...(findings || [])].sort(
      (a, b) => (SEVERITY_RANK[a.severity] ?? 3) - (SEVERITY_RANK[b.severity] ?? 3)
    );
    const unlockItems = [
      'The full diagnosis for every section',
      fixCount > 0 ? `${fixCount} ${fixCount === 1 ? 'fix' : 'fixes'} ranked by impact, with how to do each` : 'Every fix ranked by impact, with how to do each',
      ...(hasRewrite ? ['A rewritten headline and subheadline for your hero'] : []),
    ];
    return (
      <Card className="border-zinc-800 bg-zinc-900">
        <CardHeader className="pb-2">
          <h2 className="text-xl font-semibold">What's Holding Your Page Back</h2>
          <p className="text-gray-400">What is wrong in each section and the first thing to fix, most urgent first</p>
        </CardHeader>
        <CardContent>
          {ranked.length > 0 ? (
            ranked.map((finding, index) => (
              <FeedbackItem key={index} {...finding} feedback={finding.verdict || firstSentence(finding.feedback)} />
            ))
          ) : (
            <p className="text-gray-400">No feedback items available</p>
          )}

          <div className="mt-6 rounded-xl border border-web3-purple/30 bg-web3-dark/60 p-5">
            <p className="text-sm font-semibold uppercase tracking-wide text-web3-orange mb-3">
              In the full report
            </p>
            <ul className="space-y-2 mb-2">
              {unlockItems.map((item) => (
                <li key={item} className="flex items-start gap-2 text-gray-200 text-sm">
                  <span className="text-web3-purple mt-0.5">✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-center">{lockedSlot}</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader className="pb-2">
        <h2 className="text-xl font-semibold">Detailed Feedback</h2>
        <p className="text-gray-400">Brutally honest feedback to improve your Web3 project</p>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="all" className="w-full">
          <TabsList className="w-full h-auto flex-wrap justify-start">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="high">High Priority</TabsTrigger>
            <TabsTrigger value="medium">Medium</TabsTrigger>
            <TabsTrigger value="low">Low</TabsTrigger>
            <TabsTrigger value="positives">Positives</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="mt-6">
            {findings && findings.length > 0 ? (
              findings.map((finding, index) => (
                <FeedbackItem key={index} {...finding} />
              ))
            ) : (
              <p className="text-gray-400">No feedback items available</p>
            )}
          </TabsContent>
          
          {['high', 'medium', 'low'].map((severity) => (
            <TabsContent key={severity} value={severity} className="mt-6">
              {findings && findings.filter(f => f.severity === severity).length > 0 ? (
                findings
                  .filter(finding => finding.severity === severity)
                  .map((finding, index) => (
                    <FeedbackItem key={index} {...finding} />
                  ))
              ) : (
                <p className="text-gray-400">No {severity} priority issues found</p>
              )}
            </TabsContent>
          ))}
          
          <TabsContent value="positives" className="mt-6">
            <p className="text-gray-400">Positive aspects will be highlighted in future updates</p>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default FeedbackSection;
