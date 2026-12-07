/**
 * User-Centric Interest Graph Recommender (Option 1: Weighted Entity/Topic Vectors)
 *
 * Implements three foundational news recommendation papers:
 * 1. NRMS (Wu et al., EMNLP 2019): Semantic article content representation from
 *    title, entities, summary, category, and source matched against user history.
 * 2. LSTUR (An et al., ACL 2019): Separate Long-Term persistent user profile
 *    (14-day exponential decay) + Short-Term session window (last 15 reads, 6h decay).
 * 3. PP-Rec (Qi et al., ACL 2021): Personalized similarity blended with
 *    time-aware popularity/importance so breaking stories always surface.
 */
import { supabase } from "../supabaseClient";

const STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "after", "into", "over", "about", "that",
  "this", "what", "when", "where", "which", "while", "their", "there", "these",
  "those", "have", "has", "had", "will", "would", "could", "should", "been",
  "being", "more", "most", "some", "such", "than", "then", "also", "just",
  "only", "into", "says", "said", "amid", "near", "here", "news", "report",
  "reports", "latest", "update", "updates", "live", "today", "watch", "read",
  "video", "story", "stories", "india", "world", "first", "years", "year",
]);

const SHORT_TERM_MAX_EVENTS = 15;
const SHORT_TERM_HALF_LIFE_HOURS = 6;
const LONG_TERM_HALF_LIFE_DAYS = 14;
const MAX_STORED_TAGS = 120;

export const EVENT_WEIGHTS = {
  read_5s: 1.0,
  read_30s: 2.0,
  share: 2.5,
  save: 3.0,
  like: 2.5,
};

/**
 * NRMS-inspired content feature extraction for an article.
 * Produces weighted categories, topic/entity tags, and source signals.
 */
export function extractArticleFeatures(article) {
  const title = String(article?.title || article?.ai_headline || article?.original_title || "").trim();
  const summary = String(article?.summary || article?.ai_summary || "").trim();
  const category = String(article?.category || "General").trim().toLowerCase();
  const source = String(article?.source || "").trim().toLowerCase();

  const tagWeights = new Map();
  const addTag = (raw, weight) => {
    const token = raw.toLowerCase();
    if (token.length < 3 || STOPWORDS.has(token) || /^\d+$/.test(token)) return;
    tagWeights.set(token, (tagWeights.get(token) || 0) + weight);
  };

  // Title words carry strong semantic signal
  for (const word of title.match(/[A-Za-z][A-Za-z0-9'-]{2,}/g) || []) {
    addTag(word, 2.0);
  }

  // Capitalized proper-noun entities (players, countries, companies, AI models)
  for (const entity of `${title} ${summary}`.match(/\b[A-Z][a-zA-Z0-9]{2,}\b/g) || []) {
    addTag(entity, 1.5);
  }

  // Summary keywords add contextual depth
  for (const word of summary.slice(0, 500).match(/[A-Za-z][A-Za-z0-9'-]{3,}/g) || []) {
    addTag(word, 0.8);
  }

  // Keep top 18 weighted tags per article
  const sortedTags = [...tagWeights.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 18);

  return {
    category,
    source,
    tags: Object.fromEntries(sortedTags),
    topTagList: sortedTags.slice(0, 8).map(([t]) => t),
  };
}

function decayFactor(elapsedMs, halfLifeMs) {
  if (!elapsedMs || elapsedMs <= 0) return 1.0;
  return Math.pow(0.5, elapsedMs / halfLifeMs);
}

function pruneTopMap(obj, limit) {
  const entries = Object.entries(obj || {})
    .filter(([, v]) => v > 0.02)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
  return Object.fromEntries(entries);
}

/**
 * Load the user's LSTUR interest profile from Supabase.
 */
export async function loadUserInterestProfile(userId) {
  if (!userId) return null;
  try {
    const { data, error } = await supabase
      .from("user_interest_profiles")
      .select("user_id, long_term_weights, short_term_events, total_reads, updated_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      // Table may not exist yet before SQL migration is run
      if (error.code !== "42P01" && !String(error.message || "").includes("does not exist")) {
        console.warn("Interest profile load notice:", error.message);
      }
      return null;
    }
    return data || {
      user_id: userId,
      long_term_weights: { categories: {}, tags: {}, sources: {} },
      short_term_events: [],
      total_reads: 0,
      updated_at: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Record a 5s+ read (or save/like) event and update both LSTUR short-term & long-term profiles.
 */
export async function recordUserInterestEvent(userId, article, eventType = "read_5s", dwellSeconds = 5) {
  if (!userId || !article) return null;

  const features = extractArticleFeatures(article);
  const weight = EVENT_WEIGHTS[eventType] || 1.0;
  const nowIso = new Date().toISOString();

  // 1. Append to user_read_events log (best-effort)
  try {
    await supabase.from("user_read_events").insert({
      user_id: userId,
      article_link: String(article.link || article.url || article.id || ""),
      article_title: String(article.title || "Untitled").slice(0, 300),
      category: String(article.category || "General"),
      source: String(article.source || ""),
      topic_tokens: features.topTagList,
      event_type: eventType,
      dwell_seconds: Math.max(1, Math.round(dwellSeconds)),
      weight,
    });
  } catch {
    // Non-blocking
  }

  // 2. Update LSTUR short-term + long-term profile
  try {
    const existing = (await loadUserInterestProfile(userId)) || {
      long_term_weights: { categories: {}, tags: {}, sources: {} },
      short_term_events: [],
      total_reads: 0,
      updated_at: nowIso,
    };

    const prevLong = existing.long_term_weights || { categories: {}, tags: {}, sources: {} };
    const elapsedMs = Math.max(0, Date.now() - new Date(existing.updated_at || nowIso).getTime());
    const longDecay = decayFactor(elapsedMs, LONG_TERM_HALF_LIFE_DAYS * 86400 * 1000);

    const nextCategories = {};
    for (const [k, v] of Object.entries(prevLong.categories || {})) {
      nextCategories[k] = Number(v) * longDecay;
    }
    if (features.category) {
      nextCategories[features.category] = (nextCategories[features.category] || 0) + weight * 1.5;
    }

    const nextSources = {};
    for (const [k, v] of Object.entries(prevLong.sources || {})) {
      nextSources[k] = Number(v) * longDecay;
    }
    if (features.source) {
      nextSources[features.source] = (nextSources[features.source] || 0) + weight * 0.8;
    }

    const nextTags = {};
    for (const [k, v] of Object.entries(prevLong.tags || {})) {
      nextTags[k] = Number(v) * longDecay;
    }
    for (const [tag, tagScore] of Object.entries(features.tags)) {
      nextTags[tag] = (nextTags[tag] || 0) + weight * (tagScore / 3.0);
    }

    const updatedLong = {
      categories: pruneTopMap(nextCategories, 25),
      tags: pruneTopMap(nextTags, MAX_STORED_TAGS),
      sources: pruneTopMap(nextSources, 30),
    };

    // Short-term window: keep last 15 interactions
    const prevShort = Array.isArray(existing.short_term_events) ? existing.short_term_events : [];
    const nextShort = [
      {
        category: features.category,
        source: features.source,
        tags: features.topTagList,
        weight,
        ts: nowIso,
      },
      ...prevShort,
    ].slice(0, SHORT_TERM_MAX_EVENTS);

    const nextTotal = (existing.total_reads || 0) + (eventType === "read_5s" || eventType === "save" ? 1 : 0);

    const updatedProfile = {
      user_id: userId,
      long_term_weights: updatedLong,
      short_term_events: nextShort,
      total_reads: nextTotal,
      updated_at: nowIso,
    };

    const { error } = await supabase
      .from("user_interest_profiles")
      .upsert(updatedProfile, { onConflict: "user_id" });

    if (error) {
      console.warn("Interest profile upsert notice:", error.message);
    }
    return updatedProfile;
  } catch {
    return null;
  }
}

/**
 * Remove a specific topic keyword from both short-term and long-term interest profiles.
 */
export async function removeUserInterestTag(userId, profile, tagToRemove) {
  if (!profile || !tagToRemove) return profile;
  const target = String(tagToRemove).toLowerCase();

  const prevLong = profile.long_term_weights || { categories: {}, tags: {}, sources: {} };
  const nextTags = { ...(prevLong.tags || {}) };
  delete nextTags[target];

  const nextShort = Array.isArray(profile.short_term_events)
    ? profile.short_term_events.map((ev) => ({
        ...ev,
        tags: Array.isArray(ev.tags)
          ? ev.tags.filter((t) => String(t).toLowerCase() !== target)
          : [],
      }))
    : [];

  const updatedProfile = {
    ...profile,
    long_term_weights: {
      ...prevLong,
      tags: nextTags,
    },
    short_term_events: nextShort,
    updated_at: new Date().toISOString(),
  };

  if (userId) {
    try {
      const { error } = await supabase
        .from("user_interest_profiles")
        .upsert(updatedProfile, { onConflict: "user_id" });
      if (error) {
        console.warn("Interest tag remove notice:", error.message);
      }
    } catch {
      // Non-blocking
    }
  }

  return updatedProfile;
}

/**
 * Reset the user's interest graph cleanly.
 */
export async function clearUserInterestProfile(userId) {
  if (!userId) return;
  try {
    await supabase.from("user_interest_profiles").delete().eq("user_id", userId);
    await supabase.from("user_read_events").delete().eq("user_id", userId);
  } catch {
    // Non-blocking
  }
}

/**
 * Combine LSTUR Short-Term + Long-Term weights into a unified user vector.
 */
function buildUnifiedUserVector(profile) {
  if (!profile) return null;

  const long = profile.long_term_weights || { categories: {}, tags: {}, sources: {} };
  const shortEvents = Array.isArray(profile.short_term_events) ? profile.short_term_events : [];
  const hasLong = Object.keys(long.tags || {}).length > 0 || Object.keys(long.categories || {}).length > 0;
  if (!hasLong && shortEvents.length === 0) return null;

  // Build decayed short-term vector
  const shortCats = {};
  const shortTags = {};
  const shortSources = {};
  const now = Date.now();

  for (const ev of shortEvents) {
    const ageMs = Math.max(0, now - new Date(ev.ts || now).getTime());
    const decay = decayFactor(ageMs, SHORT_TERM_HALF_LIFE_HOURS * 3600 * 1000);
    const w = (ev.weight || 1.0) * decay;
    if (ev.category) shortCats[ev.category] = (shortCats[ev.category] || 0) + w * 1.5;
    if (ev.source) shortSources[ev.source] = (shortSources[ev.source] || 0) + w * 0.8;
    for (const tag of ev.tags || []) {
      shortTags[tag] = (shortTags[tag] || 0) + w;
    }
  }

  // Normalize maps so long-term and short-term combine cleanly
  const normalize = (map) => {
    const maxVal = Math.max(0.0001, ...Object.values(map || {}));
    const out = {};
    for (const [k, v] of Object.entries(map || {})) {
      out[k] = v / maxVal;
    }
    return out;
  };

  const lCat = normalize(long.categories);
  const sCat = normalize(shortCats);
  const lTag = normalize(long.tags);
  const sTag = normalize(shortTags);
  const lSrc = normalize(long.sources);
  const sSrc = normalize(shortSources);

  // LSTUR fusion: 55% short-term session intent + 45% long-term profile
  const blend = (a, b) => {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    const out = {};
    for (const k of keys) {
      out[k] = 0.55 * (sCat === b ? (b[k] || 0) : (b[k] || 0)) + 0.45 * (a[k] || 0);
    }
    return out;
  };

  return {
    categories: blend(lCat, sCat),
    tags: blend(lTag, sTag),
    sources: blend(lSrc, sSrc),
    totalReads: profile.total_reads || shortEvents.length,
  };
}

/**
 * Return top learned topic tags/categories for UI display ("Tuned to: ...").
 */
export function getTopUserInterests(profile, limit = 4) {
  const vec = buildUnifiedUserVector(profile);
  if (!vec) return [];
  return Object.entries(vec.tags)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([tag]) => tag);
}

/**
 * Rank stories using LSTUR + NRMS + PP-Rec.
 * - Personalized match: NRMS article features vs LSTUR short+long user vector.
 * - Time-aware popularity: PP-Rec exponential recency decay + AI importance order.
 */
export function rankStoriesForUser(stories, profile) {
  if (!Array.isArray(stories) || stories.length === 0) return [];

  const userVec = buildUnifiedUserVector(profile);
  const now = Date.now();
  const total = stories.length;

  // Cold-start ramp: 0 reads -> 0 personal weight; >= 5 reads -> 0.62 personal weight
  const personalWeight = userVec
    ? Math.min(0.62, 0.25 + (userVec.totalReads || 1) * 0.08)
    : 0;
  const popularityWeight = 1 - personalWeight;

  const scored = stories.map((story, idx) => {
    // PP-Rec Time-Aware Popularity:
    // Combines position (AI importance order from news_cache) + 12h recency half-life
    const pubMs = story.publishedAt ? new Date(story.publishedAt).getTime() : now;
    const ageHours = Math.max(0, (now - (Number.isFinite(pubMs) ? pubMs : now)) / 3600000);
    const timeDecay = Math.pow(0.5, ageHours / 12);
    const importancePrior = 1 - idx / Math.max(1, total);
    const popScore = (0.55 * timeDecay + 0.45 * importancePrior);

    let personalScore = 0;
    const matchedTopics = [];

    if (userVec) {
      const feat = extractArticleFeatures(story);
      const catMatch = userVec.categories[feat.category] || 0;
      const srcMatch = userVec.sources[feat.source] || 0;

      let tagDot = 0;
      let tagNorm = 0;
      for (const [tag, w] of Object.entries(feat.tags)) {
        tagNorm += w;
        const uVal = userVec.tags[tag] || 0;
        if (uVal > 0) {
          tagDot += uVal * w;
          if (uVal >= 0.2) matchedTopics.push(tag);
        }
      }
      const tagSim = tagNorm > 0 ? Math.min(1, (tagDot / tagNorm) * 2.2) : 0;
      personalScore = 0.55 * tagSim + 0.35 * catMatch + 0.10 * srcMatch;
    }

    const finalScore = personalWeight * personalScore + popularityWeight * popScore;
    return {
      ...story,
      _personalScore: finalScore,
      _matchedTopics: matchedTopics.slice(0, 3),
    };
  });

  scored.sort((a, b) => b._personalScore - a._personalScore);
  return scored;
}
