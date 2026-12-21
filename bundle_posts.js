const fs = require('fs');
const path = require('path');

// ビルド時に個別JSONファイルを結合して一時的なposts.jsonを生成し、
// Next.jsビルドがそれを静的読み込みできるようにするプレビルド処理
const POSTS_DIR = path.join(__dirname, 'src', 'data', 'posts');
const PUBLIC_DATA_DIR = path.join(__dirname, 'public', 'data');
const OUTPUT_FILE = path.join(PUBLIC_DATA_DIR, 'posts.json');

function isValidAffiliateUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const s = url.trim();
  if (!s || s === '#' || s === '/') return false;
  if (!/^https?:\/\//i.test(s)) return false;
  if (/^https?:\/\/(?:www\.|al\.)?(?:dmm|fanza)\.co\.jp\/?$/i.test(s)) return false;
  if (/af_id=(?:&|$)/i.test(s)) return false;
  return true;
}

function isFeaturePost(post) {
  if (post.is_feature) return true;
  if (post.category === 'feature' || post.category === '特集') return true;
  return Boolean(post.id && (post.id.startsWith('feature_') || post.id.startsWith('feature-')));
}

function isVrPost(post) {
  if (post.is_vr) return true;
  const t = String(post.title || '').toUpperCase();
  if (t.includes('【VR】') || t.includes('[VR]') || t.includes('8KVR') || /\bVR\b/.test(t)) return true;
  if ((post.genres || []).some(g => String(g).toUpperCase().includes('VR'))) return true;
  return false;
}

function normalizePrice(post) {
  if (post.price_display && post.price_min && post.price_min > 0) {
    return {
      price: post.price || '',
      price_min: post.price_min,
      list_price_min: post.list_price_min || post.price_min,
      is_sale: Boolean(post.is_sale && post.list_price_min && post.list_price_min > post.price_min),
      price_display: post.price_display,
      list_price_display: post.list_price_display || '',
    };
  }
  const raw = String(post.price || '').trim();
  if (!raw || raw.includes('準ずる') || raw === '不明') {
    return { price: '', price_min: null, list_price_min: null, is_sale: false, price_display: '', list_price_display: '' };
  }
  const m = raw.replace(/,/g, '').match(/(\d+)/);
  if (!m) {
    return { price: '', price_min: null, list_price_min: null, is_sale: false, price_display: '', list_price_display: '' };
  }
  const num = parseInt(m[1], 10);
  if (!num || num <= 0) {
    return { price: '', price_min: null, list_price_min: null, is_sale: false, price_display: '', list_price_display: '' };
  }
  const hasTilde = raw.includes('~') || raw.includes('〜');
  return {
    price: raw,
    price_min: num,
    list_price_min: num,
    is_sale: false,
    price_display: `${num.toLocaleString('ja-JP')}円${hasTilde ? '〜' : ''}`,
    list_price_display: '',
  };
}

function interleaveVr(posts) {
  // 先頭付近がVRばかりにならないよう、先頭48件でVRは6件に1件程度に抑えて後ろへ分散
  const normal = [];
  const vr = [];
  for (const p of posts) {
    if (p.is_vr && !p.is_feature) {
      vr.push(p);
    } else {
      normal.push(p);
    }
  }
  const result = [];
  let ni = 0;
  let vi = 0;
  while (ni < normal.length || vi < vr.length) {
    for (let k = 0; k < 5 && ni < normal.length; k++) {
      result.push(normal[ni++]);
    }
    if (vi < vr.length) {
      result.push(vr[vi++]);
    }
    if (ni >= normal.length) {
      while (vi < vr.length) result.push(vr[vi++]);
    }
  }
  return result;
}

function main() {
  console.log('--- Prebuild: Bundling individual post JSONs for Next.js ---');

  fs.mkdirSync(PUBLIC_DATA_DIR, { recursive: true });

  let posts = [];
  let skippedInvalidUrl = 0;

  if (fs.existsSync(POSTS_DIR)) {
    const files = fs.readdirSync(POSTS_DIR).filter(file => file.endsWith('.json'));

    posts = files.map(file => {
      try {
        const content = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
        const data = JSON.parse(content);
        if (data && !data.id) {
          data.id = file.replace(/\.json$/, '');
        }
        return data;
      } catch (err) {
        console.error(`Failed to parse: ${file}`, err);
        return null;
      }
    }).filter(p => p && typeof p.id === 'string' && p.id.trim() !== '');

    // 未来の発売日・公開日（予約作品）を除外（posted_atがあれば投稿日を優先）
    const now = new Date();
    posts = posts.filter(post => {
      const checkDate = post.date || post.release_date;
      if (!checkDate) return true;
      const postDate = new Date(checkDate);
      if (isNaN(postDate.getTime())) return true;
      return postDate.getTime() <= now.getTime();
    });

    // 空リンクガード：特集記事以外の単品記事で有効なaffiliate_urlが無いものは公開対象から除外
    posts = posts.filter(post => {
      const feat = isFeaturePost(post);
      const aff = (post.affiliate_url || post.affiliateUrl || '').trim();
      if (!feat && !isValidAffiliateUrl(aff)) {
        skippedInvalidUrl++;
        return false;
      }
      return true;
    });

    // 投稿日（posted_at）優先、無ければ date 降順にソート
    posts.sort((a, b) => {
      const dateA = new Date(a.posted_at || a.date || 0).getTime() || 0;
      const dateB = new Date(b.posted_at || b.date || 0).getTime() || 0;
      if (dateB !== dateA) return dateB - dateA;
      const relA = new Date(a.release_date || a.date || 0).getTime() || 0;
      const relB = new Date(b.release_date || b.date || 0).getTime() || 0;
      return relB - relA;
    });

    const summaryPosts = posts.map(post => {
      let shortReview = '';
      if (post.review) {
        shortReview = post.review.replace(/<[^>]*>?/gm, '').trim().slice(0, 120);
        if (post.review.length > 120) shortReview += '...';
      }

      let featuredImages = undefined;
      const isTenSelection = (post.title && post.title.includes('10選')) ||
        (post.genres && post.genres.some(g => typeof g === 'string' && g.includes('10選')));

      if (isTenSelection) {
        const rawContent = post.review || post.content || '';
        const matches = rawContent.match(/https?:\/\/[^\s"'<>]+\.(?:jpg|jpeg|png)/g) || [];
        const seen = new Set();
        const uniq = [];
        for (const m of matches) {
          if (!seen.has(m)) {
            seen.add(m);
            uniq.push(m);
          }
        }
        if (uniq.length >= 4) {
          featuredImages = uniq.slice(0, 4);
        } else if (uniq.length > 0) {
          featuredImages = uniq;
        }
      }

      const feat = isFeaturePost(post);
      const rawAff = (post.affiliate_url || post.affiliateUrl || '').trim();
      const safeAff = isValidAffiliateUrl(rawAff) ? rawAff : '';
      const priceInfo = normalizePrice(post);

      return {
        id: post.id,
        hinban: post.hinban || '',
        title: post.title || '',
        review: shortReview,
        image: post.image || post.imageUrl || '',
        featured_images: featuredImages,
        affiliate_url: feat ? '' : safeAff,
        is_feature: feat,
        is_vr: isVrPost(post),
        genres: post.genres || [],
        actresses: Array.isArray(post.actresses) && post.actresses.length > 0
          ? post.actresses.flatMap(a => String(a).split(/[,、]/).map(s => s.trim()).filter(Boolean))
          : (typeof post.actress === 'string' && post.actress.trim()
            ? post.actress.split(/[,、]/).map(s => s.trim()).filter(Boolean)
            : []),
        directors: post.directors || (post.director ? [post.director] : []),
        maker: post.maker || '',
        volume: post.volume || '',
        price: priceInfo.price,
        price_min: priceInfo.price_min,
        list_price_min: priceInfo.list_price_min,
        is_sale: priceInfo.is_sale,
        price_display: priceInfo.price_display,
        list_price_display: priceInfo.list_price_display,
        date: post.date || '',
        posted_at: post.posted_at || (post.date ? String(post.date).split(' ')[0] : ''),
        release_date: post.release_date || (post.date ? String(post.date).split(' ')[0] : ''),
        labels: post.labels || (post.label ? [post.label] : []),
        sample_movie_url: post.sample_movie_url || '',
        sample_images: post.sample_images || post.sampleImages || []
      };
    });

    const balancedPosts = interleaveVr(summaryPosts);

    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(balancedPosts), 'utf8');
    console.log(`Bundled ${balancedPosts.length} posts into ${OUTPUT_FILE} (skippedInvalidUrl=${skippedInvalidUrl})`);
  }
}

main();
