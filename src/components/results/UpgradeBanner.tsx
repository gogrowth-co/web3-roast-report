import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";

interface UpgradeBannerProps {
  onUpgrade: () => void;
  isUpgrading: boolean;
  label: string;
  soldOut: boolean;
  founding: boolean;
  foundingLeft: number;
}

// Sticky Pro Roast offer. Shown to every visitor (gtm-roast-20): it used to
// show anonymous visitors only a signup prompt, so cold ad traffic never saw
// the paid offer. Checkout itself lives in Results (handleUpgradeClick).
const UpgradeBanner = ({ onUpgrade, isUpgrading, label, soldOut, founding, foundingLeft }: UpgradeBannerProps) => {
  const isMobile = useIsMobile();
  const [isHidden, setIsHidden] = useState(() => {
    try {
      return localStorage.getItem('upgradeBannerDismissed') === 'true';
    } catch {
      return false;
    }
  });

  const handleDismiss = () => {
    setIsHidden(true);
    try {
      localStorage.setItem('upgradeBannerDismissed', 'true');
    } catch {
      // storage blocked: dismiss for this page view only
    }
  };

  if (isHidden) return null;

  return (
    <div className="fixed left-0 right-0 bg-zinc-900 border-t border-zinc-800 shadow-lg z-50" style={{ bottom: "var(--consent-h, 0px)" }}>
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between">
        <div className="flex items-center mb-3 sm:mb-0">
          <Sparkles className="h-5 w-5 text-amber-500 mr-2" />
          <span className="text-sm sm:text-base font-medium">
            {soldOut
              ? <>This week&apos;s 5 Pro Roasts are taken. No account needed when it reopens.</>
              : founding
                ? <>Founding price: <span className="text-amber-500 font-bold">{foundingLeft} of 20 left</span>, then $99. No account needed.</>
                : <>A 10-minute video over your page, within 48 hours. No account needed.</>}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="default"
            className="bg-web3-orange hover:bg-web3-orange/90 text-web3-dark"
            size={isMobile ? "sm" : "default"}
            onClick={onUpgrade}
            disabled={isUpgrading || soldOut}
          >
            {isUpgrading ? 'Processing...' : label}
          </Button>
          <button
            onClick={handleDismiss}
            className="text-zinc-400 hover:text-white text-sm"
            aria-label="Dismiss banner"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
};

export default UpgradeBanner;
