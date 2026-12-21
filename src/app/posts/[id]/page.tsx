import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { censorText } from "@/lib/censor";
import { getActressSlug, getGenreSlug } from "@/lib/slugs";
import UnlimitedPromotionBox from "@/app/components/UnlimitedPromotionBox";
import TenSelectionCollage from "@/app/components/TenSelectionCollage";
import FloatingCta from "@/app/components/FloatingCta";
import { getAllPostIds, getPostById, getSimilarPosts } from "@/lib/posts";
import { getActressWikiData, getSimilarActresses } from "@/lib/actress";
import {
  formatDisplayDate,
  getCardCtaLabel,
  getPurchaseCtaLabel,
  isFeaturePost,
  isUnlimitedBetterValue,
  isValidAffiliateUrl,
  isVrPost,
  parsePriceInfo,
} from "@/lib/postUtils";

export const dynamicParams = false;

export async function generateStaticParams() {
  const ids = getAllPostIds();
  return ids.map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const post = getPostById(id);

  if (!post) {
    return {
      title: "記事が見つかりません",
    };
  }

  const isFeature = isFeaturePost(post);

  if (isFeature) {
    const cleanContent = (post.review || (post as any).content || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ");
    const desc = cleanContent.slice(0, 155) + "...";
    return {
      title: post.title,
      description: desc,
      keywords: (post.genres || post.labels || []).join(","),
      alternates: {
        canonical: `https://haitoku.pages.dev/posts/${id}`,
      },
      openGraph: {
        title: post.title,
        description: desc,
        url: `https://haitoku.pages.dev/posts/${id}`,
        type: "article",
        publishedTime: post.posted_at || post.date || undefined,
        authors: ["背徳の深夜書斎"],
        images: post.image ? [{ url: post.image, alt: post.title, width: 800, height: 538 }] : [],
      },
      twitter: {
        card: "summary_large_image",
        title: post.title,
        description: desc,
        images: post.image ? [post.image] : [],
      },
    };
  }

  try {
    const hinbanText = post.hinban || post.id;
    const actressText = (post.actresses || []).join("・");
    const rawCleanTitle = post.title.replace(/【.*?】|\[.*?\]/g, "").trim() || post.title;
    const cleanTitle = rawCleanTitle.length > 40 ? rawCleanTitle.slice(0, 40) + "…" : rawCleanTitle;

    const hash = (post.id || "").split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const titlePatterns = [
      actressText
        ? `【${hinbanText}】${actressText}『${cleanTitle}』の見どころ・作品詳細レビュー`
        : `【${hinbanText}】『${cleanTitle}』の見どころ＆作品詳細レビュー`,
      actressText
        ? `${hinbanText} ${actressText}『${cleanTitle}』作品レビュー・見どころ解説`
        : `${hinbanText}『${cleanTitle}』見どころ・収録内容レビュー`,
      actressText
        ? `【${hinbanText} レビュー】${actressText}出演『${cleanTitle}』の見どころまとめ`
        : `【${hinbanText} レビュー】『${cleanTitle}』のシチュエーションと魅力を解説`,
    ];
    const titleText = titlePatterns[hash % titlePatterns.length];

    const cleanReview = ((post as any).body || post.review || (post as any).content || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ");
    const reviewExcerpt = cleanReview.slice(0, 75) + "...";
    const priceInfo = parsePriceInfo(post);
    const priceNote = priceInfo.priceDisplay ? `価格：${priceInfo.priceDisplay}。` : "";

    const descriptionText = actressText
      ? `【品番：${hinbanText}】${actressText}出演『${cleanTitle}』の作品詳細レビュー。${priceNote}${reviewExcerpt}`
      : `【品番：${hinbanText}】『${cleanTitle}』の作品詳細レビュー。${priceNote}${reviewExcerpt}`;

    const keywords = [
      ...(post.actresses || []).map((a) => `${a} レビュー`),
      ...(post.actresses || []).map((a) => `${a} 出演作品`),
      ...(post.genres || []),
      hinbanText,
      post.title,
      "FANZA",
      "AV レビュー",
    ];

    return {
      title: titleText,
      description: descriptionText.slice(0, 155),
      keywords: keywords.join(","),
      alternates: {
        canonical: `https://haitoku.pages.dev/posts/${id}`,
      },
      openGraph: {
        title: censorText(titleText),
        description: censorText(descriptionText.slice(0, 155)),
        url: `https://haitoku.pages.dev/posts/${id}`,
        type: "article",
        publishedTime: post.posted_at || post.date || undefined,
        authors: ["背徳の深夜書斎"],
        images: post.image ? [{ url: post.image, alt: censorText(post.title), width: 800, height: 538 }] : [],
      },
      twitter: {
        card: "summary_large_image",
        title: censorText(titleText),
        description: censorText(descriptionText.slice(0, 155)),
        images: post.image ? [post.image] : [],
      },
    };
  } catch (e) {
    console.error(`Failed to generate metadata for post ${id}:`, e);
    return {
      title: "背徳の深夜書斎",
    };
  }
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = getPostById(id);

  if (!post) {
    notFound();
  }

  // 発売日時前の未発売・予約商品は発売日まで非表示（404）
  if (post.date && new Date(post.date).getTime() > Date.now()) {
    notFound();
  }

  const isFeature = isFeaturePost(post);

  // ==========================================
  // 🌟 特集記事専用の独立レンダリング
  // ==========================================
  if (isFeature) {
    const articleContent = (post as any).content || post.review || "";
    const postedDate = formatDisplayDate(post.posted_at || post.date) || new Date().toISOString().split("T")[0];
    const featureSchema = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: post.title,
      description: post.title,
      image: post.image ? [post.image] : [],
      author: {
        "@type": "Organization",
        name: "背徳の深夜書斎",
        url: "https://haitoku.pages.dev",
      },
      publisher: {
        "@type": "Organization",
        name: "背徳の深夜書斎",
        url: "https://haitoku.pages.dev",
      },
      datePublished: postedDate,
      dateModified: postedDate,
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": `https://haitoku.pages.dev/posts/${post.id}`,
      },
    };

    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(featureSchema) }} />

        <div className="space-y-6 max-w-5xl mx-auto pb-16" lang="ja">
          <nav aria-label="パンくずリスト" className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Link href="/" className="hover:text-purple-600 transition-colors">ホーム</Link>
            <span className="text-slate-300">›</span>
            <Link href="/features" className="hover:text-purple-600 transition-colors">特集一覧</Link>
            <span className="text-slate-300">›</span>
            <span className="text-slate-700 font-bold line-clamp-1 max-w-[240px]">{post.title}</span>
          </nav>

          <div className="bg-slate-950 text-slate-100 rounded-3xl p-4 sm:p-8 md:p-10 shadow-2xl border border-slate-800">
            <div dangerouslySetInnerHTML={{ __html: articleContent }} />
          </div>

          <UnlimitedPromotionBox />

          <section className="rounded-2xl bg-slate-900 border border-slate-700/60 p-6 text-white shadow-sm space-y-3">
            <h3 className="text-base md:text-lg font-extrabold text-white">
              FANZA公式セール会場もあわせてチェック
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              対象作品が割引価格になっている公式セールは随時更新されています。
            </p>
            <div className="pt-1 flex flex-wrap gap-3">
              <a
                href="https://al.fanza.co.jp/?lurl=https%3A%2F%2Fvideo.dmm.co.jp%2Fsale%2F&af_id=onchan555-003"
                target="_blank"
                rel="sponsored noopener"
                className="inline-flex items-center justify-center text-xs md:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 px-5 py-3 rounded-xl transition"
              >
                FANZA公式セール会場を見る ›
              </a>
              <Link
                href="/manga"
                className="inline-flex items-center justify-center text-xs md:text-sm font-bold text-slate-200 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 px-5 py-3 rounded-xl transition"
              >
                📚 FANZA漫画コーナーを見る
              </Link>
            </div>
          </section>
        </div>
      </>
    );
  }

  // ==========================================
  // 🎬 通常の単品AV作品レビュー詳細レンダリング
  // ==========================================
  const hasValidAff = isValidAffiliateUrl(post.affiliate_url);
  if (!hasValidAff) {
    notFound();
  }

  const hinbanText = post.hinban || post.id;
  const similarItems = getSimilarPosts(post, 4);
  const isVr = isVrPost(post);
  const priceInfo = parsePriceInfo(post);
  const purchaseCtaLabel = getPurchaseCtaLabel(post);
  const showUnlimitedComparison = isUnlimitedBetterValue(post);
  const postedDate = formatDisplayDate(post.posted_at || post.date) || new Date().toISOString().split("T")[0];
  const releaseDate = formatDisplayDate(post.release_date || post.date);

  const mainActress = post.actresses && post.actresses.length > 0 ? post.actresses[0] : null;
  const similarActresses = mainActress ? getSimilarActresses(mainActress, 3) : [];

  const cleanReviewText = post.review ? post.review.replace(/<[^>]*>/g, "") : "";
  const actressNames = (post.actresses || []).join("・");
  const genreNames = (post.genres || []).join("・");

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `${post.title}【${hinbanText}】${actressNames ? actressNames + "の" : ""}作品レビュー`,
    description: cleanReviewText.slice(0, 150) + "...",
    image: post.image ? [post.image] : [],
    author: {
      "@type": "Organization",
      name: "背徳の深夜書斎",
      url: "https://haitoku.pages.dev",
    },
    publisher: {
      "@type": "Organization",
      name: "背徳の深夜書斎",
      url: "https://haitoku.pages.dev",
    },
    datePublished: postedDate,
    dateModified: postedDate,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `https://haitoku.pages.dev/posts/${post.id}`,
    },
    keywords: [hinbanText, post.title, ...(post.actresses || []), ...(post.genres || [])].join(","),
  };

  // 実データに基づくFAQ構造化データ（固定価格文言・架空評価なし）
  const faqAnswerDelivery = priceInfo.priceDisplay
    ? `「${post.title}」（品番：${hinbanText}）はFANZA（DMM）で公式配信されています。掲載時点の価格は${priceInfo.priceDisplay}${priceInfo.isSale && priceInfo.listPriceDisplay ? `（通常価格${priceInfo.listPriceDisplay}）` : ""}です。最新価格や配信形式はFANZA公式作品ページでご確認ください。`
    : `「${post.title}」（品番：${hinbanText}）はFANZA（DMM）で公式配信されています。最新の販売価格や配信形式はFANZA公式作品ページでご確認ください。`;

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `${post.title}（${hinbanText}）の配信先と価格は？`,
        acceptedAnswer: {
          "@type": "Answer",
          text: faqAnswerDelivery,
        },
      },
      ...(post.actresses && post.actresses.length > 0
        ? [
            {
              "@type": "Question",
              name: `${post.actresses[0]}の他の出演作品は？`,
              acceptedAnswer: {
                "@type": "Answer",
                text: `${post.actresses[0]}のプロフィールや他の出演作品は当サイトの女優ページでご確認いただけます。`,
              },
            },
          ]
        : []),
      ...(genreNames
        ? [
            {
              "@type": "Question",
              name: `${post.title}のジャンルは？`,
              acceptedAnswer: {
                "@type": "Answer",
                text: `登録ジャンルは「${genreNames}」です。`,
              },
            },
          ]
        : []),
    ],
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "ホーム",
        item: "https://haitoku.pages.dev",
      },
      ...(mainActress
        ? [
            {
              "@type": "ListItem",
              position: 2,
              name: mainActress,
              item: `https://haitoku.pages.dev/actress/${getActressSlug(mainActress)}`,
            },
          ]
        : []),
      {
        "@type": "ListItem",
        position: mainActress ? 3 : 2,
        name: post.title,
        item: `https://haitoku.pages.dev/posts/${post.id}`,
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />

      <article className="space-y-8 max-w-4xl mx-auto pb-20" lang="ja">
        {/* パンくずナビゲーション */}
        <nav aria-label="パンくずリスト" className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <Link href="/" className="hover:text-rose-600 transition-colors duration-200">ホーム</Link>
          <span className="text-slate-300">›</span>
          {mainActress && (
            <>
              <Link href={`/actress/${getActressSlug(mainActress)}`} className="hover:text-rose-600 transition-colors duration-200">
                {mainActress}
              </Link>
              <span className="text-slate-300">›</span>
            </>
          )}
          <span className="text-slate-700 line-clamp-1 max-w-[220px]">{post.title}</span>
        </nav>

        {/* メイン詳細パネル */}
        <div className="border border-slate-200 bg-white rounded-3xl p-6 md:p-10 shadow-sm space-y-8">
          {/* ヘッダー情報 */}
          <header className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold text-slate-500 tracking-wider">
              <time dateTime={postedDate}>投稿日: {postedDate}</time>
              {releaseDate && releaseDate !== postedDate && (
                <>
                  <span>•</span>
                  <span>発売日: {releaseDate}</span>
                </>
              )}
              {post.maker && (
                <>
                  <span>•</span>
                  <span className="text-rose-600">{post.maker}</span>
                </>
              )}
              {post.volume && (
                <>
                  <span>•</span>
                  <span className="text-slate-700">収録 {post.volume}分</span>
                </>
              )}
              {isVr && (
                <span className="bg-indigo-600 text-white px-2 py-0.5 rounded font-black text-[10px]">
                  VR専用作品
                </span>
              )}
            </div>
            <h1 className="text-xl md:text-3xl font-black leading-snug text-slate-900">
              {post.title}
            </h1>
            {post.labels && post.labels.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {post.labels.map((lbl) => (
                  <span key={lbl} className="bg-rose-50 text-rose-600 border border-rose-100 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                    #{lbl}
                  </span>
                ))}
              </div>
            )}
          </header>

          {/* アートジャケット画像 */}
          <section className="flex justify-center bg-slate-900 rounded-2xl p-4 border border-slate-800 overflow-hidden" aria-label="作品ジャケット">
            {post.featured_images && post.featured_images.length >= 4 ? (
              <div className="w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl">
                <TenSelectionCollage
                  images={post.featured_images}
                  fallbackImage={post.image}
                  title={post.title}
                  actressName={mainActress || "人気女優"}
                />
              </div>
            ) : (
              <a href={post.affiliate_url} target="_blank" rel="sponsored noopener" className="block relative group max-w-full">
                <img
                  src={post.image}
                  alt={`${post.title} ジャケット公式画像`}
                  referrerPolicy="no-referrer"
                  className="max-h-[500px] w-auto object-contain rounded-xl shadow-2xl group-hover:opacity-95 transition duration-300"
                />
              </a>
            )}
          </section>

          {/* 価格＋購入 主CTAボックス（冒頭・単品購入に集中） */}
          <section className="bg-gradient-to-r from-slate-900 to-slate-950 text-white p-5 md:p-6 rounded-2xl border border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
              <div className="space-y-1 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest bg-amber-400/10 px-2.5 py-0.5 rounded border border-amber-400/20">
                    FANZA 公式配信
                  </span>
                  {priceInfo.isSale && (
                    <span className="text-[10px] font-black text-slate-950 bg-amber-400 px-2 py-0.5 rounded">
                      セール中
                    </span>
                  )}
                  <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                    🔒 明細はDMM表記のみ
                  </span>
                </div>
                {priceInfo.priceDisplay ? (
                  <div className="flex items-baseline gap-2.5 pt-1">
                    <span className="text-2xl md:text-3xl font-black text-amber-400">
                      {priceInfo.priceDisplay}
                    </span>
                    {priceInfo.isSale && priceInfo.listPriceDisplay && (
                      <span className="text-xs text-slate-400 line-through">
                        通常 {priceInfo.listPriceDisplay}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400">（税込・配信価格）</span>
                  </div>
                ) : (
                  <p className="text-sm font-bold text-white pt-1">
                    FANZA公式ページで最新価格・配信形式を確認できます
                  </p>
                )}
              </div>
              <div className="text-[11px] text-slate-400 flex flex-wrap sm:flex-col gap-1.5 flex-shrink-0">
                <span className="flex items-center gap-1 text-slate-300">💳 PayPay・楽天ペイ・クレカ対応</span>
                <span className="flex items-center gap-1 text-emerald-400">📱 アプリ不要・ブラウザ即再生</span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <a
                href={post.affiliate_url}
                target="_blank"
                rel="sponsored noopener"
                className="w-full text-center px-6 py-4 bg-gradient-to-r from-rose-600 via-rose-500 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white text-sm md:text-base font-black rounded-xl shadow-lg shadow-rose-600/30 transition flex items-center justify-center gap-2"
              >
                <span>🛒</span>
                <span>{purchaseCtaLabel}</span>
                <span className="text-xs opacity-80">›</span>
              </a>
            </div>
          </section>

          {/* 作品基本スペック情報（API実データ表示） */}
          <section className="p-5 md:p-6 rounded-3xl bg-slate-50 border border-slate-200 text-xs space-y-4 shadow-sm" aria-label="作品基本スペック情報">
            <h2 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
              作品データ（FANZA公式情報）
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-b border-slate-200/80 pb-4">
              <div className="space-y-1">
                <span className="text-slate-400 font-bold uppercase tracking-wider block text-[9px]">品番</span>
                <span className="text-slate-900 font-black font-mono text-sm">{hinbanText}</span>
              </div>
              {post.maker && (
                <div className="space-y-1">
                  <span className="text-slate-400 font-bold uppercase tracking-wider block text-[9px]">メーカー</span>
                  <div className="text-slate-800 font-bold text-xs">
                    <Link href={`/maker/${encodeURIComponent(post.maker)}`} className="text-slate-700 hover:text-rose-600 underline">
                      {post.maker}
                    </Link>
                  </div>
                </div>
              )}
              {post.directors && post.directors.length > 0 && (
                <div className="space-y-1">
                  <span className="text-slate-400 font-bold uppercase tracking-wider block text-[9px]">監督</span>
                  <span className="text-slate-800 font-bold text-xs">{post.directors.join("・")}</span>
                </div>
              )}
              {post.volume && (
                <div className="space-y-1">
                  <span className="text-slate-400 font-bold uppercase tracking-wider block text-[9px]">収録時間</span>
                  <span className="text-slate-900 font-bold text-sm">{post.volume}分</span>
                </div>
              )}
              {releaseDate && (
                <div className="space-y-1">
                  <span className="text-slate-400 font-bold uppercase tracking-wider block text-[9px]">発売日</span>
                  <span className="text-slate-900 font-bold text-xs">{releaseDate}</span>
                </div>
              )}
              {priceInfo.priceDisplay && (
                <div className="space-y-1">
                  <span className="text-slate-400 font-bold uppercase tracking-wider block text-[9px]">販売価格</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-rose-600 font-black text-sm">{priceInfo.priceDisplay}</span>
                    {priceInfo.isSale && priceInfo.listPriceDisplay && (
                      <span className="text-[10px] text-slate-400 line-through">{priceInfo.listPriceDisplay}</span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 出演女優タグ */}
            {post.actresses && post.actresses.length > 0 && (
              <div className="space-y-2">
                <span className="text-[10px] font-bold text-rose-600 bg-rose-50 border border-rose-100 px-2.5 py-0.5 rounded-full uppercase inline-block">
                  出演女優
                </span>
                <div className="flex flex-wrap gap-2 pt-1">
                  {post.actresses.map((a) => (
                    <Link
                      key={a}
                      href={`/actress/${getActressSlug(a)}`}
                      className="inline-flex items-center gap-1.5 bg-white hover:bg-rose-500 text-rose-600 hover:text-white border border-rose-200 hover:border-rose-500 px-3.5 py-1.5 rounded-xl font-black text-xs shadow-sm transition duration-200"
                    >
                      <span>{a}</span>
                      <span className="text-[10px] opacity-80">の出演作一覧 ›</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* 作品属性タグ */}
            {post.genres && post.genres.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-200/60">
                <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-full uppercase inline-block">
                  ジャンル
                </span>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {post.genres.map((g) => (
                    <Link
                      key={g}
                      href={`/genre/${getGenreSlug(g)}`}
                      className="inline-block bg-white hover:bg-indigo-600 text-slate-700 hover:text-white border border-slate-200 hover:border-indigo-600 px-2.5 py-1 rounded-lg text-xs font-bold transition shadow-2xs"
                    >
                      #{g}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* サンプル写真スライド */}
          {post.sample_images && post.sample_images.length > 0 && (
            <section className="space-y-3" aria-label="サンプル場面カット">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                📷 サンプル場面カット（{post.sample_images.length}枚）
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {post.sample_images.slice(0, 10).map((imgUrl, idx) => (
                  <a
                    key={idx}
                    href={post.affiliate_url}
                    target="_blank"
                    rel="sponsored noopener"
                    className="block aspect-video relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 hover:border-slate-400 transition duration-200"
                  >
                    <img
                      src={imgUrl}
                      alt={`${post.title} サンプル場面カット ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </a>
                ))}
              </div>
            </section>
          )}

          {/* レビューテキスト */}
          <section className="prose prose-slate max-w-none text-slate-700 space-y-6 leading-relaxed text-sm md:text-base font-medium" aria-label="詳細考察レビュー">
            <div
              className="review-content-html"
              dangerouslySetInnerHTML={{ __html: post.review || (post as any).content || "" }}
            />
          </section>

          {/* レビュー直後の主CTA（価格＋購入訴求1本に集中） */}
          <section className="py-6 text-center space-y-4 bg-gradient-to-r from-rose-50 via-pink-50 to-rose-50 border border-rose-200/80 rounded-3xl p-6 shadow-sm">
            <div className="space-y-1">
              <span className="text-[10px] font-black text-rose-600 bg-rose-100/90 px-3 py-1 rounded-full uppercase tracking-wider">
                OFFICIAL STREAMING & DOWNLOAD
              </span>
              <h3 className="text-base md:text-lg font-black text-slate-900 pt-1">
                『{post.title}』の本編をFANZAで購入する
              </h3>
              {priceInfo.priceDisplay && (
                <p className="text-sm font-black text-rose-600">
                  販売価格：{priceInfo.priceDisplay}
                  {priceInfo.isSale && priceInfo.listPriceDisplay && (
                    <span className="ml-2 text-xs text-slate-400 line-through font-normal">
                      通常 {priceInfo.listPriceDisplay}
                    </span>
                  )}
                </p>
              )}
            </div>

            <div className="flex flex-col items-center justify-center gap-3 pt-1">
              <a
                href={post.affiliate_url}
                target="_blank"
                rel="sponsored noopener"
                className="w-full sm:w-auto px-8 py-4 text-sm md:text-base font-black text-white bg-gradient-to-r from-rose-600 via-rose-500 to-pink-600 hover:from-rose-500 hover:to-pink-500 rounded-xl shadow-lg shadow-rose-600/30 transition duration-200 transform hover:-translate-y-0.5"
              >
                🛒 {purchaseCtaLabel} ›
              </a>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-500 border-t border-rose-200/50">
              <span className="flex items-center gap-1 font-bold text-slate-700">🔒 クレカ明細はDMM表記（作品名なし）</span>
              <span className="flex items-center gap-1">💳 PayPay・楽天ペイ・コンビニ決済対応</span>
              <span className="flex items-center gap-1">📱 スマホ・PCで今すぐ即再生OK</span>
            </div>
          </section>

          {/* サンプル動画 */}
          {post.sample_movie_url && (
            <section className="space-y-3 pt-4 border-t border-slate-100">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                🎥 サンプル動画
              </h3>
              <div className="w-full aspect-video rounded-2xl overflow-hidden bg-black border border-slate-800 shadow-xl">
                <iframe
                  src={post.sample_movie_url}
                  className="w-full h-full border-none"
                  allowFullScreen
                  scrolling="no"
                  title={`${post.title} サンプル動画`}
                />
              </div>
              <div className="pt-1 text-center">
                <a
                  href={post.affiliate_url}
                  target="_blank"
                  rel="sponsored noopener"
                  className="inline-block text-xs font-black text-rose-600 hover:text-rose-500 bg-rose-50 hover:bg-rose-100/80 border border-rose-200 px-6 py-2.5 rounded-xl transition"
                >
                  👉 続きの本編を{purchaseCtaLabel}
                </a>
              </div>
            </section>
          )}

          {/* 類似作品レコメンド */}
          <section className="pt-6 border-t border-slate-100 space-y-4" aria-label="類似作品レコメンド">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-rose-600 bg-rose-50 border border-rose-100 px-2.5 py-0.5 rounded-full uppercase">
                SIMILAR WORKS
              </span>
              <h2 className="text-lg md:text-xl font-black text-slate-900">
                おすすめ類似作品
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {similarItems.map(({ post: relPost, matchReason }) => {
                const relHasAff = !isFeaturePost(relPost) && isValidAffiliateUrl(relPost.affiliate_url);
                const relPrice = parsePriceInfo(relPost);
                return (
                  <div key={relPost.id} className="flex gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 hover:border-rose-300 transition duration-200 group">
                    <div className="w-20 h-28 bg-slate-200 rounded-xl overflow-hidden flex-shrink-0 relative">
                      {relPost.image ? (
                        <img src={relPost.image} alt={relPost.title} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition duration-300" loading="lazy" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400 text-[10px]">No Image</div>
                      )}
                    </div>
                    <div className="flex-1 flex flex-col justify-between space-y-1.5">
                      <div>
                        <span className="text-[9px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100 inline-block mb-1">
                          {matchReason}
                        </span>
                        <h3 className="text-xs font-bold text-slate-900 leading-snug line-clamp-2 group-hover:text-rose-600 transition">
                          <Link href={`/posts/${relPost.id}`}>{relPost.title}</Link>
                        </h3>
                        {relPrice.priceDisplay && (
                          <p className="text-[11px] font-black text-rose-600 mt-1">{relPrice.priceDisplay}</p>
                        )}
                      </div>
                      <div className="flex gap-2 pt-1">
                        <Link href={`/posts/${relPost.id}`} className="flex-1 text-center text-[11px] font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 py-1.5 rounded-lg transition">
                          詳細
                        </Link>
                        {relHasAff && (
                          <a href={relPost.affiliate_url} target="_blank" rel="sponsored noopener" className="flex-1 text-center text-[11px] font-bold text-white bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-pink-500 py-1.5 rounded-lg shadow transition">
                            {getCardCtaLabel(relPost)}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 女優レコメンド */}
          {mainActress && similarActresses.length > 0 && (
            <section className="pt-6 border-t border-slate-100 space-y-4">
              <div className="space-y-1">
                <h2 className="text-lg md:text-xl font-black text-slate-900">
                  『{mainActress}』が好きならこの女優もチェック
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                {similarActresses.map((sim) => (
                  <Link
                    key={sim.name}
                    href={`/actress/${getActressSlug(sim.name)}`}
                    className="group flex sm:flex-col bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden hover:border-indigo-300 hover:shadow-sm transition p-3 gap-3"
                  >
                    <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto rounded-full bg-slate-200 overflow-hidden relative flex-shrink-0">
                      {sim.image ? (
                        <img src={sim.image} alt={sim.name} className="w-full h-full object-cover group-hover:scale-110 transition" loading="lazy" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-400 font-bold">{sim.name[0]}</div>
                      )}
                    </div>
                    <div className="flex-1 space-y-1 text-left sm:text-center">
                      <h3 className="text-xs md:text-sm font-bold text-slate-900 group-hover:text-indigo-600 truncate">{sim.name}</h3>
                      <div className="bg-white border border-indigo-100 rounded-lg p-2 text-left">
                        <p className="text-[10px] text-slate-600 line-clamp-2 leading-relaxed">{sim.reason}</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* 関連ジャンル一覧 */}
          {post.genres && post.genres.length > 0 && (
            <section className="pt-6 border-t border-slate-100 space-y-3">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                🏷️ 関連ジャンル
              </h3>
              <div className="flex flex-wrap gap-2">
                {post.genres.slice(0, 10).map((g) => (
                  <Link
                    key={g}
                    href={`/genre/${getGenreSlug(g)}`}
                    className="text-xs font-bold text-slate-700 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 border border-slate-200 px-3.5 py-1.5 rounded-full transition"
                  >
                    #{g}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* 最終購入CTA + 副リンク（無料プレビューは下部サブリンクのみ） */}
          <section className="pt-6 border-t border-slate-100 text-center space-y-4" aria-label="購入案内">
            <h3 className="text-base md:text-xl font-black text-slate-900">
              『{post.title}』をFANZAで購入する
            </h3>

            <div className="flex flex-col items-center justify-center gap-3">
              <a
                href={post.affiliate_url}
                target="_blank"
                rel="sponsored noopener"
                className="w-full sm:w-auto px-8 py-4 text-base font-extrabold text-white bg-gradient-to-r from-rose-600 via-rose-500 to-pink-600 hover:from-rose-500 hover:to-pink-500 rounded-2xl shadow-xl shadow-rose-600/30 transition duration-200 cursor-pointer transform hover:-translate-y-0.5"
              >
                🛒 {purchaseCtaLabel} ›
              </a>
              <a
                href={post.affiliate_url}
                target="_blank"
                rel="sponsored noopener"
                className="text-xs text-slate-500 hover:text-rose-600 underline underline-offset-4 transition"
              >
                購入前にFANZA公式ページでサンプル・無料プレビューを確認する
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-500">
              <span className="flex items-center gap-1 font-bold text-slate-700">🔒 クレカ明細はDMM表記（作品名なし）</span>
              <span className="flex items-center gap-1">💳 PayPay・楽天ペイ・クレカ対応</span>
              <span className="flex items-center gap-1">📱 アプリ不要・スマホ即再生</span>
            </div>
          </section>

          {/* 見放題案内：単品価格が見放題月額を上回る場合のみ控えめな比較枠を表示。それ以外は1行テキスト案内のみ */}
          {showUnlimitedComparison ? (
            <UnlimitedPromotionBox compact singlePriceDisplay={priceInfo.priceDisplay} />
          ) : (
            <div className="pt-4 border-t border-slate-100 text-center text-[11px] text-slate-400">
              毎月複数本視聴される方向けの定額プランについては{" "}
              <Link href="/fanza-tv-plus" className="text-slate-500 hover:text-rose-600 underline">
                FANZA見放題chの料金比較ガイド
              </Link>{" "}
              も参考になります。
            </div>
          )}
        </div>

        {/* 画面下部追従フロートCTA（単品購入のみ） */}
        <FloatingCta
          affiliateUrl={post.affiliate_url}
          title={post.title}
          actressName={mainActress || undefined}
          hinbanText={hinbanText}
          ctaLabel={purchaseCtaLabel}
          priceDisplay={priceInfo.priceDisplay || undefined}
        />
      </article>
    </>
  );
}
