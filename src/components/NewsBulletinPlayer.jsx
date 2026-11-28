import React, { useState, useRef, useEffect } from "react";
import {
  Play,
  Radio,
  Flame,
  Sparkles,
  Clock,
  Layers,
  ExternalLink,
  CheckCircle2,
  Tv,
  FileText,
  Archive,
  ThumbsUp,
  ThumbsDown,
  Share2,
  Bookmark,
  MoreHorizontal,
  MessageSquare,
  Send,
  Menu,
  Search,
  Bell,
  Sun,
  Moon,
  Zap,
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  Home,
  Check,
} from "lucide-react";
import "./NewsBulletinPlayer.css";

const CDN_BASE = "https://atonkzxonfemlctmtdvo.supabase.co/storage/v1/object/public/news_videos";

// Complete verified fallback catalog of Supabase broadcast videos
const SUPABASE_VIDEOS = {
  top25_latest: {
    id: "top25_latest",
    categoryKey: "top25",
    label: "Top 25 (Latest Edition)",
    badge: "🔴 LATEST BROADCAST",
    videoUrl: `${CDN_BASE}/top25_headlines_latest.mp4`,
    thumbnailUrl: `${CDN_BASE}/thumbnails/top25_headlines_latest.jpg`,
    timelineUrl: `${CDN_BASE}/headlines_timeline.json`,
    title: "Top 25 Daily News Bulletin (Latest Edition)",
    subtitle: "National & Global Broadcast • Evening World Edition • Multi-Source AI Synthesis",
    summary:
      "Our flagship automated evening bulletin synthesizing 25 verified international and national headlines across geopolitics, regional conflicts, international trade agreements, and domestic affairs. Curated from official wire feeds including UN News, The Diplomat, and global newsrooms, each segment features fact-checked reporting, scannable QR verification, and on-screen sources.",
    coverageBadge: "25 Verified Headlines",
    duration: "10:14",
    views: "24.5K views",
    publishedAgo: "Just Now • Live",
    initialLikes: 1420,
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Evening World Edition",
    publishedAt: "Latest Evening Broadcast",
  },
  trending_latest: {
    id: "trending_latest",
    categoryKey: "trending",
    label: "Trending Stories",
    badge: "TRENDING NOW",
    videoUrl: `${CDN_BASE}/trending_headlines_latest.mp4`,
    thumbnailUrl: `${CDN_BASE}/thumbnails/trending_headlines_latest.jpg`,
    timelineUrl: `${CDN_BASE}/trending_timeline.json`,
    title: "Top Trending Stories Bulletin (Latest Edition)",
    subtitle: "High-Velocity Breakout Topics • Real-time Neon Database Event Stream",
    summary:
      "A high-velocity bulletin analyzing the fastest-moving trending news events currently accelerating in momentum across social platforms, search queries, and digital bureaus. Extracted directly from live Neon Database topic clusters, covering breaking sports tournaments, judicial rulings, and international policy updates.",
    coverageBadge: "10 Velocity Breakouts",
    duration: "04:30",
    views: "18.2K views",
    publishedAgo: "Just Now • Live",
    initialLikes: 980,
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Real-time Breakout Feed",
    publishedAt: "Live Trending Radar",
  },
  top25_afternoon: {
    id: "top25_headlines_2026-11-28_04-27PM",
    categoryKey: "top25",
    label: "Top 25 (04:27 PM)",
    badge: "AFTERNOON BROADCAST",
    videoUrl: `${CDN_BASE}/top25_headlines_2026-11-28_04-27PM.mp4`,
    thumbnailUrl: `${CDN_BASE}/thumbnails/top25_headlines_2026-11-28_04-27PM.jpg`,
    timelineUrl: `${CDN_BASE}/top25_headlines_2026-11-28_04-27PM_timeline.json`,
    title: "Top 25 Daily News Bulletin (04:27 PM Edition)",
    subtitle: "National & Global Broadcast • Nov 28 • 04:27 PM IST Afternoon Edition",
    summary:
      "Comprehensive afternoon news broadcast covering key geopolitical shifts, regional economic pacts, defense postures, and national headlines verified against wire agencies.",
    coverageBadge: "25 Verified Headlines",
    duration: "10:14",
    views: "15.9K views",
    publishedAgo: "Today, 04:27 PM",
    initialLikes: 875,
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Nov 28 • 04:27 PM IST",
    publishedAt: "Nov 28, 04:27 PM",
  },
  trending_afternoon: {
    id: "trending_headlines_2026-11-28_04-32PM",
    categoryKey: "trending",
    label: "Trending (04:32 PM)",
    badge: "TRENDING PULSE",
    videoUrl: `${CDN_BASE}/trending_headlines_2026-11-28_04-32PM.mp4`,
    thumbnailUrl: `${CDN_BASE}/thumbnails/trending_headlines_2026-11-28_04-32PM.jpg`,
    timelineUrl: `${CDN_BASE}/trending_headlines_2026-11-28_04-32PM_timeline.json`,
    title: "Top Trending Stories Bulletin (04:32 PM Edition)",
    subtitle: "Breaking Momentum & Digital Signals • Nov 28 • 04:32 PM Edition",
    summary:
      "Live trending digest synthesizing emerging discussions, breaking court rulings, tournament sports scores, and fast-accelerating topics across newsrooms.",
    coverageBadge: "10 Trending Breakouts",
    duration: "04:30",
    views: "12.4K views",
    publishedAgo: "Today, 04:32 PM",
    initialLikes: 640,
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Nov 28 • 04:32 PM IST",
    publishedAt: "Nov 28, 04:32 PM",
  },
  top25_morning: {
    id: "top25_headlines_2026-11-28_10-44AM",
    categoryKey: "top25",
    label: "Top 25 (10:44 AM)",
    badge: "MORNING BROADCAST",
    videoUrl: `${CDN_BASE}/top25_headlines_2026-11-28_10-44AM.mp4`,
    thumbnailUrl: `${CDN_BASE}/thumbnails/top25_headlines_2026-11-28_10-44AM.jpg`,
    timelineUrl: `${CDN_BASE}/top25_headlines_2026-11-28_10-44AM_timeline.json`,
    title: "Top 25 Daily News Bulletin (Morning Edition)",
    subtitle: "National & Global Broadcast • Nov 28 • 10:44 AM IST Edition",
    summary:
      "Comprehensive morning news broadcast covering key overnight geopolitical shifts, the Pakistan-Afghanistan border standoff, regional economic pacts, and national headlines verified against wire agencies.",
    coverageBadge: "25 Verified Headlines",
    duration: "10:14",
    views: "21.1K views",
    publishedAgo: "Today, 10:44 AM",
    initialLikes: 1120,
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Nov 28 • 10:44 AM IST",
    publishedAt: "Nov 28, 10:44 AM",
  },
  spotlight_ai: {
    id: "short_artificial_intelligence_can_t_2026-11-28_08-30AM",
    categoryKey: "shorts",
    label: "AI Spotlight (60s)",
    badge: "60-SEC SHORT",
    videoUrl: `${CDN_BASE}/short_artificial_intelligence_can_t_2026-11-28_08-30AM.mp4`,
    thumbnailUrl: `${CDN_BASE}/thumbnails/short_artificial_intelligence_can_t_2026-11-28_08-30AM.jpg`,
    timelineUrl: null,
    reportUrl: "/reports/incident_2062.md",
    title: "60-Second Incident Spotlight: Frontier AI Breakthroughs",
    subtitle: "Incident #2062: High-Velocity AI Compute & Paradigm Shifts",
    summary:
      "A fast-paced 60-second investigative breakdown examining emerging breakthroughs in artificial intelligence foundation models, neural architectures, and computational infrastructure scaling.",
    coverageBadge: "4 Deep-Dive Segments",
    duration: "01:00",
    views: "34.8K views",
    publishedAgo: "Today, 08:30 AM",
    initialLikes: 2310,
    audioEngine: "Dual-Engine Neural Audio",
    resolution: "1080p 24fps Full HD",
    edition: "Investigative Incident Dossier",
    publishedAt: "Nov 28, 08:30 AM",
    fallbackChapters: [
      { segment: "SEGMENT #1", title: "Catalyst: Frontier AI Announcements & Infrastructure", start_time: 0, end_time: 15, category: "CATALYST", source: "Global Tech Monitor" },
      { segment: "SEGMENT #2", title: "Algorithmic Breakthroughs & Model Architectures", start_time: 15, end_time: 30, category: "ANALYSIS", source: "AI Research Desk" },
      { segment: "SEGMENT #3", title: "Enterprise Scaling & Infrastructure Compute", start_time: 30, end_time: 45, category: "INFRASTRUCTURE", source: "Semiconductor Index" },
      { segment: "SEGMENT #4", title: "Strategic Outlook & Sovereign AI Deployments", start_time: 45, end_time: 60, category: "IMPACT", source: "Official Dossier #2062" },
    ],
  },
  spotlight_arabic: {
    id: "short_ai_transformation_of_arabic_la_2026-11-28_08-25AM",
    categoryKey: "shorts",
    label: "Arabic AI (60s)",
    badge: "60-SEC SHORT",
    videoUrl: `${CDN_BASE}/short_ai_transformation_of_arabic_la_2026-11-28_08-25AM.mp4`,
    thumbnailUrl: `${CDN_BASE}/thumbnails/short_ai_transformation_of_arabic_la_2026-11-28_08-25AM.jpg`,
    timelineUrl: null,
    reportUrl: "/reports/incident_2062.md",
    title: "60-Second Incident Spotlight: AI Transformation in Arabic Language",
    subtitle: "Incident #2062: Dialectal Processing & Sovereign GCC Cloud Clusters",
    summary:
      "An investigative 60-second deep dive analyzing the sudden acceleration in Arabic language AI foundation models, sovereign GCC compute infrastructure investments, and cross-border enterprise deployments across the MENA region.",
    coverageBadge: "4 Incident Segments",
    duration: "01:00",
    views: "28.3K views",
    publishedAgo: "Today, 08:25 AM",
    initialLikes: 1890,
    audioEngine: "Dual-Engine Neural Audio",
    resolution: "1080p 24fps Full HD",
    edition: "Incident Dossier #2062",
    publishedAt: "Nov 28, 08:25 AM",
    fallbackChapters: [
      { segment: "SEGMENT #1", title: "Catalyst: Middle East AI Transformation & Model Launches", start_time: 0, end_time: 14.5, category: "CATALYST", source: "Investigative Desk" },
      { segment: "SEGMENT #2", title: "Dialectal Arabic Processing & Linguistic Breakthroughs", start_time: 14.5, end_time: 29.0, category: "ANALYSIS", source: "Linguistics Monitor" },
      { segment: "SEGMENT #3", title: "Sovereign GCC Infrastructure & Cloud Computing Clusters", start_time: 29.0, end_time: 43.5, category: "INFRASTRUCTURE", source: "Regional Economic Desks" },
      { segment: "SEGMENT #4", title: "Enterprise Deployment, Government Adoption & Next Milestones", start_time: 43.5, end_time: 60.0, category: "IMPACT", source: "Official Dossier #2062" },
    ],
  },
  top25_early: {
    id: "top25_headlines_2026-11-28_07-41AM",
    categoryKey: "top25",
    label: "Top 25 (07:41 AM)",
    badge: "DAWN EDITION",
    videoUrl: `${CDN_BASE}/top25_headlines_2026-11-28_07-41AM.mp4`,
    thumbnailUrl: `${CDN_BASE}/thumbnails/top25_headlines_2026-11-28_07-41AM.jpg`,
    timelineUrl: `${CDN_BASE}/top25_headlines_2026-11-28_07-41AM_timeline.json`,
    title: "Top 25 Daily News Bulletin (Early Morning Edition)",
    subtitle: "National & Global Broadcast • Nov 28 • 07:41 AM IST Edition",
    summary:
      "Early dawn broadcast summarizing early morning global headlines, international diplomacy, defense movements, and key market open signals synthesized by our AI news presenter.",
    coverageBadge: "25 Verified Headlines",
    duration: "10:14",
    views: "19.7K views",
    publishedAgo: "Today, 07:41 AM",
    initialLikes: 950,
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Nov 28 • 07:41 AM IST",
    publishedAt: "Nov 28, 07:41 AM",
  },
  top5_express: {
    id: "top5_headlines_latest",
    categoryKey: "top25",
    label: "Top 5 Express",
    badge: "EXPRESS BRIEFING",
    videoUrl: `${CDN_BASE}/top5_headlines_latest.mp4`,
    thumbnailUrl: `${CDN_BASE}/thumbnails/top5_headlines_latest.jpg`,
    timelineUrl: null,
    title: "Top 5 Express News Briefing",
    subtitle: "Rapid 5-Story World & Domestic Executive Snapshot",
    summary:
      "A concise, rapid-fire executive briefing highlighting the top 5 highest-priority stories of the day for quick consumption on mobile and desktop.",
    coverageBadge: "5 Core Headlines",
    duration: "02:15",
    views: "14.1K views",
    publishedAgo: "Latest Executive",
    initialLikes: 730,
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Express Snapshot",
    publishedAt: "Executive Edition",
  },
};

// Initial community comments
const INITIAL_COMMENTS = [
  {
    id: "c1",
    author: "Dr. Alistair Vance",
    handle: "@vance_geopolitics",
    avatarBg: "#d41414",
    avatarText: "A",
    timeAgo: "2 hours ago",
    content:
      "The synthesized breakdown on the cross-border trade agreement in Segment #4 matches the official UN statements verbatim. The scannable verification QR is a fantastic innovation for AI journalism.",
    likes: 142,
    isLiked: false,
  },
  {
    id: "c2",
    author: "Maya Lin",
    handle: "@mayalin_tech",
    avatarBg: "#2563eb",
    avatarText: "M",
    timeAgo: "4 hours ago",
    content:
      "The 60-second incident spotlight on sovereign GCC compute clusters was spot on. Saudi and UAE sovereign wealth funds are scaling regional hyperscalers faster than Silicon Valley anticipated.",
    likes: 89,
    isLiked: false,
  },
  {
    id: "c3",
    author: "Devraj Sengupta",
    handle: "@sengupta_briefs",
    avatarBg: "#059669",
    avatarText: "D",
    timeAgo: "6 hours ago",
    content:
      "The neural speech cadence on NeerjaNeural has improved dramatically. The pronunciation of international names and defense pact abbreviations is completely natural.",
    likes: 54,
    isLiked: false,
  },
];

function formatTime(seconds) {
  if (isNaN(seconds) || seconds == null) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function NewsBulletinPlayer() {
  const [videosCatalog, setVideosCatalog] = useState(SUPABASE_VIDEOS);
  const [activeVideoKey, setActiveVideoKey] = useState("top25_latest");
  const [activeSidebarNav, setActiveSidebarNav] = useState("all");
  const [activeFilterChip, setActiveFilterChip] = useState("all");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [timeline, setTimeline] = useState([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);
  const [isSyncingManifest, setIsSyncingManifest] = useState(false);
  const [currentPlayTime, setCurrentPlayTime] = useState(0);
  const [activeChapterIndex, setActiveChapterIndex] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Interactive like / subscribe / save states
  const [likesCount, setLikesCount] = useState(1420);
  const [hasLiked, setHasLiked] = useState(false);
  const [hasDisliked, setHasDisliked] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Comments state
  const [comments, setComments] = useState(INITIAL_COMMENTS);
  const [newCommentText, setNewCommentText] = useState("");
  const [isCommenting, setIsCommenting] = useState(false);

  const videoRef = useRef(null);
  const theaterStageRef = useRef(null);

  // Dynamically load live broadcast_manifest.json from Supabase Storage CDN
  useEffect(() => {
    let isMounted = true;
    setIsSyncingManifest(true);
    const manifestUrl = `${CDN_BASE}/broadcast_manifest.json?t=${Date.now()}`;

    fetch(manifestUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((manifest) => {
        if (isMounted && manifest?.editions && Array.isArray(manifest.editions)) {
          const remoteCatalog = {};
          manifest.editions.forEach((ed) => {
            const existing = SUPABASE_VIDEOS[ed.id];
            remoteCatalog[ed.id] = {
              ...(existing || {}),
              ...ed,
              fallbackChapters: existing?.fallbackChapters || [],
            };
          });
          setVideosCatalog((prev) => ({
            ...prev,
            ...remoteCatalog,
          }));
        }
      })
      .catch((err) => {
        console.warn("Using verified embedded broadcast catalog:", err);
      })
      .finally(() => {
        if (isMounted) setIsSyncingManifest(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const currentBulletin =
    videosCatalog[activeVideoKey] ||
    Object.values(videosCatalog)[0] ||
    SUPABASE_VIDEOS.top25_latest;

  // Sync likes count with active bulletin
  useEffect(() => {
    setLikesCount(currentBulletin.initialLikes || 1200);
    setHasLiked(false);
    setHasDisliked(false);
  }, [activeVideoKey, currentBulletin.initialLikes]);

  // Load timeline chapters for the selected video
  useEffect(() => {
    let isMounted = true;

    if (currentBulletin.timelineUrl) {
      setLoadingTimeline(true);
      fetch(currentBulletin.timelineUrl)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => {
          if (isMounted) {
            setTimeline(Array.isArray(data) ? data : []);
            setLoadingTimeline(false);
          }
        })
        .catch((err) => {
          console.warn("Could not load timeline JSON from Supabase CDN:", err);
          if (isMounted) {
            setTimeline(currentBulletin.fallbackChapters || []);
            setLoadingTimeline(false);
          }
        });
    } else if (currentBulletin.fallbackChapters) {
      setTimeline(currentBulletin.fallbackChapters);
      setLoadingTimeline(false);
    } else {
      setTimeline([]);
      setLoadingTimeline(false);
    }

    return () => {
      isMounted = false;
    };
  }, [activeVideoKey, currentBulletin.timelineUrl]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const handleVideoSelect = (videoKey) => {
    if (videoKey === activeVideoKey) {
      if (theaterStageRef.current) {
        theaterStageRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }
    setActiveVideoKey(videoKey);
    setCurrentPlayTime(0);
    setActiveChapterIndex(null);
    if (videoRef.current) {
      videoRef.current.load();
      videoRef.current.play().catch(() => {});
    }
    if (theaterStageRef.current) {
      theaterStageRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleLikeToggle = () => {
    if (hasLiked) {
      setHasLiked(false);
      setLikesCount((prev) => prev - 1);
    } else {
      setHasLiked(true);
      setLikesCount((prev) => prev + 1);
      if (hasDisliked) setHasDisliked(false);
    }
  };

  const handleDislikeToggle = () => {
    if (hasDisliked) {
      setHasDisliked(false);
    } else {
      setHasDisliked(true);
      if (hasLiked) {
        setHasLiked(false);
        setLikesCount((prev) => prev - 1);
      }
    }
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      showToast("Link copied to clipboard!");
    } else {
      showToast("Link ready to share!");
    }
  };

  const handleSaveToggle = () => {
    setIsSaved((prev) => !prev);
    showToast(isSaved ? "Removed from Saved Broadcasts" : "Saved to your library!");
  };

  const handleSubscribeToggle = () => {
    setIsSubscribed((prev) => !prev);
    showToast(isSubscribed ? "Unsubscribed from Elinity Intelligence" : "Subscribed with notifications!");
  };

  const handleSeek = (startTime) => {
    if (videoRef.current && startTime != null) {
      videoRef.current.currentTime = startTime;
      videoRef.current.play().catch(() => {});
      if (theaterStageRef.current) {
        theaterStageRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const time = videoRef.current.currentTime;
    setCurrentPlayTime(time);

    if (timeline && timeline.length > 0) {
      const idx = timeline.findIndex(
        (item) => time >= (item.start_time || 0) && time < (item.end_time || 999999)
      );
      if (idx !== -1 && idx !== activeChapterIndex) {
        setActiveChapterIndex(idx);
      }
    }
  };

  const handleAddComment = (e) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;

    const newComment = {
      id: `c_${Date.now()}`,
      author: "You",
      handle: "@current_user",
      avatarBg: "#e50914",
      avatarText: "Y",
      timeAgo: "Just now",
      content: newCommentText.trim(),
      likes: 0,
      isLiked: false,
    };

    setComments([newComment, ...comments]);
    setNewCommentText("");
    setIsCommenting(false);
    showToast("Comment posted!");
  };

  const toggleCommentLike = (commentId) => {
    setComments((prev) =>
      prev.map((c) => {
        if (c.id === commentId) {
          return {
            ...c,
            isLiked: !c.isLiked,
            likes: c.isLiked ? c.likes - 1 : c.likes + 1,
          };
        }
        return c;
      })
    );
  };

  // Convert catalog to ordered list (LATEST NEWS FIRST)
  const allVideoList = Object.values(videosCatalog);

  // Filter based on active Sidebar category + Filter chip + Search query
  const effectiveCategory = activeSidebarNav !== "all" ? activeSidebarNav : activeFilterChip;

  const filteredVideos = allVideoList.filter((v) => {
    // Category check
    let matchesCategory = true;
    if (effectiveCategory === "top25") {
      matchesCategory = v.categoryKey === "top25";
    } else if (effectiveCategory === "trending") {
      matchesCategory = v.categoryKey === "trending";
    } else if (effectiveCategory === "shorts" || effectiveCategory === "spotlight") {
      matchesCategory = v.categoryKey === "shorts" || v.categoryKey === "spotlight";
    } else if (effectiveCategory === "latest") {
      matchesCategory = v.id.includes("latest") || v.publishedAgo?.includes("Today");
    }

    // Search query check
    let matchesSearch = true;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      matchesSearch =
        v.title.toLowerCase().includes(q) ||
        v.subtitle.toLowerCase().includes(q) ||
        v.summary.toLowerCase().includes(q);
    }

    return matchesCategory && matchesSearch;
  });

  const storiesOnly = timeline.filter((item) => item.segment && !item.segment.includes("OUTRO"));

  return (
    <div className={`yt-root-app ${isSidebarOpen ? "sidebar-expanded" : "sidebar-collapsed"}`}>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="yt-toast-notification" role="status">
          <Check size={16} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ============================================================== */}
      {/* 1. YOUTUBE TOP NAVBAR                                          */}
      {/* ============================================================== */}
      <header className="yt-navbar">
        <div className="yt-nav-left">
          <button
            type="button"
            className="yt-icon-btn yt-hamburger"
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            aria-label="Toggle sidebar"
            title="Toggle sidebar"
          >
            <Menu size={20} />
          </button>

          <div
            className="yt-brand-logo-btn"
            onClick={() => {
              setActiveSidebarNav("all");
              setActiveFilterChip("all");
            }}
            role="button"
            tabIndex={0}
          >
            <div className="yt-logo-badge">
              <Play size={13} fill="white" color="white" />
            </div>
            <div className="yt-brand-name-group">
              <span className="yt-brand-title">Elinity</span>
              <span className="yt-brand-badge">Broadcast</span>
            </div>
            <span className="yt-country-tag">IN</span>
          </div>
        </div>

        {/* YouTube Center Search Bar */}
        <div className="yt-nav-center">
          <div className="yt-search-box">
            <input
              type="text"
              placeholder="Search news broadcasts, headlines, topics..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="yt-search-input"
            />
            <button type="button" className="yt-search-btn" title="Search">
              <Search size={18} />
            </button>
          </div>
        </div>

        {/* YouTube Right Navigation Actions */}
        <div className="yt-nav-right">
          <div className="yt-live-chip">
            <span className="yt-live-pulse-dot" />
            <span>LIVE</span>
          </div>

          <button type="button" className="yt-icon-btn" title="Notifications">
            <Bell size={20} />
            <span className="yt-notification-dot">3</span>
          </button>

          <div className="yt-profile-avatar" title="Elinity Intelligence Desk">
            <span>E</span>
          </div>
        </div>
      </header>

      {/* ============================================================== */}
      {/* 2. BODY LAYOUT: SIDEBAR + MAIN CONTENT                         */}
      {/* ============================================================== */}
      <div className="yt-body-layout">
        {/* ============================================================== */}
        {/* YOUTUBE LEFT SIDEBAR                                           */}
        {/* ============================================================== */}
        <aside className={`yt-sidebar ${isSidebarOpen ? "open" : "collapsed"}`}>
          <div className="yt-sidebar-inner">
            {/* Primary Section */}
            <div className="yt-sidebar-group">
              <button
                type="button"
                className={`yt-side-item ${activeSidebarNav === "all" ? "active" : ""}`}
                onClick={() => {
                  setActiveSidebarNav("all");
                  setActiveFilterChip("all");
                }}
              >
                <Home size={19} />
                <span className="yt-side-label">All Broadcasts</span>
                <span className="yt-side-count">{allVideoList.length}</span>
              </button>

              <button
                type="button"
                className={`yt-side-item ${activeSidebarNav === "top25" ? "active" : ""}`}
                onClick={() => {
                  setActiveSidebarNav("top25");
                  setActiveFilterChip("top25");
                }}
              >
                <Radio size={19} />
                <span className="yt-side-label">Top 25 Headlines</span>
                <span className="yt-side-tag-pill">25</span>
              </button>

              <button
                type="button"
                className={`yt-side-item ${activeSidebarNav === "trending" ? "active" : ""}`}
                onClick={() => {
                  setActiveSidebarNav("trending");
                  setActiveFilterChip("trending");
                }}
              >
                <Flame size={19} />
                <span className="yt-side-label">Trending Stories</span>
                <span className="yt-side-tag-pill trend">Live</span>
              </button>

              <button
                type="button"
                className={`yt-side-item ${activeSidebarNav === "shorts" ? "active" : ""}`}
                onClick={() => {
                  setActiveSidebarNav("shorts");
                  setActiveFilterChip("shorts");
                }}
              >
                <Sparkles size={19} />
                <span className="yt-side-label">60-Sec Shorts</span>
                <span className="yt-side-tag-pill shorts">60s</span>
              </button>
            </div>

            <div className="yt-side-divider" />

            {/* Editions & Desks */}
            <div className="yt-sidebar-group">
              <h4 className="yt-side-group-heading">Broadcast Editions</h4>

              <button
                type="button"
                className="yt-side-item"
                onClick={() => handleVideoSelect("top25_latest")}
              >
                <Zap size={18} />
                <span className="yt-side-label">Latest Evening Bulletin</span>
              </button>

              <button
                type="button"
                className="yt-side-item"
                onClick={() => handleVideoSelect("top25_headlines_2026-11-28_10-44AM")}
              >
                <Sun size={18} />
                <span className="yt-side-label">Morning Edition (10:44 AM)</span>
              </button>

              <button
                type="button"
                className="yt-side-item"
                onClick={() => handleVideoSelect("top25_headlines_2026-11-28_07-41AM")}
              >
                <Moon size={18} />
                <span className="yt-side-label">Dawn Edition (07:41 AM)</span>
              </button>

              <button
                type="button"
                className="yt-side-item"
                onClick={() => handleVideoSelect("short_artificial_intelligence_can_t_2026-11-28_08-30AM")}
              >
                <FileText size={18} />
                <span className="yt-side-label">Investigative Dossier #2062</span>
              </button>
            </div>

            <div className="yt-side-divider" />

            {/* Verified Sources / Subscriptions */}
            <div className="yt-sidebar-group">
              <h4 className="yt-side-group-heading">Verified Feeds</h4>
              <div className="yt-side-feed-item">
                <span className="yt-feed-dot un" />
                <span className="yt-side-label">UN News Wire</span>
              </div>
              <div className="yt-side-feed-item">
                <span className="yt-feed-dot diplomat" />
                <span className="yt-side-label">The Diplomat Desk</span>
              </div>
              <div className="yt-side-feed-item">
                <span className="yt-feed-dot silicon" />
                <span className="yt-side-label">Semiconductor Index</span>
              </div>
              <div className="yt-side-feed-item">
                <span className="yt-feed-dot neon" />
                <span className="yt-side-label">Neon Trends Cluster</span>
              </div>
            </div>

            <div className="yt-side-divider" />

            <div className="yt-side-footer-meta">
              <p>© {new Date().getFullYear()} Elinity Intelligence Network.</p>
              <p>Multi-Agent AI News Broadcast Platform.</p>
            </div>
          </div>
        </aside>

        {/* ============================================================== */}
        {/* MAIN YOUTUBE VIEWPORT CONTENT                                 */}
        {/* ============================================================== */}
        <main className="yt-main-content">
          {/* YouTube Category Filter Chips */}
          <div className="yt-chip-bar-row">
            <button
              type="button"
              className={`yt-filter-chip ${activeFilterChip === "all" ? "active" : ""}`}
              onClick={() => {
                setActiveFilterChip("all");
                setActiveSidebarNav("all");
              }}
            >
              All Broadcasts ({allVideoList.length})
            </button>

            <button
              type="button"
              className={`yt-filter-chip ${activeFilterChip === "latest" ? "active" : ""}`}
              onClick={() => setActiveFilterChip("latest")}
            >
              <span className="chip-live-icon">🔴</span> Latest News First
            </button>

            <button
              type="button"
              className={`yt-filter-chip ${activeFilterChip === "top25" ? "active" : ""}`}
              onClick={() => {
                setActiveFilterChip("top25");
                setActiveSidebarNav("top25");
              }}
            >
              <Radio size={13} /> Top 25 Headlines
            </button>

            <button
              type="button"
              className={`yt-filter-chip ${activeFilterChip === "trending" ? "active" : ""}`}
              onClick={() => {
                setActiveFilterChip("trending");
                setActiveSidebarNav("trending");
              }}
            >
              <Flame size={13} /> Trending News
            </button>

            <button
              type="button"
              className={`yt-filter-chip ${activeFilterChip === "shorts" ? "active" : ""}`}
              onClick={() => {
                setActiveFilterChip("shorts");
                setActiveSidebarNav("shorts");
              }}
            >
              <Sparkles size={13} /> 60-Sec Shorts
            </button>
          </div>

          {/* ============================================================== */}
          {/* THEATER VIDEO PLAYER STAGE (NOW WATCHING)                      */}
          {/* ============================================================== */}
          <section className="yt-theater-stage" ref={theaterStageRef} aria-label="Broadcast Player">
            <div className="yt-player-aspect">
              <video
                ref={videoRef}
                key={currentBulletin.videoUrl}
                className="yt-main-video"
                controls
                playsInline
                preload="metadata"
                poster={currentBulletin.thumbnailUrl || `/broadcast/thumbnails/${currentBulletin.id}.jpg`}
                onTimeUpdate={handleTimeUpdate}
              >
                <source src={currentBulletin.videoUrl} type="video/mp4" />
                Your browser does not support high-definition HTML5 video playback.
              </video>
            </div>

            {/* Video Details Header */}
            <div className="yt-video-meta-box">
              <div className="yt-video-tags-row">
                <span className="yt-tag-pill">{currentBulletin.badge}</span>
                <span className="yt-tag-hd">1080p 24fps HD</span>
                <span className="yt-tag-time">{currentBulletin.duration || "10:14"}</span>
              </div>

              <h2 className="yt-video-title-heading">{currentBulletin.title}</h2>

              {/* YouTube Channel Row & Action Buttons */}
              <div className="yt-channel-action-bar">
                {/* Channel Byline (Left) */}
                <div className="yt-channel-left-col">
                  <div className="yt-channel-avatar-icon">
                    <span>E</span>
                  </div>
                  <div className="yt-channel-text-group">
                    <div className="yt-channel-title-check">
                      <span className="yt-channel-bold-name">Elinity Intelligence</span>
                      <CheckCircle2 size={14} className="yt-channel-check" />
                    </div>
                    <span className="yt-subscriber-count">24.8K subscribers</span>
                  </div>

                  <button
                    type="button"
                    className={`yt-subscribe-btn ${isSubscribed ? "subscribed" : ""}`}
                    onClick={handleSubscribeToggle}
                  >
                    {isSubscribed ? (
                      <>
                        <Check size={14} />
                        <span>Subscribed</span>
                      </>
                    ) : (
                      <span>Subscribe</span>
                    )}
                  </button>
                </div>

                {/* YouTube Action Buttons: Like, Dislike, Share, Save (Right) */}
                <div className="yt-actions-right-col">
                  {/* Like & Dislike Pill */}
                  <div className="yt-like-dislike-pill">
                    <button
                      type="button"
                      className={`yt-like-btn ${hasLiked ? "active" : ""}`}
                      onClick={handleLikeToggle}
                      title="I like this broadcast"
                    >
                      <ThumbsUp size={16} fill={hasLiked ? "currentColor" : "none"} />
                      <span>{likesCount.toLocaleString()}</span>
                    </button>
                    <div className="yt-btn-divider" />
                    <button
                      type="button"
                      className={`yt-dislike-btn ${hasDisliked ? "active" : ""}`}
                      onClick={handleDislikeToggle}
                      title="Dislike"
                    >
                      <ThumbsDown size={16} fill={hasDisliked ? "currentColor" : "none"} />
                    </button>
                  </div>

                  {/* Share Button */}
                  <button
                    type="button"
                    className="yt-action-pill-btn"
                    onClick={handleShare}
                    title="Share this broadcast"
                  >
                    <Share2 size={16} />
                    <span>Share</span>
                  </button>

                  {/* Save / Bookmark Button */}
                  <button
                    type="button"
                    className={`yt-action-pill-btn ${isSaved ? "active" : ""}`}
                    onClick={handleSaveToggle}
                    title="Save to library"
                  >
                    <Bookmark size={16} fill={isSaved ? "currentColor" : "none"} />
                    <span>{isSaved ? "Saved" : "Save"}</span>
                  </button>

                  {currentBulletin.reportUrl && (
                    <a
                      href={currentBulletin.reportUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="yt-action-pill-btn dossier"
                      title="Open full dossier report"
                    >
                      <FileText size={15} />
                      <span>Dossier</span>
                    </a>
                  )}
                </div>
              </div>

              {/* YouTube Description Box */}
              <div className="yt-description-box">
                <div className="yt-desc-header">
                  <strong>{currentBulletin.views || "24.5K views"}</strong>
                  <span className="yt-dot-sep">•</span>
                  <strong>{currentBulletin.publishedAgo || currentBulletin.publishedAt}</strong>
                  <span className="yt-dot-sep">•</span>
                  <span className="yt-desc-tags">#ElinityNews #AIIntelligence #Broadcast</span>
                </div>
                <p className="yt-desc-content">{currentBulletin.summary}</p>
                <div className="yt-desc-footer">
                  <span>Engine: {currentBulletin.audioEngine}</span>
                  <span className="yt-dot-sep">•</span>
                  <span>Audio Language: en-IN</span>
                  <span className="yt-dot-sep">•</span>
                  <span>On-Screen Citations & QR Verification</span>
                </div>
              </div>
            </div>

            {/* Interactive Story Timeline Chapters (YouTube Video Chapters) */}
            <div className="yt-chapters-container">
              <div className="yt-chapters-heading-row">
                <div className="yt-chapters-title-left">
                  <Layers size={17} color="#e50914" />
                  <h4>Interactive Story Chapters & Source Links</h4>
                </div>
                <span className="yt-chapters-badge">
                  {storiesOnly.length ? `${storiesOnly.length} Verified Segments` : "Continuous Broadcast"}
                </span>
              </div>

              {loadingTimeline ? (
                <div className="yt-chapters-state">
                  <div className="yt-loader-spinner" />
                  <span>Loading broadcast chapters from Supabase CDN...</span>
                </div>
              ) : storiesOnly.length === 0 ? (
                <div className="yt-chapters-state">
                  <span>This broadcast plays continuously without segmented chapter markers.</span>
                </div>
              ) : (
                <div className="yt-chapters-scroll-grid">
                  {storiesOnly.map((item, idx) => {
                    const isCurrent = idx === activeChapterIndex;
                    const isIntro = item.segment === "INTRO";
                    const storyNum = item.index ? `#${String(item.index).padStart(2, "0")}` : item.segment;

                    return (
                      <div
                        key={`${item.segment}-${idx}`}
                        className={`yt-timeline-chapter-card ${isCurrent ? "playing" : ""}`}
                      >
                        <div className="yt-chap-top-row">
                          <span className={`yt-chap-num ${isIntro ? "intro" : ""}`}>{storyNum}</span>
                          {item.category && <span className="yt-chap-category">{item.category}</span>}
                          <button
                            type="button"
                            className="yt-chap-time-btn"
                            onClick={() => handleSeek(item.start_time)}
                            title={`Jump to ${formatTime(item.start_time)}`}
                          >
                            <Play size={10} fill="currentColor" />
                            <span>{formatTime(item.start_time)}</span>
                          </button>
                        </div>

                        <h5 className="yt-chap-title">{item.title}</h5>

                        {item.source && (
                          <div className="yt-chap-foot-row">
                            <span className="yt-chap-source">Source: {item.source}</span>
                            {item.link ? (
                              <a
                                href={item.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="yt-chap-ext-link"
                                title="Open verified article in new tab"
                              >
                                <span>Read Article</span>
                                <ExternalLink size={11} />
                              </a>
                            ) : null}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ============================================================== */}
            {/* YOUTUBE COMMENTS SECTION                                       */}
            {/* ============================================================== */}
            <div className="yt-comments-section">
              <div className="yt-comments-header">
                <h3>{comments.length} Comments</h3>
                <div className="yt-comments-sort">
                  <button type="button" className="yt-sort-btn">
                    <span>Sort by: Top comments</span>
                    <ChevronDown size={14} />
                  </button>
                </div>
              </div>

              {/* Add Comment Input Row */}
              <form className="yt-add-comment-box" onSubmit={handleAddComment}>
                <div className="yt-comment-avatar current">
                  <span>Y</span>
                </div>
                <div className="yt-comment-input-wrap">
                  <input
                    type="text"
                    placeholder="Add a comment to this broadcast..."
                    value={newCommentText}
                    onChange={(e) => {
                      setNewCommentText(e.target.value);
                      setIsCommenting(true);
                    }}
                    onFocus={() => setIsCommenting(true)}
                    className="yt-comment-input"
                  />
                  {isCommenting && (
                    <div className="yt-comment-actions-row">
                      <button
                        type="button"
                        className="yt-comment-cancel-btn"
                        onClick={() => {
                          setNewCommentText("");
                          setIsCommenting(false);
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={!newCommentText.trim()}
                        className="yt-comment-submit-btn"
                      >
                        Comment
                      </button>
                    </div>
                  )}
                </div>
              </form>

              {/* Comments List */}
              <div className="yt-comments-list">
                {comments.map((c) => (
                  <div key={c.id} className="yt-comment-item">
                    <div
                      className="yt-comment-avatar"
                      style={{ background: c.avatarBg || "#e50914" }}
                    >
                      <span>{c.avatarText || c.author[0]}</span>
                    </div>

                    <div className="yt-comment-body">
                      <div className="yt-comment-author-row">
                        <span className="yt-comment-author-name">{c.author}</span>
                        <span className="yt-comment-handle">{c.handle}</span>
                        <span className="yt-comment-time">{c.timeAgo}</span>
                      </div>

                      <p className="yt-comment-text">{c.content}</p>

                      <div className="yt-comment-interact-row">
                        <button
                          type="button"
                          className={`yt-comment-like-btn ${c.isLiked ? "liked" : ""}`}
                          onClick={() => toggleCommentLike(c.id)}
                        >
                          <ThumbsUp size={13} fill={c.isLiked ? "currentColor" : "none"} />
                          <span>{c.likes > 0 ? c.likes : ""}</span>
                        </button>
                        <button type="button" className="yt-comment-dislike-btn">
                          <ThumbsDown size={13} />
                        </button>
                        <button type="button" className="yt-comment-reply-btn">
                          Reply
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ============================================================== */}
          {/* YOUTUBE HOMEPAGE VIDEO CARDS GRID (LATEST NEWS FIRST)          */}
          {/* ============================================================== */}
          <section className="yt-video-feed-section" aria-label="Broadcast Library Feed">
            <div className="yt-feed-section-header">
              <div className="yt-feed-heading-left">
                <Radio size={20} color="#e50914" />
                <h3 className="yt-feed-title">Latest Video Broadcasts</h3>
                <span className="yt-feed-pill-badge">{filteredVideos.length} Videos</span>
              </div>
              <span className="yt-feed-sort-hint">⚡ Latest News Appears First</span>
            </div>

            <div className="yt-cards-grid">
              {filteredVideos.map((v, index) => {
                const isPlaying = v.id === activeVideoKey;
                const isFirst = index === 0;

                return (
                  <article
                    key={v.id}
                    className={`yt-video-card-item ${isPlaying ? "watching-active" : ""}`}
                    onClick={() => handleVideoSelect(v.id)}
                  >
                    {/* 16:9 Thumbnail Area */}
                    <div className="yt-card-thumb-container">
                      <img
                        src={v.thumbnailUrl || `/broadcast/thumbnails/${v.id}.jpg`}
                        alt={v.title}
                        className="yt-thumb-photo"
                        loading="lazy"
                        onError={(e) => {
                          e.target.style.display = "none";
                        }}
                      />
                      <div className="yt-thumb-fallback-bg">
                        <Tv size={32} strokeWidth={1.5} color="rgba(255,255,255,0.3)" />
                      </div>

                      {/* Top Badges on Thumbnail */}
                      <div className="yt-thumb-top-badges">
                        {isFirst ? (
                          <span className="yt-pill-red-badge">🔴 LATEST</span>
                        ) : (
                          <span className="yt-pill-dark-badge">{v.badge}</span>
                        )}
                      </div>

                      {/* Duration Badge Bottom Right */}
                      <div className="yt-thumb-duration-pill">{v.duration || "10:00"}</div>

                      {/* Hover Overlay with Red Play Button */}
                      <div className="yt-thumb-hover-overlay">
                        <div className="yt-hover-play-circle">
                          <Play size={22} fill="white" color="white" />
                        </div>
                      </div>
                    </div>

                    {/* YouTube Metadata Row */}
                    <div className="yt-card-info-row">
                      <div className="yt-card-avatar-circle">
                        <span>E</span>
                      </div>

                      <div className="yt-card-text-col">
                        <h4 className="yt-card-headline" title={v.title}>
                          {v.title}
                        </h4>

                        <div className="yt-card-channel-byline">
                          <span>Elinity News Network</span>
                          <CheckCircle2 size={12} className="yt-card-verified-icon" />
                        </div>

                        <div className="yt-card-metrics-row">
                          <span>{v.views || v.coverageBadge}</span>
                          <span className="yt-sep-bullet">•</span>
                          <span>{v.publishedAgo || v.publishedAt}</span>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
