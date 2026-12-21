import Link from "next/link";
import FanzaBanner from "./FanzaBanner";

interface UnlimitedPromotionBoxProps {
  compact?: boolean;
  singlePriceDisplay?: string;
}

export default function UnlimitedPromotionBox({
  compact = false,
  singlePriceDisplay,
}: UnlimitedPromotionBoxProps) {
  if (compact) {
    return (
      <section className="my-6 rounded-2xl bg-slate-50 border border-slate-200 p-5 text-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              月額プランとの比較案内
            </span>
            <h3 className="text-sm md:text-base font-extrabold text-slate-800">
              {singlePriceDisplay
                ? `本作（${singlePriceDisplay}）以外にも複数本観るなら「FANZA見放題ch」も選択肢`
                : "複数作品をまとめて観るなら「FANZA見放題ch」も選択肢"}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              対象作品に含まれる場合は月額定額で視聴できます（単品購入と違い、一部新作・独占作は対象外の場合があるため公式ページで対象可否をご確認ください）。
            </p>
          </div>
          <div className="flex flex-wrap gap-2 flex-shrink-0">
            <a
              href="https://al.fanza.co.jp/?lurl=https%3A%2F%2Fwww.dmm.co.jp%2Fmonthly%2Fpremium%2F&af_id=onchan555-003"
              target="_blank"
              rel="sponsored noopener"
              className="text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 px-4 py-2 rounded-xl transition"
            >
              見放題chの対象を確認 ›
            </a>
            <Link
              href="/fanza-tv-plus"
              className="text-xs font-bold text-slate-500 hover:text-slate-700 px-3 py-2 rounded-xl transition"
            >
              料金比較ガイド
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="my-10 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 p-6 md:p-8 border border-slate-700/60 shadow-lg text-white">
      <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
        <div className="space-y-4 max-w-xl text-left">
          <div className="flex items-center gap-2">
            <span className="bg-amber-400/20 border border-amber-400/30 text-amber-300 text-[10px] font-bold tracking-wider px-3 py-1 rounded-full">
              定額動画サブスク案内
            </span>
          </div>

          <h3 className="text-lg md:text-xl font-black text-white leading-snug tracking-tight">
            複数作品をまとめて楽しむなら「FANZA見放題ch」
          </h3>

          <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
            月額定額で対象作品が見放題になる公式プランです。毎月複数本購入する方は料金を比較して選べます。
          </p>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <a
              href="https://al.fanza.co.jp/?lurl=https%3A%2F%2Fwww.dmm.co.jp%2Fmonthly%2Fpremium%2F&af_id=onchan555-003"
              target="_blank"
              rel="sponsored noopener"
              className="inline-flex items-center justify-center text-xs font-bold text-white bg-slate-800 hover:bg-slate-700 border border-slate-600 px-6 py-3 rounded-xl transition text-center"
            >
              FANZA見放題chの公式詳細を見る ›
            </a>
            <Link
              href="/fanza-tv-plus"
              className="inline-flex items-center justify-center text-xs font-bold text-slate-300 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 px-5 py-3 rounded-xl transition text-center"
            >
              見放題chの比較ガイドを見る
            </Link>
          </div>
          <div className="pt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1">🔒 クレジット明細はDMM表記（作品名なし）</span>
            <span className="flex items-center gap-1">📱 スマホ即再生・Web解約可</span>
          </div>
        </div>

        <div className="flex-shrink-0 flex flex-col items-center justify-center p-3 bg-white/5 rounded-2xl border border-white/10 backdrop-blur-md">
          <FanzaBanner bannerId="164_300_250" affiliateId="onchan555-003" width={300} height={250} />
        </div>
      </div>
    </section>
  );
}
