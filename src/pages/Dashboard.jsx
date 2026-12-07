import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { clearResume, useResumeElementScroll, useResumeScroll, useResumeState } from "../utils/resumeState";
import {
  Activity,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  Film,
  Flame,
  FolderCog,
  Globe2,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  MapPin,
  Newspaper,
  Play,
  Plus,
  Search,
  Share2,
  Sparkles,
  TrendingUp,
  Trophy,
  Tv,
  Radio,
  X,
  Zap,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import { neonSql } from "../neonClient";
import { getTrends } from "../api/trendsApi";
import CategoriesPanel from "./CategoriesPanel";
import Footer from "../components/Footer";
import LoadingScreen from "../components/LoadingScreen";
import NewsChatbot from "../components/NewsChatbot";
import NewsBulletinPlayer from "../components/NewsBulletinPlayer";
import BroadcastCenter from "../components/BroadcastCenter";
import { fetchBroadcastManifest } from "../lib/broadcastManifest";
import {
  clearUserInterestProfile,
  getTopUserInterests,
  loadUserInterestProfile,
  rankStoriesForUser,
  recordUserInterestEvent,
  removeUserInterestTag,
} from "../lib/interestRecommender";
import "../styles/Dashboard.css";
import "../styles/DashboardNav.css";
import "../styles/BroadcastCenter.css";
import "../styles/Pagination.css";

// Number of story cards shown per page below the carousel.
const PAGE_SIZE = 10;

// Builds a compact page list like [1, "…", 4, 5, 6, "…", 12].
function getPageList(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current, current - 1, current + 1]);
  if (current <= 3) { pages.add(2); pages.add(3); pages.add(4); }
  if (current >= total - 2) { pages.add(total - 1); pages.add(total - 2); pages.add(total - 3); }
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const list = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) list.push("…");
    list.push(p);
  });
  return list;
}

const TOPIC_ICONS = {
  "all topics": Layers,
  geopolitics: Globe2,
  "geopolitics & security": Globe2,
  local: MapPin,
  movies: Film,
  entertainment: Film,
  "entertainment & movies": Film,
  sports: Trophy,
  tech: Cpu,
  technology: Cpu,
  "technology & ai": Cpu,
  "finance & markets": TrendingUp,
  finance: TrendingUp,
  business: TrendingUp,
  economy: TrendingUp,
  "india affairs": MapPin,
  india: MapPin,
  global: Globe2,
  crime: LockKeyhole,
  politics: Globe2,
  science: Sparkles,
  "science & environment": Sparkles,
};

// Per-user table. "Your Stories" reads from this table AND from the shared news_cache table.
// Change here if your private table is named differently.
const PRIVATE_NEWS_TABLE = "private_news_cache";

function formatTime(value) {
  if (!value) return "Recently";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 0 && diffMs > -60000) return "Just now";
  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "1 day ago";
  if (days < 60) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"} ago`;
  const years = Math.floor(days / 365);
  return `${years} year${years === 1 ? "" : "s"} ago`;
}

function mapArticle(row, index, idPrefix = "") {
  let author = "News source";
  try {
    if (row.source) author = new URL(row.source).hostname.replace(/^www\./i, "");
  } catch {
    // Keep the fallback author when a source value is not a URL.
  }
  const publishedAt = row.published_at || row.created_at || "";
  return {
    id: row.id != null ? (idPrefix ? `${idPrefix}${row.id}` : row.id) : `${idPrefix}${row.link || row.ai_headline || "article"}-${index}`,
    publishedAt,
    published_at: publishedAt,
    title: row.ai_headline || row.original_title || "Untitled story",
    category: row.category || "General",
    source: row.source || "News source",
    author,
    time: formatTime(publishedAt),
    image: row.image_url || "",
    summary: row.ai_summary || "",
    link: row.link || "",
  };
}

const NEWS_COLUMNS =
  "id,category,ai_headline,ai_summary,original_title,link,source,image_url,published_at,created_at";

function toTime(value) {
  const n = Date.parse(value);
  return Number.isNaN(n) ? 0 : n;
}

const PILLAR_DEFAULT_IMAGES = {
  "Technology & AI": "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80",
  "Technology": "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80",
  "Geopolitics & Security": "https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=1200&q=80",
  "Geopolitics": "https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=1200&q=80",
  "India Affairs": "https://images.unsplash.com/photo-1532375810709-75b1da00537c?auto=format&fit=crop&w=1200&q=80",
  "Finance & Markets": "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=80",
  "Business": "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=80",
  "Economy": "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=80",
  "Sports": "https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80",
  "Entertainment & Movies": "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80",
  "Entertainment": "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80",
  "Movies": "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80",
  "Science & Environment": "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
  "Crime": "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80",
  "Politics": "https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1200&q=80",
  "General News": "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80",
  "Global Trends": "https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=1200&q=80",
};

function isGenericPlaceholder(url) {
  if (!url) return true;
  const lower = url.toLowerCase();
  return (
    lower.includes("googleusercontent.com") ||
    lower.includes("news.google.com") ||
    lower.includes("favicon") ||
    lower.includes("default_logo")
  );
}

// "Trending Stories": Fetched securely via backend API with direct Neon fallback.
async function loadTrends() {
  let rows = [];

  try {
    const apiRes = await getTrends(60);
    if (apiRes && Array.isArray(apiRes.trends)) {
      rows = apiRes.trends;
    }
  } catch (apiErr) {
    console.debug("Backend trends API unavailable, falling back to direct connection:", apiErr);
    if (neonSql) {
      try {
        rows = await neonSql`
          SELECT 
            t.id,
            t.topic_name,
            t.scope,
            t.pillar,
            t.why_trending,
            t.keywords,
            t.article_count,
            t.trend_type,
            t.velocity_score,
            t.summary,
            t.image_url as topic_image,
            t.reference_articles,
            t.created_at
          FROM topic_snapshots t
          WHERE jsonb_array_length(CASE WHEN jsonb_typeof(t.reference_articles::jsonb) = 'array' THEN t.reference_articles::jsonb ELSE '[]'::jsonb END) > 0
          ORDER BY t.created_at DESC, t.velocity_score DESC
          LIMIT 60;
        `;
      } catch (dbErr) {
        console.error("Direct Neon SQL query error:", dbErr);
      }
    }
  }

  try {
    const mapped = (rows || [])
      .map((trend) => {
        // High-precision references: directly from the AI-validated topic snapshot
        const rawRefs = Array.isArray(trend.reference_articles) ? trend.reference_articles : [];
        const seenUrls = new Set();
        const uniqueRefs = [];
        for (const r of rawRefs) {
          if (r && r.url && !seenUrls.has(r.url)) {
            seenUrls.add(r.url);
            uniqueRefs.push(r);
          }
        }

        const primaryRef = uniqueRefs[0] || null;
        const publisher = primaryRef?.source || (trend.scope === "INDIA" ? "India Intelligence" : "Global Intelligence");
        let author = publisher;
        try {
          if (primaryRef?.url) author = new URL(primaryRef.url).hostname.replace(/^www\./i, "");
        } catch {
          // Fallback
        }

        // Proper macro domain category (never entity names like "Nasdaq")
        let category = trend.pillar;
        if (!category || category === "General News" || category === "General") {
          category = trend.scope === "INDIA" ? "India Affairs" : "Global Trends";
        }

        // Best high-res image URL (rejecting generic google news placeholders)
        const candidateImg = !isGenericPlaceholder(trend.topic_image) 
          ? trend.topic_image 
          : (!isGenericPlaceholder(primaryRef?.image_url) ? primaryRef.image_url : null);
        const imageUrl = candidateImg || PILLAR_DEFAULT_IMAGES[category] || PILLAR_DEFAULT_IMAGES["General News"];

        const pubDate = primaryRef?.published_at || trend.created_at || "";
        return {
          id: `neon-trend-${trend.id}`,
          title: trend.topic_name || primaryRef?.title || "Untitled trend",
          category,
          scope: trend.scope || "GLOBAL",
          whyTrending: trend.why_trending || "",
          source: publisher,
          author,
          publishedAt: pubDate,
          published_at: pubDate,
          time: formatTime(pubDate),
          image: imageUrl,
          summary: trend.summary || `${trend.article_count || 1} articles tracked · Velocity ${Number(trend.velocity_score || 1).toFixed(1)}x`,
          link: primaryRef?.url || "",
          references: uniqueRefs,
          articleCount: Math.max(uniqueRefs.length, trend.article_count || 1),
          publisherCount: uniqueRefs.length > 0 ? new Set(uniqueRefs.map((r) => r.source).filter(Boolean)).size : 1,
          newsScore: Number(trend.velocity_score) || 0,
          trendStatus: trend.trend_type || "TRENDING",
        };
      })
      .filter((trend) => trend.references && trend.references.length > 0);

    // Deduplicate trending stories to prevent duplicate cards with identical photos or overlapping headlines
    const deduplicated = [];
    for (const item of mapped) {
      const isDuplicate = deduplicated.some((existing) => {
        // 1. Same exact non-fallback photo
        if (
          item.image &&
          existing.image &&
          item.image === existing.image &&
          !Object.values(PILLAR_DEFAULT_IMAGES).includes(item.image)
        ) {
          return true;
        }
        // 2. Significant title keyword overlap (e.g. "India Air Quality Crisis" vs "India's Air Quality Remains Poor...")
        const t1Words = new Set(
          item.title
            .toLowerCase()
            .replace(/[^a-z0-9 ]/g, "")
            .split(/\s+/)
            .filter((w) => w.length > 3 && !["india", "with", "after", "amid", "remains", "poor"].includes(w))
        );
        const t2Words = new Set(
          existing.title
            .toLowerCase()
            .replace(/[^a-z0-9 ]/g, "")
            .split(/\s+/)
            .filter((w) => w.length > 3 && !["india", "with", "after", "amid", "remains", "poor"].includes(w))
        );
        if (t1Words.size > 0 && t2Words.size > 0) {
          let common = 0;
          for (const w of t1Words) {
            if (t2Words.has(w)) common++;
          }
          const overlap = common / Math.min(t1Words.size, t2Words.size);
          if (overlap >= 0.5) return true;
        }
        return false;
      });
      if (!isDuplicate) {
        deduplicated.push(item);
      }
    }
    return deduplicated;
  } catch (error) {
    console.error("Failed to load trending stories from Neon DB:", error);
    return [];
  }
}

// "Stories for You": the latest stories from the shared news_cache table. Everyone sees them.
async function loadPublicStories() {
  const { data: categories, error: categoriesError } = await supabase
    .from("categories")
    .select("id,name,visibility")
    .eq("visibility", "public")
    .order("name", { ascending: true });
  if (categoriesError) throw categoriesError;
  const publicRows = categories || [];

  // Optional: label stories with the public category their source belongs to.
  const sourceCategoryMap = new Map();
  if (publicRows.length) {
    const { data: associations, error: associationError } = await supabase
      .from("category_sources")
      .select("rss!category_sources_rss_id_fkey(id,rss_url,category),categories!category_sources_category_id_fkey(id,name,visibility)")
      .in("category_id", publicRows.map((category) => category.id));
    if (associationError) {
      console.warn("Could not load public category sources:", associationError);
    } else {
      for (const row of associations || []) {
        const category = Array.isArray(row.categories) ? row.categories[0] : row.categories;
        const rss = Array.isArray(row.rss) ? row.rss[0] : row.rss;
        if (category?.visibility !== "public" || !rss?.rss_url) continue;
        sourceCategoryMap.set(rss.rss_url, category.name || rss.category || "General");
      }
    }
  }

  const { data: rows, error: newsError } = await supabase
    .from("news_cache")
    .select(NEWS_COLUMNS)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(100);
  if (newsError) throw newsError;

  const stories = (rows || []).map((row, index) => ({
    ...mapArticle(row, index),
    category: sourceCategoryMap.get(row.source) || row.category || "General",
  }));
  return { categories: publicRows, stories };
}

// "Your Stories": news from the user's RSS sources, read from BOTH the private news cache
// and the shared news_cache tables. The sources are:
//   1. the RSS links in the user's own categories (category_sources / rss.category_id), and
//   2. any extra sources the user picked (user_sources).
async function loadYourStories(userId) {
  const [rssResult, sourceResult, categoryResult] = await Promise.all([
    supabase.from("rss").select("id,name,category,category_id,rss_url"),
    supabase.from("user_sources").select("rss_id").eq("user_id", userId),
    supabase.from("categories").select("id").eq("owner_id", userId),
  ]);
  if (rssResult.error) throw rssResult.error;
  if (sourceResult.error) throw sourceResult.error;
  if (categoryResult.error) throw categoryResult.error;

  const rssIds = new Set((sourceResult.data || []).map((row) => row.rss_id));

  // RSS link ids that belong to the user's own categories.
  const categoryIds = (categoryResult.data || []).map((category) => category.id);
  if (categoryIds.length) {
    const { data: links, error: linksError } = await supabase
      .from("category_sources")
      .select("rss_id")
      .in("category_id", categoryIds);
    if (linksError) throw linksError;
    (links || []).forEach((link) => rssIds.add(link.rss_id));
    // Older feeds may only have rss.category_id and no category_sources row.
    const ownCategorySet = new Set(categoryIds);
    (rssResult.data || []).forEach((row) => {
      if (row.category_id && ownCategorySet.has(row.category_id)) rssIds.add(row.id);
    });
  }

  const feeds = (rssResult.data || []).filter((row) => rssIds.has(row.id));
  const urls = [...new Set(feeds.map((feed) => feed.rss_url).filter(Boolean))];
  if (!urls.length) return { feeds, stories: [] };

  const [privateResult, sharedResult] = await Promise.all([
    supabase
      .from(PRIVATE_NEWS_TABLE)
      .select(NEWS_COLUMNS)
      .in("source", urls)
      // .eq("user_id", userId) // uncomment if the private table has a user_id column
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(60),
    supabase
      .from("news_cache")
      .select(NEWS_COLUMNS)
      .in("source", urls)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(60),
  ]);
  if (privateResult.error && sharedResult.error) throw sharedResult.error;
  if (privateResult.error) console.warn(`Could not read ${PRIVATE_NEWS_TABLE}:`, privateResult.error);
  if (sharedResult.error) console.warn("Could not read news_cache:", sharedResult.error);

  const shared = (sharedResult.data || []).map((row, index) => mapArticle(row, index));
  const seenLinks = new Set(shared.map((story) => story.link).filter(Boolean));
  // Private rows get a prefixed id so they never clash with news_cache ids; a story that
  // exists in both tables is shown once.
  const own = (privateResult.data || [])
    .map((row, index) => mapArticle(row, index, "private-"))
    .filter((story) => !story.link || !seenLinks.has(story.link));

  const stories = [...shared, ...own]
    .sort((a, b) => toTime(b.publishedAt) - toTime(a.publishedAt))
    .slice(0, 80);
  return { feeds, stories };
}

function StoryCard({ story, onOpen, saved, onToggleSave, onShare, isShared }) {
  const fallbackImage = PILLAR_DEFAULT_IMAGES[story.category] || PILLAR_DEFAULT_IMAGES["General News"];
  const cardImage = story.image || fallbackImage;

  return (
    <article className="story-card">
      <div className="story-image-wrapper">
        <button
          className="story-image-button"
          type="button"
          onClick={() => onOpen(story)}
          aria-label={`Read ${story.title}`}
        >
          <img
            className="story-image"
            src={cardImage}
            alt=""
            loading="lazy"
            onError={(event) => {
              if (event.currentTarget.src !== fallbackImage) {
                event.currentTarget.src = fallbackImage;
              }
            }}
          />
        </button>
        <div className="story-card-actions">
          {onShare && (
            <button
              type="button"
              className={`icon-button share-button${isShared ? " is-shared" : ""}`}
              onClick={() => onShare(story)}
              aria-label="Share story"
              title={isShared ? "Link copied!" : "Share article"}
            >
              {isShared ? <Check size={15} /> : <Share2 size={15} />}
            </button>
          )}
          <button
            type="button"
            className={`icon-button save-button${saved ? " is-saved" : ""}`}
            onClick={() => onToggleSave(story)}
            aria-label={saved ? "Remove bookmark" : "Bookmark story"}
          >
            <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
          </button>
        </div>
      </div>
      <div className="story-card-content">
        <button type="button" className="story-title-button" onClick={() => onOpen(story)}>
          {story.title}
        </button>
        <div className="story-byline">
          <span>{story.author}</span>
          <span className="meta-dot">·</span>
          <span title={story.publishedAt ? new Date(story.publishedAt).toLocaleString() : ""}>{story.time}</span>
        </div>
      </div>
    </article>
  );
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useResumeState("tab", "Trending Stories");
  const [categoryView, setCategoryView] = useResumeState("view", "feed");
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTopic, setActiveTopic] = useResumeState("topic", "All Topics");
  const [search, setSearch] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);
  const [savedStories, setSavedStories] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");
  const [journals, setJournals] = useState([]);
  const [journalsLoading, setJournalsLoading] = useState(false);
  const [journalsError, setJournalsError] = useState("");
  const [investigativeArticles, setInvestigativeArticles] = useState([]);
  const [articlesLoading, setArticlesLoading] = useState(false);
  const [articlesError, setArticlesError] = useState("");
  const [selectedStory, setSelectedStory] = useResumeState("story", null);
  const readerRef = useRef(null);
  useResumeElementScroll(readerRef, selectedStory ? `reader:${selectedStory.id}` : null);
  const [feeds, setFeeds] = useState([]);
  const [storiesData, setStoriesData] = useState([]);
  const [publicCategories, setPublicCategories] = useState([]);
  const [publicStoriesData, setPublicStoriesData] = useState([]);
  const [trendsData, setTrendsData] = useState([]);
  const [liveBroadcasts, setLiveBroadcasts] = useState([]);
  const [loadingBroadcasts, setLoadingBroadcasts] = useState(true);
  const [selectedBroadcastId, setSelectedBroadcastId] = useState(null);

  useEffect(() => {
    const viewParam = searchParams.get("view");
    const videoParam = searchParams.get("video");
    if (viewParam === "broadcast" || videoParam) {
      if (videoParam) setSelectedBroadcastId(videoParam);
      setCategoryView("broadcast");
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setCategoryView, setSearchParams]);
  const [interestProfile, setInterestProfile] = useState(null);
  const [interestLimit, setInterestLimit] = useState(() => {
    const saved = parseInt(localStorage.getItem("elinity_interest_limit") || "5", 10);
    return [5, 10, 15, 20].includes(saved) ? saved : 5;
  });
  const [currentUserId, setCurrentUserId] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [sharedStoryId, setSharedStoryId] = useState(null);
  const recordedReadIdsRef = useRef(new Set());
  const [loadingStories, setLoadingStories] = useState(true);
  const [feedMessage, setFeedMessage] = useState("Loading your personalized news...");
  const [userEmail, setUserEmail] = useState("");
  const [showAddMedia, setShowAddMedia] = useResumeState("addMedia:open", false);
  const [mediaName, setMediaName] = useResumeState("addMedia:name", "");
  const [mediaUrl, setMediaUrl] = useResumeState("addMedia:url", "");
  const [mediaCategory, setMediaCategory] = useResumeState("addMedia:category", "");
  const [mediaBusy, setMediaBusy] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [mediaSuccess, setMediaSuccess] = useState("");
  const [copiedJournalId, setCopiedJournalId] = useState(null);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  // Horizontal scroll handling for category chips
  const chipsScrollRef = useRef(null);
  const [canScrollChipsLeft, setCanScrollChipsLeft] = useState(false);
  const [canScrollChipsRight, setCanScrollChipsRight] = useState(false);

  const checkChipsScroll = useCallback(() => {
    const el = chipsScrollRef.current;
    if (el) {
      const { scrollLeft, scrollWidth, clientWidth } = el;
      setCanScrollChipsLeft(scrollLeft > 6);
      setCanScrollChipsRight(scrollLeft < scrollWidth - clientWidth - 6);
    }
  }, []);

  useEffect(() => {
    checkChipsScroll();
    const handleResize = () => checkChipsScroll();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [trendsData, publicCategories, activeTab, categoryView, checkChipsScroll]);

  // Enable mouse wheel horizontal scrolling over chips
  useEffect(() => {
    const el = chipsScrollRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
        checkChipsScroll();
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [categoryView, checkChipsScroll]);

  const handleChipsScroll = (direction) => {
    if (chipsScrollRef.current) {
      const offset = direction === "left" ? -280 : 280;
      chipsScrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
      setTimeout(checkChipsScroll, 260);
    }
  };

  // Close the account menu on outside click or Escape.
  useEffect(() => {
    if (!accountOpen) return undefined;
    const onPointerDown = (event) => {
      if (accountRef.current && !accountRef.current.contains(event.target)) setAccountOpen(false);
    };
    const onKeyDown = (event) => { if (event.key === "Escape") setAccountOpen(false); };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [accountOpen]);

  // Lock page scroll behind any open dialog (important on phones).
  useEffect(() => {
    if (!(showAddMedia || showChangePassword || selectedStory)) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [showAddMedia, showChangePassword, selectedStory]);

  // ---------- Saved stories (stored in Supabase table `saved_stories`) ----------
  const loadSavedStories = useCallback(async () => {
    setSavedLoading(true);
    setSavedMessage("");
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      const user = authData?.user;
      if (!user) {
        setSavedStories([]);
        setCurrentUserId(null);
        setInterestProfile(null);
        return;
      }
      setCurrentUserId(user.id);
      loadUserInterestProfile(user.id).then((prof) => {
        if (prof) setInterestProfile(prof);
      });
      const { data, error } = await supabase
        .from("saved_stories")
        .select("story_id, story_data, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setSavedStories(
        (data || []).map((row) => {
          const sd = row.story_data || {};
          const pubDate = sd.publishedAt || sd.published_at || row.created_at;
          return {
            ...sd,
            id: row.story_id,
            publishedAt: pubDate,
            published_at: pubDate,
            time: formatTime(pubDate),
          };
        })
      );
    } catch (error) {
      console.error("Failed to load saved stories:", error);
      setSavedMessage("Could not load your saved stories.");
    } finally {
      setSavedLoading(false);
    }
  }, []);

  useEffect(() => {
    const onSavedUpdated = () => { loadSavedStories(); };
    window.addEventListener("elinity:saved-updated", onSavedUpdated);
    return () => window.removeEventListener("elinity:saved-updated", onSavedUpdated);
  }, [loadSavedStories]);

  const savedIds = useMemo(
    () => savedStories.map((story) => String(story.id)),
    [savedStories]
  );

  const toggleSave = useCallback(
    async (story) => {
      const storyId = String(story.id);
      const isSaved = savedStories.some((item) => String(item.id) === storyId);
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        const user = authData?.user;
        if (!user) {
          setSavedMessage("Please sign in to save stories.");
          return;
        }
        setSavedMessage("");
        // Optimistic UI update so the bookmark responds instantly.
        const pubDate = story.publishedAt || story.published_at || new Date().toISOString();
        const updatedStory = {
          ...story,
          id: storyId,
          publishedAt: pubDate,
          published_at: pubDate,
          time: formatTime(pubDate),
        };
        setSavedStories((current) =>
          isSaved
            ? current.filter((item) => String(item.id) !== storyId)
            : [updatedStory, ...current]
        );
        if (isSaved) {
          const { error } = await supabase
            .from("saved_stories")
            .delete()
            .eq("user_id", user.id)
            .eq("story_id", storyId);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from("saved_stories")
            .upsert(
              { user_id: user.id, story_id: storyId, story_data: updatedStory },
              { onConflict: "user_id,story_id" }
            );
          if (error) throw error;
          recordUserInterestEvent(user.id, updatedStory, "save", 0).then((prof) => {
            if (prof) setInterestProfile(prof);
          });
        }
      } catch (error) {
        console.error("Failed to update saved stories:", error);
        setSavedMessage("Could not update your saved stories.");
        // Resync with the database to undo the optimistic change.
        loadSavedStories();
      }
    },
    [savedStories, loadSavedStories]
  );

  useEffect(() => {
    loadSavedStories();
    // Reload when the user signs in or out.
    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      setTimeout(() => loadSavedStories(), 0);
    });
    return () => listener?.subscription?.unsubscribe();
  }, [loadSavedStories]);

  // ---------- Dashboard feed ----------
  // Trending Stories and Stories for You are shared by everyone; only Your Stories needs a signed-in user.
  const loadDashboardData = useCallback(async () => {
    setLoadingStories(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      const user = authData?.user || null;
      setUserEmail(user?.email || "Reader");

      const [trendsResult, publicResult, yourResult] = await Promise.allSettled([
        loadTrends(),
        loadPublicStories(),
        user ? loadYourStories(user.id) : Promise.resolve({ feeds: [], stories: [] }),
      ]);

      let failed = false;
      if (trendsResult.status === "fulfilled") {
        setTrendsData(trendsResult.value);
      } else {
        failed = true;
        console.error("Failed to load trending stories:", trendsResult.reason);
        setTrendsData([]);
      }
      if (publicResult.status === "fulfilled") {
        setPublicCategories(publicResult.value.categories);
        setPublicStoriesData(publicResult.value.stories);
      } else {
        failed = true;
        console.error("Failed to load stories for you:", publicResult.reason);
        setPublicCategories([]);
        setPublicStoriesData([]);
      }
      if (yourResult.status === "fulfilled") {
        setFeeds(yourResult.value.feeds);
        setStoriesData(yourResult.value.stories);
      } else {
        failed = true;
        console.error("Failed to load your stories:", yourResult.reason);
        setFeeds([]);
        setStoriesData([]);
      }

      if (failed) {
        setFeedMessage("Some news could not be loaded. Check Supabase access policies and table columns.");
      } else if (!user) {
        setFeedMessage("Sign in to see stories from your own sources.");
      } else {
        const own = yourResult.value;
        setFeedMessage(
          own.stories.length
            ? `Loaded ${own.stories.length} articles from ${own.feeds.length} selected sources.`
            : "No articles found for your sources yet. Choose sources in Public Categories or run the backend news pipeline."
        );
      }
    } catch (error) {
      console.error("Failed to load dashboard news from Supabase:", error);
      setStoriesData([]);
      setPublicCategories([]);
      setPublicStoriesData([]);
      setTrendsData([]);
      setFeedMessage("Could not load news. Check Supabase access policies and table columns.");
    } finally {
      setLoadingStories(false);
    }
  }, []);

  useEffect(() => { loadDashboardData(); }, [loadDashboardData]);

  // Load journals (all RSS sources) from the database when the Journals view opens.
  useEffect(() => {
    if (categoryView !== "journals") return undefined;
    let cancelled = false;
    (async () => {
      setJournalsLoading(true);
      setJournalsError("");
      const { data, error } = await supabase
        .from("rss")
        .select("id,name,category,rss_url")
        .order("name", { ascending: true });
      if (cancelled) return;
      if (error) {
        console.error("Failed to load journals:", error);
        setJournalsError("Could not load journals. Check your Supabase access policies.");
        setJournals([]);
      } else {
        setJournals(data || []);
      }
      setJournalsLoading(false);
    })();
    return () => { cancelled = true; };
  }, [categoryView]);

  // Load Investigative Dossier Articles from Neon topic_snapshots when opening Articles Home
  useEffect(() => {
    if (categoryView !== "articles") return undefined;
    let cancelled = false;
    (async () => {
      setArticlesLoading(true);
      setArticlesError("");
      try {
        let rows = [];
        if (neonSql) {
          rows = await neonSql`
            SELECT id, topic_name, pillar, velocity_score, summary, why_trending, image_url, created_at
            FROM topic_snapshots
            WHERE summary ILIKE '%Investigative Dossier%'
               OR summary ILIKE '%Chronological Timeline%'
            ORDER BY created_at DESC
            LIMIT 40
          `;
        }
        if (!rows || rows.length === 0) {
          const data = await getTrends(100);
          const list = Array.isArray(data?.trends) ? data.trends : Array.isArray(data) ? data : [];
          rows = list.filter((t) => {
            const s = String(t.summary || "");
            return s.includes("Investigative Dossier") || s.includes("Chronological Timeline");
          });
        }
        if (!cancelled) setInvestigativeArticles(rows || []);
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load investigative articles:", err);
          setArticlesError("Could not load investigative articles right now.");
          setInvestigativeArticles([]);
        }
      } finally {
        if (!cancelled) setArticlesLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [categoryView]);

  // 5-second read dwell tracker + 30-second deep-read upgrade for LSTUR/NRMS/PP-Rec
  useEffect(() => {
    if (!selectedStory || !currentUserId) return undefined;

    const storyKey = String(selectedStory.id || selectedStory.link || selectedStory.title);
    let timer5s = null;
    let timer30s = null;

    const startTimers = () => {
      if (document.visibilityState === "hidden") return;
      if (!recordedReadIdsRef.current.has(`${storyKey}:5s`)) {
        timer5s = setTimeout(() => {
          if (document.visibilityState === "hidden") return;
          recordedReadIdsRef.current.add(`${storyKey}:5s`);
          recordUserInterestEvent(currentUserId, selectedStory, "read_5s", 5).then((prof) => {
            if (prof) setInterestProfile(prof);
          });
        }, 5000);
      }
      if (!recordedReadIdsRef.current.has(`${storyKey}:30s`)) {
        timer30s = setTimeout(() => {
          if (document.visibilityState === "hidden") return;
          recordedReadIdsRef.current.add(`${storyKey}:30s`);
          recordUserInterestEvent(currentUserId, selectedStory, "read_30s", 30).then((prof) => {
            if (prof) setInterestProfile(prof);
          });
        }, 30000);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        clearTimeout(timer5s);
        clearTimeout(timer30s);
      }
    };

    startTimers();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearTimeout(timer5s);
      clearTimeout(timer30s);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [selectedStory, currentUserId]);

  const handleShareStory = useCallback(
    async (story) => {
      if (!story) return;
      const shareUrl = story.link || window.location.href;
      const shareTitle = story.title || "Elinity News";
      const shareText = `${shareTitle}${story.source ? ` — via ${story.source}` : ""}`;

      try {
        if (navigator.share) {
          await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        } else if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(shareUrl);
        }
        setSharedStoryId(String(story.id));
        setTimeout(() => setSharedStoryId((prev) => (prev === String(story.id) ? null : prev)), 2200);
      } catch (err) {
        if (err?.name !== "AbortError" && navigator.clipboard?.writeText) {
          try {
            await navigator.clipboard.writeText(shareUrl);
            setSharedStoryId(String(story.id));
            setTimeout(() => setSharedStoryId((prev) => (prev === String(story.id) ? null : prev)), 2200);
          } catch {
            // Ignore clipboard errors
          }
        }
      }

      if (currentUserId) {
        recordUserInterestEvent(currentUserId, story, "share", 0).then((prof) => {
          if (prof) setInterestProfile(prof);
        });
      }
    },
    [currentUserId]
  );

  // Load live broadcast videos dynamically from Supabase Storage manifest (no hardcoded videos)
  useEffect(() => {
    let cancelled = false;
    setLoadingBroadcasts(true);
    fetchBroadcastManifest()
      .then((editions) => {
        if (!cancelled) setLiveBroadcasts(editions);
      })
      .catch((err) => console.warn("Could not load live broadcasts for rightbar:", err))
      .finally(() => {
        if (!cancelled) setLoadingBroadcasts(false);
      });
    return () => { cancelled = true; };
  }, []);

  async function handleChangePassword(event) {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Please fill in all fields.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }
    if (currentPassword === newPassword) {
      setPasswordError("Choose a password different from your current one.");
      return;
    }
    setPasswordBusy(true);
    try {
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      const user = data.user;
      if (!user?.email) throw new Error("Please sign in again.");
      // Verify the current password.
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (verifyError) throw new Error("Your current password is incorrect.");
      // Update the password through Supabase Auth.
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      setPasswordSuccess("Password changed successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      setPasswordError(error.message || "Unable to change your password.");
    } finally {
      setPasswordBusy(false);
    }
  }

  const stories = useMemo(() => {
    let result;
    if (activeTab === "Trending Stories") result = [...trendsData];
    else if (activeTab === "Stories for You") result = [...publicStoriesData];
    else result = [...storiesData];

    if (activeTab === "Trending Stories") {
      result.sort((a, b) => {
        const timeA = toTime(a.publishedAt);
        const timeB = toTime(b.publishedAt);
        // Prioritize recency: if one story is from a newer time window (>= 2h diff), newer wins
        if (timeA && timeB && Math.abs(timeB - timeA) >= 2 * 3600 * 1000) {
          return timeB - timeA;
        }
        // Within the same time window, rank by velocity score
        return (b.newsScore || 0) - (a.newsScore || 0);
      });
    } else {
      // Stories for You & Your Stories: LSTUR + NRMS + PP-Rec personalized + time-aware ranking
      result = rankStoriesForUser(result, interestProfile);
    }
    if (activeTopic !== "All Topics") {
      result = result.filter(
        (story) => (story.category || "").toLowerCase() === activeTopic.toLowerCase()
      );
    }
    const term = search.trim().toLowerCase();
    if (term) {
      result = result.filter((story) =>
        `${story.title} ${story.category} ${story.source} ${story.summary}`.toLowerCase().includes(term)
      );
    }
    return result;
  }, [storiesData, publicStoriesData, trendsData, activeTab, activeTopic, search, interestProfile]);

  const featuredStories = useMemo(() => stories.slice(0, 5), [stories]);

  // ---------- Pagination (10 cards per page) ----------
  const [page, setPage] = useResumeState("page", 1);
  const storiesTopRef = useRef(null);
  const totalPages = Math.max(1, Math.ceil(stories.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedStories = useMemo(
    () => stories.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [stories, currentPage]
  );
  const pageList = useMemo(() => getPageList(currentPage, totalPages), [currentPage, totalPages]);
  // Go back to page 1 whenever the tab, topic or search changes.
  // Compare with the last filters, so the saved page is not reset on first load.
  const filterKey = `${activeTab}|${activeTopic}|${search}`;
  const lastFilterKey = useRef(filterKey);
  useEffect(() => {
    if (lastFilterKey.current === filterKey) return;
    lastFilterKey.current = filterKey;
    setPage(1);
  }, [filterKey, setPage]);
  // The Broadcast view restores its own scroll position inside the player.
  useResumeScroll(categoryView === "broadcast" ? null : `dashboard:${categoryView}`, !loadingStories);
  const goToPage = (next) => {
    const target = Math.min(Math.max(1, next), totalPages);
    setPage(target);
    storiesTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const [slide, setSlide] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const slideCount = featuredStories.length;
  const goToSlide = (index) => { if (slideCount) setSlide(((index % slideCount) + slideCount) % slideCount); };
  useEffect(() => { setSlide(0); }, [activeTab, activeTopic, search, storiesData, publicStoriesData, trendsData]);
  useEffect(() => {
    if (slideCount < 2 || carouselPaused) return undefined;
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % slideCount), 6000);
    return () => window.clearInterval(timer);
  }, [slideCount, carouselPaused]);

  const pickTopic = (topic) => {
    setCategoryView("feed");
    setActiveTopic(topic);
    // Topic filtering stays on the currently selected feed.
  };

  const openAddMedia = () => {
    setShowAddMedia(true);
    setMediaError("");
    setMediaSuccess("");
    setAccountOpen(false);
  };

  const openChangePassword = () => {
    setShowChangePassword(true);
    setPasswordError("");
    setPasswordSuccess("");
    setAccountOpen(false);
  };

  async function handleAddMedia(event) {
    event.preventDefault();
    setMediaError("");
    setMediaSuccess("");
    const name = mediaName.trim();
    const rssUrl = mediaUrl.trim();
    const categoryName = mediaCategory.trim();
    if (!name || !rssUrl || !categoryName) {
      setMediaError("Enter a source name, RSS URL, and category.");
      return;
    }
    let parsedUrl;
    try { parsedUrl = new URL(rssUrl); } catch {
      setMediaError("Enter a valid RSS URL.");
      return;
    }
    if (parsedUrl.protocol !== "https:") {
      setMediaError("Please use an HTTPS RSS URL.");
      return;
    }
    const endpoint = import.meta.env.VITE_RSS_VALIDATOR_URL;
    if (!endpoint) {
      setMediaError("Missing VITE_RSS_VALIDATOR_URL in your .env file.");
      return;
    }
    setMediaBusy(true);
    try {
      const validation = await new Promise((resolve, reject) => {
        const callbackName = `rssValidation_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        const script = document.createElement("script");
        const timeout = window.setTimeout(() => finish(new Error("RSS validation timed out. Please try again.")), 20000);
        function cleanup() {
          window.clearTimeout(timeout);
          script.remove();
          try { delete window[callbackName]; } catch { window[callbackName] = undefined; }
        }
        function finish(error, result) {
          cleanup();
          if (error) reject(error);
          else resolve(result);
        }
        window[callbackName] = (result) => finish(null, result);
        script.onerror = () => finish(new Error("Could not reach the RSS validator. Check its URL and access settings."));
        const separator = endpoint.includes("?") ? "&" : "?";
        script.src = `${endpoint}${separator}url=${encodeURIComponent(parsedUrl.href)}&callback=${encodeURIComponent(callbackName)}`;
        document.head.appendChild(script);
      });
      if (!validation?.valid) throw new Error(validation?.message || "This URL is not a valid RSS or Atom feed.");
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      const user = authData?.user;
      if (!user) throw new Error("Please sign in before adding a source.");
      let categoryId;
      const { data: existingCategory, error: categoryLookupError } = await supabase
        .from("categories").select("id,name,visibility").eq("owner_id", user.id).ilike("name", categoryName).maybeSingle();
      if (categoryLookupError) throw categoryLookupError;
      if (existingCategory) {
        categoryId = existingCategory.id;
      } else {
        const { data: newCategory, error: categoryInsertError } = await supabase
          .from("categories").insert({ owner_id: user.id, name: categoryName, visibility: "private" }).select("id").single();
        if (categoryInsertError) throw categoryInsertError;
        categoryId = newCategory.id;
      }
      const { data: existingFeed, error: feedLookupError } = await supabase
        .from("rss").select("id,name,category,rss_url").eq("rss_url", parsedUrl.href).maybeSingle();
      if (feedLookupError) throw feedLookupError;
      let feed = existingFeed;
      if (!feed) {
        const { data: createdFeed, error: feedInsertError } = await supabase
          .from("rss").insert({ name, category: categoryName, category_id: categoryId, rss_url: parsedUrl.href })
          .select("id,name,category,rss_url").single();
        if (feedInsertError) throw feedInsertError;
        feed = createdFeed;
      }
      const { error: selectionError } = await supabase.from("user_sources").upsert(
        { user_id: user.id, rss_id: feed.id }, { onConflict: "user_id,rss_id" },
      );
      if (selectionError) throw selectionError;
      setMediaSuccess(`Feed verified and added to “${categoryName}”. Run the news pipeline to collect its articles.`);
      setMediaName("");
      setMediaUrl("");
      setMediaCategory("");
      await loadDashboardData();
    } catch (error) {
      console.error("Unable to add RSS source:", error);
      setMediaError(error.message || "Could not add this RSS source.");
    } finally {
      setMediaBusy(false);
    }
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Unable to sign out:", error);
      setFeedMessage("Could not sign out. Please try again.");
      return;
    }
    clearResume();
    window.location.assign("/login");
  }

  const topbarLabels = {
    public: "Public Categories",
    manage: "Manage Categories",
    journals: "Journals",
    saved: "Saved Newsletters",
  };
  const displayName = userEmail === "Reader" ? "Your account" : userEmail?.split("@")[0] || "Your account";
  const initial = (userEmail?.[0] || "R").toUpperCase();
  // Force unauthenticated visitors onto the Elinity Articles tab only
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const uid = data?.session?.user?.id || null;
      setCurrentUserId(uid);
      if (!uid) setCategoryView("articles");
      setAuthChecked(true);
    });
  }, [setCategoryView]);

  useEffect(() => {
    if (authChecked && !currentUserId && categoryView !== "articles") {
      setCategoryView("articles");
    }
  }, [authChecked, currentUserId, categoryView, setCategoryView]);

  const navItems = currentUserId
    ? [
        { key: "feed", label: "Dashboard", icon: LayoutDashboard },
        { key: "broadcast", label: "Broadcast", icon: Tv, isLive: true },
        { key: "articles", label: "Articles", icon: FileText },
        { key: "public", label: "Public", icon: Globe2 },
        { key: "manage", label: "Manage", icon: FolderCog },
      ]
    : [{ key: "articles", label: "Articles", icon: FileText }];

  if (!authChecked) {
    return <LoadingScreen label="Loading..." />;
  }

  return (
    <div className="news-dashboard">
      {/* ---------- Top navigation ---------- */}
      <header className="app-header">
        <div className="app-header-inner">
          <button
            type="button"
            className="nav-brand"
            onClick={() => setCategoryView(currentUserId ? "feed" : "articles")}
            aria-label="Elinity home"
          >
            <span className="brand-name">
              <span className="special-e" aria-label="E">
                <span></span>
                <span></span>
                <span></span>
              </span>
              linity
            </span>
          </button>
          <nav className="nav-links" aria-label="Main navigation">
            {navItems.map(({ key, label, icon: Icon, isLive }) => (
              <button
                key={key}
                type="button"
                className={`nav-link${categoryView === key ? " active" : ""}`}
                aria-current={categoryView === key ? "page" : undefined}
                onClick={() => setCategoryView(key)}
              >
                <Icon size={16} strokeWidth={1.8} />
                <span>{label}</span>
                {isLive && <span className="nav-live-dot" />}
              </button>
            ))}
          </nav>
          <div className="nav-spacer" />
          {currentUserId ? (
            <>
              <button type="button" className="nav-add-button" onClick={openAddMedia}>
                <Plus size={15} /> <span>Add source</span>
              </button>
              <button
                type="button"
                className={`nav-icon-button${categoryView === "saved" ? " active" : ""}`}
                onClick={() => setCategoryView("saved")}
                aria-label={`Saved newsletters (${savedStories.length})`}
                title="Saved Newsletters"
              >
                <Bookmark size={18} />
                {savedStories.length > 0 && <span className="nav-badge">{savedStories.length}</span>}
              </button>
              <div className="account-menu" ref={accountRef}>
                <button
                  type="button"
                  className="account-trigger"
                  onClick={() => setAccountOpen((open) => !open)}
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                  aria-label="Account menu"
                >
                  <span className="avatar" aria-hidden="true">{initial}</span>
                  <ChevronDown size={14} className={accountOpen ? "flip" : ""} />
                </button>
                {accountOpen && (
                  <div className="account-popover" role="menu">
                    <div className="account-head">
                      <span className="avatar" aria-hidden="true">{initial}</span>
                      <div>
                        <strong>{displayName}</strong>
                        <span>{userEmail && userEmail !== "Reader" ? userEmail : "Personal news feed"}</span>
                      </div>
                    </div>
                    <div className="account-divider" />
                    <button type="button" role="menuitem" className="account-item account-item-mobile" onClick={openAddMedia}>
                      <Newspaper size={16} /> Add RSS Source
                    </button>
                    <button type="button" role="menuitem" className="account-item" onClick={() => { setCategoryView("journals"); setAccountOpen(false); }}>
                      <BookOpen size={16} /> Journals
                    </button>
                    <button type="button" role="menuitem" className="account-item" onClick={() => { setCategoryView("saved"); setAccountOpen(false); }}>
                      <Bookmark size={16} /> Saved Newsletters{savedStories.length ? ` (${savedStories.length})` : ""}
                    </button>
                    <Link to="/how-trending-works" className="account-item" role="menuitem" onClick={() => setAccountOpen(false)}>
                      <Sparkles size={16} /> How Trending Works
                    </Link>
                    <button type="button" role="menuitem" className="account-item" onClick={openChangePassword}>
                      <LockKeyhole size={16} /> Change Password
                    </button>
                    <div className="account-divider" />
                    <button type="button" role="menuitem" className="account-item danger" onClick={handleLogout}>
                      <LogOut size={16} /> Log out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <Link to="/login" className="nav-add-button" style={{ textDecoration: "none" }}>
              <span>Sign in</span>
            </Link>
          )}
        </div>
        {/* Sub-bar: feed views + quick topic filters (not shown on Broadcast) */}
        {categoryView !== "broadcast" && (
        <div className="app-subbar">
          {categoryView === "feed" ? (
            <>
              <nav className="feed-tabs" aria-label="News feed views">
                {["Trending Stories", "Stories for You", "Your Stories"].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    className={`feed-tab${activeTab === tab ? " active" : ""}`}
                    onClick={() => { setActiveTab(tab); setActiveTopic("All Topics"); }}
                  >
                    {tab === "Trending Stories" && <TrendingUp size={15} />}
                    {tab === "Stories for You" && <Globe2 size={15} />}
                    {tab}
                  </button>
                ))}
              </nav>
              <div className={`subbar-chips-wrapper${canScrollChipsLeft ? " can-scroll-left" : ""}${canScrollChipsRight ? " can-scroll-right" : ""}`}>
                {canScrollChipsLeft && (
                  <button
                    type="button"
                    className="chips-scroll-btn left"
                    onClick={() => handleChipsScroll("left")}
                    aria-label="Scroll topics left"
                  >
                    <ChevronLeft size={16} />
                  </button>
                )}
                <div
                  ref={chipsScrollRef}
                  className="subbar-chips"
                  role="group"
                  aria-label="Quick topic filters"
                  onScroll={checkChipsScroll}
                >
                  {(activeTab === "Trending Stories"
                    ? ["All Topics", ...new Set(trendsData.map((t) => {
                        let c = t.category || "";
                        if (c === "Technology") return "Technology & AI";
                        if (c === "Geopolitics") return "Geopolitics & Security";
                        return c;
                      }).filter(Boolean))]
                    : ["All Topics", ...publicCategories.map((category) => category.name)]
                  ).filter((topic, index, topics) => topics.findIndex((item) => item.toLowerCase() === topic.toLowerCase()) === index).map((topic) => {
                    const TopicIcon = TOPIC_ICONS[topic.toLowerCase()];
                    return (
                      <button
                        key={topic}
                        type="button"
                        className={`chip${activeTopic === topic ? " active" : ""}`}
                        aria-pressed={activeTopic === topic}
                        onClick={(event) => {
                          pickTopic(topic);
                          event.currentTarget.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
                        }}
                      >
                        {TopicIcon && <TopicIcon size={14} strokeWidth={2} />}
                        {topic}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div>
              {/* <h2>{topbarLabels[categoryView] || "News Dashboard"}</h2> */}
            </div>
          )}
        </div>
        )}
      </header>
      <main className="dashboard-main">
        {categoryView === "journals" ? (
          <div className="dashboard-content">
            <section className="feed-column">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">FROM OUR DATABASE</span>
                  <h2>Journals</h2>
                </div>
                <span className="story-count">{journals.length} sources</span>
              </div>
              {journalsLoading && <div className="empty-state"><p>Loading journals...</p></div>}
              {journalsError && <div className="empty-state"><p>{journalsError}</p></div>}
              {!journalsLoading && !journalsError && journals.length === 0 && (
                <div className="empty-state">
                  <Newspaper size={28} />
                  <h3>No journals yet</h3>
                  <p>No RSS sources exist in the database.</p>
                </div>
              )}
              {!journalsLoading && !journalsError && journals.length > 0 && (
                <div className="story-grid">
                  {journals.map((j) => {
                    let host = j.rss_url;
                    try {
                      host = new URL(j.rss_url).hostname.replace(/^www\./i, "");
                    } catch {
                      // Keep the raw URL if it is invalid.
                    }
                    return (
                      <article className="story-card" key={j.id}>
                        <div className="story-card-content">
                          <div className="story-meta-top"><span>{j.category || "General"}</span></div>
                          <button
                            type="button"
                            className="story-title-button"
                            title="Click to copy RSS link"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(j.rss_url);
                                setCopiedJournalId(j.id);
                                setTimeout(() => setCopiedJournalId(null), 2000);
                              } catch (error) {
                                console.error("Failed to copy RSS link:", error);
                              }
                            }}
                          >
                            {j.name}
                          </button>
                          <div className="story-byline"><span>{host}</span></div>
                          {copiedJournalId === j.id && (
                            <div className="journal-copy-feedback"><span>✓</span> RSS link copied</div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : categoryView === "saved" ? (
          <div className="dashboard-content">
            <section className="feed-column">
              <div className="section-heading">
                <div><span className="eyebrow">YOUR SAVED LIBRARY</span><h2>Saved News & Broadcasts</h2></div>
                <span className="story-count">{savedStories.length} saved in Supabase</span>
              </div>
              {savedLoading && (
                <div className="empty-state"><p>Loading saved stories...</p></div>
              )}
              {savedMessage && (
                <div className="empty-state"><p>{savedMessage}</p></div>
              )}
              {!savedLoading && savedStories.length === 0 && (
                <div className="empty-state">
                  <Bookmark size={28} />
                  <h3>Nothing saved yet</h3>
                  <p>Bookmark any article or save any video broadcast to keep it in your Supabase library.</p>
                </div>
              )}
              {savedStories.length > 0 && (
                <>
                  {/* Saved Broadcast Videos Section (stored with video_name in storage) */}
                  {savedStories.some((s) => s.type === "broadcast" || s.video_name) && (
                    <div className="saved-broadcasts-section" style={{ marginBottom: "32px" }}>
                      <div className="section-heading" style={{ marginBottom: "16px" }}>
                        <div>
                          <span className="eyebrow" style={{ color: "#3ea6ff" }}>VIDEO BROADCASTS</span>
                          <h3 style={{ margin: "2px 0 0", fontSize: "18px", color: "var(--text-primary)" }}>Saved Broadcast Videos</h3>
                        </div>
                        <span className="story-count">
                          {savedStories.filter((s) => s.type === "broadcast" || s.video_name).length} video(s) in Supabase
                        </span>
                      </div>
                      <div className="story-grid">
                        {savedStories
                          .filter((s) => s.type === "broadcast" || s.video_name)
                          .map((b) => (
                            <article
                              key={b.id}
                              className="story-card broadcast-saved-card"
                              style={{ display: "flex", flexDirection: "column", background: "var(--card-bg, #181818)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "12px", overflow: "hidden", cursor: "pointer" }}
                              onClick={() => setCategoryView("broadcast")}
                            >
                              <div style={{ position: "relative", width: "100%", aspectRatio: "16 / 9", background: "#000" }}>
                                <img
                                  src={b.thumbnailUrl || (b.image ? b.image : "/broadcast/thumbnails/top25_headlines_latest.jpg")}
                                  alt={b.title}
                                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                />
                                <span style={{ position: "absolute", bottom: "8px", right: "8px", background: "rgba(0,0,0,0.85)", color: "#fff", padding: "2px 6px", borderRadius: "4px", fontSize: "11px", fontWeight: "700" }}>
                                  {b.duration || "10:14"}
                                </span>
                              </div>
                              <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "8px", flex: 1 }}>
                                <span style={{ fontSize: "11px", color: "#3ea6ff", fontFamily: "monospace", background: "rgba(62,166,255,0.1)", padding: "2px 6px", borderRadius: "4px", alignSelf: "flex-start" }}>
                                  💾 Storage: {b.video_name || `${b.video_id || b.id}.mp4`}
                                </span>
                                <h4 style={{ margin: 0, fontSize: "15px", fontWeight: "600", color: "#fff", lineHeight: 1.35 }}>
                                  {b.title}
                                </h4>
                                <p style={{ margin: 0, fontSize: "12.5px", color: "var(--text-secondary, #aaa)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                                  {b.summary}
                                </p>
                                <div style={{ marginTop: "auto", display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "8px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setCategoryView("broadcast");
                                    }}
                                    style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "#e50914", color: "#fff", border: 0, padding: "5px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                                  >
                                    <Play size={12} fill="#fff" /> Play Broadcast
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleSave(b);
                                    }}
                                    style={{ background: "transparent", border: 0, color: "#aaa", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "12px" }}
                                    title="Remove from saved"
                                  >
                                    <Bookmark size={15} fill="currentColor" color="#3ea6ff" /> Remove
                                  </button>
                                </div>
                              </div>
                            </article>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Saved Articles Section */}
                  {savedStories.some((s) => s.type !== "broadcast" && !s.video_name) && (
                    <div className="saved-articles-section">
                      <div className="section-heading" style={{ marginBottom: "16px" }}>
                        <div>
                          <span className="eyebrow">NEWSLETTERS & ARTICLES</span>
                          <h3 style={{ margin: "2px 0 0", fontSize: "18px", color: "var(--text-primary)" }}>Saved Articles</h3>
                        </div>
                        <span className="story-count">
                          {savedStories.filter((s) => s.type !== "broadcast" && !s.video_name).length} article(s)
                        </span>
                      </div>
                      <div className="story-grid">
                        {savedStories
                          .filter((s) => s.type !== "broadcast" && !s.video_name)
                          .map((story) => (
                            <StoryCard key={story.id} story={story} onOpen={setSelectedStory} saved onToggleSave={toggleSave} />
                          ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        ) : categoryView === "articles" ? (
          <section className="category-view">
            <div className="saved-panel">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">INVESTIGATIVE DOSSIERS</span>
                  <h2>Articles Home</h2>
                </div>
                <span className="story-count">{investigativeArticles.length} articles</span>
              </div>
              {articlesLoading && <div className="empty-state"><p>Loading investigative articles...</p></div>}
              {articlesError && <div className="empty-state"><p>{articlesError}</p></div>}
              {!articlesLoading && !articlesError && investigativeArticles.length === 0 && (
                <div className="empty-state">
                  <FileText size={28} />
                  <h3>No investigative articles yet</h3>
                  <p>AI-synthesized dossiers from trending incidents will appear here.</p>
                </div>
              )}
              {!articlesLoading && !articlesError && investigativeArticles.length > 0 && (
                <div className="story-grid">
                  {investigativeArticles.map((art) => {
                    const fallbackImage = PILLAR_DEFAULT_IMAGES[art.pillar] || PILLAR_DEFAULT_IMAGES["General News"];
                    const cleanSnippet = String(art.why_trending || art.summary || "")
                      .replace(/#{1,6}\s*/g, "")
                      .replace(/\*\*/g, "")
                      .slice(0, 140);
                    return (
                      <Link
                        key={art.id}
                        to={`/article/${art.id}`}
                        className="story-card"
                        style={{ textDecoration: "none", color: "inherit", display: "flex", flexDirection: "column" }}
                      >
                        <div className="story-image-wrapper">
                          <img
                            className="story-image"
                            src={art.image_url || fallbackImage}
                            alt={art.topic_name}
                            loading="lazy"
                            onError={(event) => {
                              if (event.currentTarget.src !== fallbackImage) {
                                event.currentTarget.src = fallbackImage;
                              }
                            }}
                          />
                        </div>
                        <div className="story-card-content">
                          <div className="story-meta-top">
                            <span>{art.pillar || "Investigative"}</span>
                            {art.velocity_score != null && (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "3px", color: "#fb923c" }}>
                                <Flame size={12} /> {Number(art.velocity_score).toFixed(1)}x
                              </span>
                            )}
                          </div>
                          <div className="story-title-button" style={{ marginBottom: "6px" }}>
                            {art.topic_name}
                          </div>
                          {cleanSnippet && (
                            <p style={{ margin: "0 0 8px", fontSize: "12px", lineHeight: 1.5, color: "var(--muted)" }}>
                              {cleanSnippet}...
                            </p>
                          )}
                          <div className="story-byline">
                            <span>Dossier #{art.id}</span>
                            <span className="meta-dot">·</span>
                            <span>{art.created_at ? formatTime(art.created_at) : "Recent"}</span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        ) : categoryView === "broadcast" ? (
          <BroadcastCenter initialVideoId={selectedBroadcastId} />
        ) : categoryView !== "feed" ? (
          <CategoriesPanel mode={categoryView} onBack={() => setCategoryView("feed")} onCategorySelect={() => { setCategoryView("feed"); loadDashboardData(); }} onVisibilityChange={loadDashboardData} />
        ) : (
          <div className="dashboard-content">
            <section className="feed-column">
              <div className="mobile-greeting"><span className="eyebrow">YOUR DAILY BRIEFING</span><h1>Stories worth your time.</h1></div>
              {featuredStories.length ? (
                <div
                  className="featured-carousel"
                  role="region"
                  aria-roledescription="carousel"
                  aria-label="Featured stories"
                  onMouseEnter={() => setCarouselPaused(true)}
                  onMouseLeave={() => setCarouselPaused(false)}
                  onFocus={() => setCarouselPaused(true)}
                  onBlur={() => setCarouselPaused(false)}
                >
                  <div className="featured-track" style={{ transform: `translateX(-${slide * 100}%)` }}>
                    {featuredStories.map((story, index) => {
                      const active = index === slide;
                      const isSaved = savedIds.includes(String(story.id));
                      return (
                        <article
                          className="featured-story"
                          key={story.id}
                          aria-hidden={!active}
                          aria-label={`${index + 1} of ${slideCount}`}
                          style={{ backgroundImage: `linear-gradient(90deg, rgba(0, 0, 0, .88), rgba(0, 0, 0, .1)), linear-gradient(0deg, rgba(0, 0, 0, .6), transparent 70%)${story.image ? `, url("${story.image}")` : ""}` }}
                        >
                          <div className="featured-content">
                            <h1>{story.title}</h1>
                            <div className="featured-byline"><span className="author-avatar">E</span><span>{story.author}</span><span>·</span><span>{story.category}</span></div>
                            <p>{story.summary}</p>
                            <button type="button" tabIndex={active ? 0 : -1} className="read-featured-button" onClick={() => setSelectedStory(story)}>Read story <ChevronRight size={16} /></button>
                          </div>
                          <button type="button" tabIndex={active ? 0 : -1} className={`featured-save icon-button${isSaved ? " is-saved" : ""}`} onClick={() => toggleSave(story)} aria-label="Bookmark featured story"><Bookmark size={18} fill={isSaved ? "currentColor" : "none"} /></button>
                        </article>
                      );
                    })}
                  </div>
                  {slideCount > 1 && (
                    <div className="carousel-controls">
                      <button type="button" className="carousel-arrow" onClick={() => goToSlide(slide - 1)} aria-label="Previous story"><ChevronLeft size={18} /></button>
                      <div className="carousel-dots" role="tablist" aria-label="Choose story">
                        {featuredStories.map((story, index) => (
                          <button key={story.id} type="button" role="tab" aria-selected={index === slide} aria-label={`Go to story ${index + 1}`} className={`carousel-dot${index === slide ? " active" : ""}`} onClick={() => goToSlide(index)} />
                        ))}
                      </div>
                      <button type="button" className="carousel-arrow" onClick={() => goToSlide(slide + 1)} aria-label="Next story"><ChevronRight size={18} /></button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="featured-story featured-empty"><div className="featured-content"><span className="featured-kicker"><Sparkles size={14} /> YOUR DAILY BRIEFING</span><h1>{loadingStories ? "Loading your news..." : "Your next briefing starts here."}</h1><p>{loadingStories ? "Fetching articles from Supabase." : "Choose news sources in Public Categories, then come back here for your personalized feed."}</p>{!loadingStories && <button type="button" className="read-featured-button" onClick={() => setCategoryView("public")}>Explore Public Categories <ChevronRight size={16} /></button>}</div></div>
              )}

              <div className="section-heading" ref={storiesTopRef}><div><span className="eyebrow">CURATED FOR YOU</span><h2>{activeTopic === "All Topics" ? activeTab : activeTopic}</h2></div><span className="story-count">{stories.length} stories <ChevronRight size={15} /></span></div>
              {loadingStories && stories.length === 0 && (
                <LoadingScreen label="Loading your news..." />
              )}
              <div className="story-grid">{pagedStories.map((story) => <StoryCard key={story.id} story={story} onOpen={setSelectedStory} saved={savedIds.includes(String(story.id))} onToggleSave={toggleSave} onShare={handleShareStory} isShared={sharedStoryId === String(story.id)} />)}</div>
              {totalPages > 1 && (
                <nav className="pagination" aria-label="Story pages">
                  <button type="button" className="page-btn page-nav" onClick={() => goToPage(currentPage - 1)} disabled={currentPage === 1} aria-label="Previous page"><ChevronLeft size={16} /> <span>Prev</span></button>
                  <div className="page-numbers">
                    {pageList.map((item, index) => item === "…"
                      ? <span key={`gap-${index}`} className="page-gap" aria-hidden="true">…</span>
                      : <button key={item} type="button" className={`page-btn${item === currentPage ? " active" : ""}`} onClick={() => goToPage(item)} aria-label={`Page ${item}`} aria-current={item === currentPage ? "page" : undefined}>{item}</button>)}
                  </div>
                  <button type="button" className="page-btn page-nav" onClick={() => goToPage(currentPage + 1)} disabled={currentPage === totalPages} aria-label="Next page"><span>Next</span> <ChevronRight size={16} /></button>
                  <span className="page-summary">Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, stories.length)} of {stories.length}</span>
                </nav>
              )}
              {!loadingStories && stories.length === 0 && <div className="empty-state"><Search size={28} /><h3>No articles found</h3><p>{search ? "Try another search or choose a different topic." : "No public or selected-source news is available yet."}</p><button type="button" onClick={() => { setSearch(""); setActiveTopic("All Topics"); }}>Clear filters</button></div>}
              <p className="data-notice"><Activity size={14} /> {feedMessage}</p>
            </section>
            <aside className="dashboard-rightbar">
              <section className="rightbar-section">
                <div className="rightbar-heading">
                  <h2>Live Broadcasts</h2>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => { setSelectedBroadcastId(null); setCategoryView("broadcast"); }}
                  >
                    Watch all
                  </button>
                </div>
                {loadingBroadcasts ? (
                  <p className="rightbar-empty">Loading live broadcasts...</p>
                ) : liveBroadcasts.length === 0 ? (
                  <p className="rightbar-empty">No live broadcasts available right now.</p>
                ) : (
                  liveBroadcasts.slice(0, 4).map((video) => (
                    <button
                      type="button"
                      className="latest-story rightbar-broadcast-item"
                      key={video.id}
                      onClick={() => {
                        setSelectedBroadcastId(video.id);
                        setCategoryView("broadcast");
                      }}
                    >
                      <span className="rightbar-thumb-wrap">
                        {video.thumbnailUrl ? (
                          <img src={video.thumbnailUrl} alt="" loading="lazy" />
                        ) : (
                          <span className="latest-image-placeholder"><Tv size={18} /></span>
                        )}
                        <span className="rightbar-play-badge" aria-hidden="true"><Play size={10} fill="currentColor" /></span>
                        {video.duration && <span className="rightbar-duration-badge">{video.duration}</span>}
                      </span>
                      <span className="latest-copy">
                        <strong>{video.title}</strong>
                        <span>{video.badge || video.category} · {video.publishedAt || "Live"}</span>
                      </span>
                    </button>
                  ))
                )}
              </section>
              <section className="rightbar-section"><div className="rightbar-heading"><h2>Latest News</h2><button type="button" className="text-link" onClick={() => { setActiveTab("Your Stories"); setActiveTopic("All Topics"); }}>View all</button></div>
                {stories.slice(0, 4).map((story) => <button type="button" className="latest-story" key={story.id} onClick={() => setSelectedStory(story)}>{story.image ? <img src={story.image} alt="" loading="lazy" /> : <span className="latest-image-placeholder"><ImageIcon size={18} /></span>}<span className="latest-copy"><strong>{story.title}</strong><span>{story.category} · {story.time}</span></span></button>)}
              </section>
              <section className="sources-widget"><div className="sources-widget-icon"><Newspaper size={18} /></div><div><strong>Your sources</strong><p>{feeds.length ? `${feeds.length} RSS sources selected` : "Choose sources in Public Categories"}</p></div><button type="button" className="icon-button" onClick={() => setCategoryView("public")} aria-label="Choose news sources"><ChevronRight size={18} /></button></section>
              {getTopUserInterests(interestProfile, interestLimit).length > 0 && (
                <section className="rightbar-section interest-graph-widget">
                  <div className="rightbar-heading">
                    <h2 style={{ fontSize: "16px" }}>Your Interests</h2>
                    <div className="interest-actions">
                      <button
                        type="button"
                        className="interest-count-btn"
                        title="Change number of interest keywords shown"
                        onClick={() => {
                          const options = [5, 10, 15, 20, 40, 100];
                          const next = options[(options.indexOf(interestLimit) + 1) % options.length];
                          setInterestLimit(next);
                          localStorage.setItem("elinity_interest_limit", String(next));
                        }}
                      >
                        Top {interestLimit}
                      </button>
                      <button
                        type="button"
                        className="text-link"
                        onClick={async () => {
                          if (!currentUserId) return;
                          await clearUserInterestProfile(currentUserId);
                          recordedReadIdsRef.current.clear();
                          setInterestProfile(null);
                        }}
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                  <div className="interest-pills">
                    {getTopUserInterests(interestProfile, interestLimit).map((tag) => (
                      <span key={tag} className="interest-pill">
                        <span>{tag}</span>
                        <button
                          type="button"
                          className="interest-pill-delete"
                          aria-label={`Remove ${tag} from interests`}
                          title={`Remove "${tag}"`}
                          onClick={async () => {
                            const updated = await removeUserInterestTag(
                              currentUserId,
                              interestProfile,
                              tag
                            );
                            setInterestProfile(updated);
                          }}
                        >
                          <X size={11} strokeWidth={2.2} />
                        </button>
                      </span>
                    ))}
                  </div>
                </section>
              )}
            </aside>
          </div>
        )}
        {categoryView === "feed" && <Footer />}
      </main>
      {/* ---------- Mobile bottom dock ---------- */}
      <nav className="bottom-dock" aria-label="Quick navigation">
        {navItems.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            className={`dock-item${categoryView === key ? " active" : ""}`}
            onClick={() => setCategoryView(key)}
          >
            <Icon size={20} strokeWidth={1.8} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      {showAddMedia && <div className="reader-backdrop add-media-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !mediaBusy) setShowAddMedia(false); }}>
        <section className="article-reader add-media-dialog" role="dialog" aria-modal="true" aria-labelledby="add-media-title">
          <button className="reader-close icon-button" type="button" onClick={() => setShowAddMedia(false)} aria-label="Close add source form" disabled={mediaBusy}><X size={21} /></button>
          <div className="reader-body"><span className="eyebrow">PERSONALIZE YOUR NEWS</span><h2 id="add-media-title">Add an RSS source</h2><p>Verify an RSS or Atom feed, then add it to your personal source selection.</p>
            <form className="add-media-form" onSubmit={handleAddMedia}>
              <label>Source name<input value={mediaName} onChange={(event) => setMediaName(event.target.value)} placeholder="e.g. The Hindu Technology" required maxLength={100} /></label>
              <label>RSS / Atom URL<input type="url" value={mediaUrl} onChange={(event) => setMediaUrl(event.target.value)} placeholder="https://example.com/rss.xml" required /></label>
              <label>Category name<input value={mediaCategory} onChange={(event) => setMediaCategory(event.target.value)} placeholder="e.g. AI Research, Cricket, Local News" required maxLength={60} /></label>
              {mediaError && <p role="alert" className="add-media-message error">{mediaError}</p>}
              {mediaSuccess && <p role="status" className="add-media-message success">{mediaSuccess}</p>}
              <button className="read-featured-button add-media-submit" type="submit" disabled={mediaBusy}>{mediaBusy ? "Verifying feed..." : "Verify and add source"}</button>
            </form>
            <p className="add-media-note">The feed must be publicly accessible over HTTPS. Your backend pipeline must run to collect articles.</p>
          </div>
        </section>
      </div>}
      {showChangePassword && (
        <div
          className="reader-backdrop add-media-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !passwordBusy) setShowChangePassword(false);
          }}
        >
          <section className="article-reader add-media-dialog password-dialog" role="dialog" aria-modal="true" aria-labelledby="password-dialog-title">
            <button
              type="button"
              className="reader-close icon-button"
              onClick={() => setShowChangePassword(false)}
              aria-label="Close change password"
              disabled={passwordBusy}
            >
              <X size={21} />
            </button>
            <div className="reader-body">
              <span className="eyebrow">ACCOUNT SECURITY</span>
              <h2 id="password-dialog-title">Change Password</h2>
              <p>Choose a new password to secure your account.</p>
              <form className="add-media-form change-password-form" onSubmit={handleChangePassword}>
                <label>
                  Current password
                  <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required />
                </label>
                <label>
                  New password
                  <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" minLength={8} required />
                </label>
                <label>
                  Confirm new password
                  <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={8} required />
                </label>
                {passwordError && <p className="add-media-message error" role="alert">{passwordError}</p>}
                {passwordSuccess && <p className="add-media-message success" role="status">{passwordSuccess}</p>}
                <button type="submit" className="read-featured-button add-media-submit password-submit" disabled={passwordBusy}>
                  {passwordBusy ? "Updating password..." : "Update Password"}
                </button>
              </form>
            </div>
          </section>
        </div>
      )}
      {selectedStory && <div className="reader-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedStory(null); }}>
        <section ref={readerRef} className="article-reader" role="dialog" aria-modal="true" aria-labelledby="reader-title">
          <button type="button" className="reader-close icon-button" onClick={() => setSelectedStory(null)} aria-label="Close article"><X size={21} /></button>
          <img
            className="reader-image"
            src={selectedStory.image || PILLAR_DEFAULT_IMAGES[selectedStory.category] || PILLAR_DEFAULT_IMAGES["General News"]}
            alt=""
            onError={(e) => {
              const fallback = PILLAR_DEFAULT_IMAGES[selectedStory.category] || PILLAR_DEFAULT_IMAGES["General News"];
              if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
            }}
          />
          <div className="reader-body">
            <span className="eyebrow">{selectedStory.category}</span>
            <h2 id="reader-title">{selectedStory.title}</h2>
            <div className="reader-byline">{selectedStory.author} <span>·</span> <span title={selectedStory.publishedAt ? new Date(selectedStory.publishedAt).toLocaleString() : ""}>{selectedStory.time}</span></div>
            
            {selectedStory.whyTrending && (
              <div style={{ margin: "14px 0", padding: "12px 14px", borderRadius: "8px", background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534", fontSize: "14px", lineHeight: "1.5" }}>
                <strong>⚡ Why It's Trending Today:</strong> {selectedStory.whyTrending}
              </div>
            )}

            <p>{selectedStory.summary}</p>

            {selectedStory.references && selectedStory.references.length > 0 && (
              <div style={{ marginTop: "20px", marginBottom: "20px" }}>
                <h4 style={{ fontSize: "13px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.5px", color: "#64748b", margin: "0 0 10px 0" }}>
                  Referenced Sources & Coverage ({selectedStory.references.length})
                </h4>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {selectedStory.references.map((ref, idx) => (
                    <a
                      key={idx}
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "10px 14px",
                        background: "#f8fafc",
                        borderRadius: "8px",
                        border: "1px solid #e2e8f0",
                        textDecoration: "none",
                        color: "#0f172a",
                        fontSize: "13px"
                      }}
                    >
                      <span style={{ fontWeight: "500", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", paddingRight: "10px" }}>
                        {ref.title || ref.source}
                      </span>
                      <span style={{ fontSize: "11px", fontWeight: "600", color: "#2563eb", whiteSpace: "nowrap", background: "#eff6ff", padding: "2px 8px", borderRadius: "4px" }}>
                        {ref.source || "Source"} ↗
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {selectedStory.link && <a className="reader-save-button" href={selectedStory.link} target="_blank" rel="noreferrer">Read primary article <ChevronRight size={16} /></a>}
            <div className="reader-action-row">
              <button type="button" className="reader-save-button" onClick={() => toggleSave(selectedStory)}><Bookmark size={16} fill={savedIds.includes(String(selectedStory.id)) ? "currentColor" : "none"} />{savedIds.includes(String(selectedStory.id)) ? "Saved to reading list" : "Save to reading list"}</button>
              <button type="button" className="reader-save-button reader-share-button" onClick={() => handleShareStory(selectedStory)}>{sharedStoryId === String(selectedStory.id) ? <Check size={16} /> : <Share2 size={16} />}{sharedStoryId === String(selectedStory.id) ? "Link copied!" : "Share article"}</button>
            </div>
          </div>
        </section>
      </div>}
      <NewsChatbot userId={currentUserId} />
    </div>
  );
}
