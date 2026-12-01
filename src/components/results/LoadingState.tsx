
import { useEffect, useState } from "react";
import { Loader2, Check } from "lucide-react";

interface LoadingStateProps {
  message: string;
  description: string;
  // Optional run steps: each one starts at its `at` second (since startedAt).
  // Times are estimates of the real pipeline, shown so a 20-40 s wait reads
  // as progress rather than a frozen spinner.
  steps?: { label: string; at: number }[];
  startedAt?: number;
}

const LoadingState = ({ message, description, steps, startedAt }: LoadingStateProps) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!steps) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [steps]);

  const elapsed = startedAt ? Math.max(0, (now - startedAt) / 1000) : 0;
  const current = steps ? steps.reduce((acc, s, i) => (elapsed >= s.at ? i : acc), 0) : -1;

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-4">
      <div className="relative">
        <Loader2 className="h-12 w-12 animate-spin text-web3-purple relative z-10" />
      </div>
      <h2 className="text-2xl font-bold mt-6 mb-2 text-center">{message}</h2>
      <p className="text-gray-400 text-center">{description}</p>
      {steps && (
        <ul className="mt-8 space-y-3 w-full max-w-xs" aria-live="polite">
          {steps.map((s, i) => (
            <li key={s.label} className={`flex items-center gap-3 text-sm ${i < current ? 'text-gray-400' : i === current ? 'text-white font-medium' : 'text-gray-600'}`}>
              {i < current ? (
                <Check className="h-4 w-4 text-green-400 shrink-0" />
              ) : i === current ? (
                <Loader2 className="h-4 w-4 animate-spin text-web3-purple shrink-0" />
              ) : (
                <span className="h-4 w-4 rounded-full border border-gray-700 shrink-0" />
              )}
              {s.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default LoadingState;
