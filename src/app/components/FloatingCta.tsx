"use client";

import { useEffect, useState } from "react";
import { isValidAffiliateUrl } from "@/lib/postUtils";

interface FloatingCtaProps {
  affiliateUrl: string;
  title: string;
  actressName?: string;
  hinbanText?: string;
  ctaLabel: string;
  priceDisplay?: string;
}

export default function FloatingCta({
  affiliateUrl,
  title,
  actressName,
  hinbanText,
  ctaLabel,
  priceDisplay,
}: FloatingCtaProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 360) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (!isVisible || !isValidAffiliateUrl(affiliateUrl)) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-2 sm:p-2.5 bg-slate-950/95 backdrop-blur-md border-t border-rose-500/40 shadow-2xl transition-all duration-300">
      <div className="max-w-4xl mx-auto space-y-1.5">
        <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-400 px-1">
          <div className="flex items-center gap-2 truncate">
            <span className="text-emerald-400 font-bold flex items-center gap-0.5">
              <span>🔒</span><span>明細はDMM表記（作品名なし）</span>
            </span>
            {priceDisplay && (
              <>
                <span className="hidden sm:inline text-slate-500">•</span>
                <span className="hidden sm:inline text-amber-300 font-bold">価格: {priceDisplay}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-slate-400 text-[10px] flex-shrink-0">
            <span>PayPay・楽天ペイ・クレカ対応</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden md:block flex-1 min-w-0 pr-2">
            <div className="flex items-center gap-1.5 text-[10px] text-amber-400 font-bold mb-0.5">
              {hinbanText && <span className="bg-amber-400/20 px-1.5 py-0.5 rounded">{hinbanText}</span>}
              {actressName && <span className="truncate">出演: {actressName}</span>}
            </div>
            <p className="text-xs font-bold text-white truncate max-w-sm">{title}</p>
          </div>

          <a
            href={affiliateUrl}
            target="_blank"
            rel="sponsored noopener"
            className="flex-1 text-center px-4 py-2.5 bg-gradient-to-r from-rose-600 via-rose-500 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-rose-600/30 flex items-center justify-center gap-1.5 transform active:scale-95 transition"
          >
            <span className="truncate">{ctaLabel}</span>
            <span className="text-[10px] opacity-80">›</span>
          </a>
        </div>
      </div>
    </div>
  );
}
