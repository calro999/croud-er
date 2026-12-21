import fs from "fs";
import path from "path";
import { isFeaturePost, isValidAffiliateUrl, isVrPost, parsePriceInfo } from "./postUtils";

export interface PostSummary {
  id: string;
  hinban?: string;
  title: string;
  review: string;
  image: string;
  featured_images?: string[];
  sample_images?: string[];
  sample_movie_url?: string;
  affiliate_url: string;
  is_feature?: boolean;
  is_vr?: boolean;
  genres: string[];
  actresses: string[];
  maker: string;
  directors?: string[];
  volume?: string;
  price?: string;
  price_min?: number | null;
  list_price_min?: number | null;
  is_sale?: boolean;
  price_display?: string;
  list_price_display?: string;
  date: string;
  posted_at?: string;
  release_date?: string;
  labels: string[];
}

export interface PostDetail extends PostSummary {
  sample_images?: string[];
  sample_movie_url?: string;
  content?: string;
  body?: string;
}

let cachedSummaryPosts: PostSummary[] | null = null;
const postDetailCache = new Map<string, PostDetail>();

export function getAllSummaryPosts(): PostSummary[] {
  if (cachedSummaryPosts) {
    return cachedSummaryPosts;
  }

  const postsJsonPath = path.join(process.cwd(), "public", "data", "posts.json");
  if (fs.existsSync(postsJsonPath)) {
    try {
      const content = fs.readFileSync(postsJsonPath, "utf-8");
      cachedSummaryPosts = JSON.parse(content) as PostSummary[];
      return cachedSummaryPosts;
    } catch (e) {
      console.error("Failed to parse public/data/posts.json:", e);
    }
  }

  const postsDir = path.join(process.cwd(), "src", "data", "posts");
  if (!fs.existsSync(postsDir)) {
    cachedSummaryPosts = [];
    return [];
  }

  try {
    const files = fs.readdirSync(postsDir).filter((f) => f.endsWith(".json"));
    const now = Date.now();
    const posts: PostSummary[] = [];

    for (const file of files) {
      try {
        const filePath = path.join(postsDir, file);
        const post = JSON.parse(fs.readFileSync(filePath, "utf-8")) as PostDetail;
        if (!post) continue;
        if (!post.id) {
          post.id = file.replace(/\.json$/, "");
        }
        if (post.date && new Date(post.date).getTime() > now) {
          continue;
        }

        const feat = isFeaturePost(post);
        const rawAff = (post.affiliate_url || (post as any).affiliateUrl || "").trim();
        if (!feat && !isValidAffiliateUrl(rawAff)) {
          continue;
        }

        let shortReview = "";
        if (post.review) {
          shortReview = post.review.replace(/<[^>]*>?/gm, "").trim().slice(0, 120);
          if (post.review.length > 120) shortReview += "...";
        }

        const pInfo = parsePriceInfo(post);

        posts.push({
          id: post.id,
          hinban: post.hinban || "",
          title: post.title || "",
          review: shortReview,
          image: post.image || (post as any).imageUrl || "",
          affiliate_url: feat ? "" : rawAff,
          is_feature: feat,
          is_vr: isVrPost(post),
          genres: post.genres || [],
          actresses: post.actresses || ((post as any).actress ? [(post as any).actress] : []),
          maker: post.maker || "",
          directors: post.directors || [],
          volume: post.volume || "",
          price: post.price || "",
          price_min: pInfo.priceMin,
          list_price_min: pInfo.listPriceMin,
          is_sale: pInfo.isSale,
          price_display: pInfo.priceDisplay,
          list_price_display: pInfo.listPriceDisplay,
          date: post.date || "",
          posted_at: post.posted_at || (post.date ? post.date.split(" ")[0] : ""),
          release_date: post.release_date || (post.date ? post.date.split(" ")[0] : ""),
          labels: post.labels || [],
        });
      } catch {
        // skip parse error
      }
    }

    posts.sort((a, b) => new Date(b.posted_at || b.date || 0).getTime() - new Date(a.posted_at || a.date || 0).getTime());
    cachedSummaryPosts = posts;
    return cachedSummaryPosts;
  } catch (e) {
    console.error("Failed to load posts directory:", e);
    cachedSummaryPosts = [];
    return [];
  }
}

export function getPostById(id: string): PostDetail | null {
  if (postDetailCache.has(id)) {
    return postDetailCache.get(id)!;
  }

  const filePath = path.join(process.cwd(), "src", "data", "posts", `${id}.json`);
  if (!fs.existsSync(filePath)) {
    return null;
  }

  try {
    const post = JSON.parse(fs.readFileSync(filePath, "utf-8")) as PostDetail;
    if (!post.id) {
      post.id = id;
    }
    if (!post.affiliate_url && (post as any).affiliateUrl) {
      post.affiliate_url = (post as any).affiliateUrl;
    }
    const feat = isFeaturePost(post);
    post.is_feature = feat;
    post.is_vr = isVrPost(post);

    if (!feat && !isValidAffiliateUrl(post.affiliate_url)) {
      const reviewText = post.review || (post as any).content || "";
      const matched = reviewText.match(/https:\/\/al\.fanza\.co\.jp\/[^\s"'<>]+/);
      if (matched && isValidAffiliateUrl(matched[0])) {
        post.affiliate_url = matched[0];
      } else {
        post.affiliate_url = "";
      }
    }

    const pInfo = parsePriceInfo(post);
    post.price_min = pInfo.priceMin;
    post.list_price_min = pInfo.listPriceMin;
    post.is_sale = pInfo.isSale;
    post.price_display = pInfo.priceDisplay;
    post.list_price_display = pInfo.listPriceDisplay;
    post.posted_at = post.posted_at || (post.date ? post.date.split(" ")[0] : "");
    post.release_date = post.release_date || (post.date ? post.date.split(" ")[0] : "");

    postDetailCache.set(id, post);
    return post;
  } catch (e) {
    console.error(`Failed to read post detail for ${id}:`, e);
    return null;
  }
}

export function getSimilarPosts(currentPost: { id: string; actresses?: string[]; genres?: string[]; maker?: string; directors?: string[] }, limit = 4): { post: PostSummary; matchReason: string }[] {
  const allPosts = getAllSummaryPosts();
  const scored: { post: PostSummary; score: number; matchReason: string }[] = [];

  const currentActresses = currentPost.actresses || [];
  const currentGenres = currentPost.genres || [];

  for (const post of allPosts) {
    if (post.id === currentPost.id) continue;
    if (post.is_feature) continue;

    let score = 0;
    const reasons: string[] = [];

    if (currentActresses.length > 0 && post.actresses) {
      const commonAct = currentActresses.filter(a => post.actresses.includes(a));
      if (commonAct.length > 0) {
        score += 10;
        reasons.push(`${commonAct[0]} 出演作`);
      }
    }

    if (currentGenres.length > 0 && post.genres) {
      const commonGenres = currentGenres.filter(g => post.genres.includes(g));
      if (commonGenres.length > 0) {
        score += commonGenres.length * 2;
        if (reasons.length === 0) {
          reasons.push(`同ジャンル「${commonGenres[0]}」`);
        }
      }
    }

    if (currentPost.maker && post.maker && currentPost.maker === post.maker) {
      score += 3;
      if (reasons.length === 0) {
        reasons.push(`${currentPost.maker} 人気作`);
      }
    }

    if (score > 0) {
      scored.push({
        post,
        score,
        matchReason: reasons[0] || "おすすめ類似作品"
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  if (scored.length < limit) {
    for (const post of allPosts) {
      if (post.id === currentPost.id || post.is_feature || scored.some(s => s.post.id === post.id)) continue;
      scored.push({
        post,
        score: 1,
        matchReason: "話題の注目作"
      });
      if (scored.length >= limit) break;
    }
  }

  return scored.slice(0, limit);
}

export function getRelatedPosts(currentPost: { id: string; actresses?: string[]; genres?: string[]; maker?: string }): PostSummary[] {
  return getSimilarPosts(currentPost, 3).map(s => s.post);
}

export function getAllPostIds(): string[] {
  const posts = getAllSummaryPosts();
  return posts.map((p) => p.id);
}
