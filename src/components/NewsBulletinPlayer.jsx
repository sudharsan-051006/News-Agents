import React, { useState, useRef, useEffect } from "react";
import {
  Radio,
  Flame,
  Sparkles,
  Clock,
  Layers,
  ExternalLink,
  Play,
  CheckCircle2,
  Tv,
  FileText,
  Compass,
  ArrowUpRight,
  Archive,
  ChevronDown,
  Calendar,
  Volume2,
  Share2,
  Maximize2,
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
      "Our flagship automated evening bulletin synthesizing 25 verified international and national headlines across geopolitics, regional conflicts, international trade agreements, and domestic affairs. Curated from official feeds including UN News, The Diplomat, and global newsrooms, each segment features fact-checked reporting, scannable QR verification, and on-screen sources.",
    coverageBadge: "25 Verified Headlines",
    duration: "10:14",
    views: "25 Verified Headlines",
    publishedAgo: "Just Now • Live",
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
    views: "10 Trending Topics",
    publishedAgo: "Just Now • Live",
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
    views: "25 Verified Headlines",
    publishedAgo: "Today, 04:27 PM",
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
    views: "10 Trending Topics",
    publishedAgo: "Today, 04:32 PM",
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
    views: "25 Verified Headlines",
    publishedAgo: "Today, 10:44 AM",
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Nov 28 • 10:44 AM IST",
    publishedAt: "Nov 28, 10:44 AM",
  },
  spotlight_ai: {
    id: "short_artificial_intelligence_can_t_2026-11-28_08-30AM",
    categoryKey: "spotlight",
    label: "AI Spotlight (60s)",
    badge: "60-SEC SPOTLIGHT",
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
    views: "4 Incident Segments",
    publishedAgo: "Today, 08:30 AM",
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
    categoryKey: "spotlight",
    label: "Arabic AI (60s)",
    badge: "60-SEC SPOTLIGHT",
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
    views: "4 Incident Segments",
    publishedAgo: "Today, 08:25 AM",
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
    views: "25 Verified Headlines",
    publishedAgo: "Today, 07:41 AM",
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
    views: "5 Core Headlines",
    publishedAgo: "Latest Executive",
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Express Snapshot",
    publishedAt: "Executive Edition",
  },
};

function formatTime(seconds) {
  if (isNaN(seconds) || seconds == null) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function NewsBulletinPlayer() {
  const [videosCatalog, setVideosCatalog] = useState(SUPABASE_VIDEOS);
  const [activeVideoKey, setActiveVideoKey] = useState("top25_latest");
  const [activeCategory, setActiveCategory] = useState("all");
  const [timeline, setTimeline] = useState([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);
  const [isSyncingManifest, setIsSyncingManifest] = useState(false);
  const [currentPlayTime, setCurrentPlayTime] = useState(0);
  const [activeChapterIndex, setActiveChapterIndex] = useState(null);
  const videoRef = useRef(null);
  const playerContainerRef = useRef(null);

  // Dynamically load the live broadcast_manifest.json from Supabase Storage CDN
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

  const handleVideoSelect = (videoKey) => {
    if (videoKey === activeVideoKey) {
      // Just scroll to player if already active
      if (playerContainerRef.current) {
        playerContainerRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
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
    if (playerContainerRef.current) {
      playerContainerRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleSeek = (startTime) => {
    if (videoRef.current && startTime != null) {
      videoRef.current.currentTime = startTime;
      videoRef.current.play().catch(() => {});
      if (playerContainerRef.current) {
        playerContainerRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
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

  // Convert catalog to ordered list (LATEST NEWS STRICTLY FIRST)
  const allVideoList = Object.values(videosCatalog);

  // Filter based on active category
  const filteredVideos =
    activeCategory === "all"
      ? allVideoList
      : activeCategory === "latest"
      ? allVideoList.filter((v) => v.id.includes("latest") || v.publishedAgo?.includes("Today"))
      : allVideoList.filter(
          (v) =>
            v.categoryKey === activeCategory ||
            (activeCategory === "spotlight" && (v.categoryKey === "spotlight" || v.categoryKey === "shorts"))
        );

  const storiesOnly = timeline.filter((item) => item.segment && !item.segment.includes("OUTRO"));

  return (
    <div className="yt-broadcast-container" ref={playerContainerRef}>
      {/* ============================================================== */}
      {/* 1. YOUTUBE HOMEPAGE HEADER & CATEGORY CHIP BAR                 */}
      {/* ============================================================== */}
      <div className="yt-header-section">
        <div className="yt-channel-banner">
          <div className="yt-channel-meta-left">
            <div className="yt-channel-avatar-main">
              <span className="yt-avatar-bars">
                <span></span>
                <span></span>
                <span></span>
              </span>
            </div>
            <div className="yt-channel-info-text">
              <div className="yt-channel-title-row">
                <h1 className="yt-channel-name-header">Elinity Broadcast Network</h1>
                <CheckCircle2 size={16} className="yt-verified-badge" />
                <span className="yt-live-pulse-badge">
                  <span className="yt-live-dot" /> LIVE
                </span>
              </div>
              <p className="yt-channel-stats-row">
                <span>@elinity-broadcast</span>
                <span className="yt-stat-dot">•</span>
                <span>24/7 AI-Synthesized Intelligence</span>
                <span className="yt-stat-dot">•</span>
                <span className="yt-sync-status">
                  {isSyncingManifest ? "Syncing Supabase..." : `${allVideoList.length} Broadcast Editions Available`}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* YouTube Horizontal Filter Chip Bar */}
        <div className="yt-chip-bar" role="tablist" aria-label="Broadcast Categories">
          <button
            type="button"
            className={`yt-chip-pill ${activeCategory === "all" ? "active" : ""}`}
            onClick={() => setActiveCategory("all")}
          >
            <span>All Broadcasts ({allVideoList.length})</span>
          </button>

          <button
            type="button"
            className={`yt-chip-pill ${activeCategory === "latest" ? "active" : ""}`}
            onClick={() => setActiveCategory("latest")}
          >
            <span className="yt-chip-icon">🔴</span>
            <span>Latest News First</span>
          </button>

          <button
            type="button"
            className={`yt-chip-pill ${activeCategory === "top25" ? "active" : ""}`}
            onClick={() => setActiveCategory("top25")}
          >
            <Radio size={13} />
            <span>Top 25 Daily News</span>
          </button>

          <button
            type="button"
            className={`yt-chip-pill ${activeCategory === "trending" ? "active" : ""}`}
            onClick={() => setActiveCategory("trending")}
          >
            <Flame size={13} />
            <span>Trending Stories</span>
          </button>

          <button
            type="button"
            className={`yt-chip-pill ${activeCategory === "spotlight" ? "active" : ""}`}
            onClick={() => setActiveCategory("spotlight")}
          >
            <Sparkles size={13} />
            <span>60s Incident Shorts</span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. MAIN THEATER VIDEO PLAYER STAGE (NOW PLAYING)               */}
      {/* ============================================================== */}
      <section className="yt-theater-stage" aria-label="Broadcast Video Player">
        <div className="yt-player-wrapper">
          <video
            ref={videoRef}
            key={currentBulletin.videoUrl}
            className="yt-html5-video"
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

        {/* Video Information Header */}
        <div className="yt-video-info-box">
          <div className="yt-video-headline-row">
            <div className="yt-badge-tag-wrap">
              <span className="yt-edition-badge">{currentBulletin.badge}</span>
              <span className="yt-resolution-badge">1080p 24fps HD</span>
            </div>
            <h2 className="yt-video-main-title">{currentBulletin.title}</h2>
            <p className="yt-video-main-subtitle">{currentBulletin.subtitle}</p>
          </div>

          {/* YouTube Channel Byline & Action Bar */}
          <div className="yt-byline-bar">
            <div className="yt-byline-left">
              <div className="yt-avatar-circle">
                <span className="yt-avatar-letter">E</span>
              </div>
              <div className="yt-channel-labels">
                <div className="yt-channel-verified-name">
                  <span>Elinity Intelligence</span>
                  <CheckCircle2 size={13} className="yt-verified-check" />
                </div>
                <span className="yt-sub-count">{currentBulletin.coverageBadge}</span>
              </div>
            </div>

            <div className="yt-byline-right">
              <div className="yt-info-pill">
                <Clock size={14} />
                <span>{currentBulletin.publishedAgo || currentBulletin.publishedAt}</span>
              </div>
              <div className="yt-info-pill">
                <Volume2 size={14} />
                <span>Neural Audio (en-IN)</span>
              </div>
              {currentBulletin.reportUrl && (
                <a
                  href={currentBulletin.reportUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="yt-dossier-btn"
                  title="Open verified investigative dossier"
                >
                  <FileText size={14} />
                  <span>Dossier #2062</span>
                  <ArrowUpRight size={12} />
                </a>
              )}
            </div>
          </div>

          {/* Synopsis Description Card */}
          <div className="yt-synopsis-card">
            <p className="yt-synopsis-text">{currentBulletin.summary}</p>
          </div>
        </div>

        {/* Interactive Chapters Index (YouTube-style Video Chapters) */}
        <div className="yt-chapters-section">
          <div className="yt-chapters-header">
            <div className="yt-chapters-title">
              <Layers size={16} color="#e50914" />
              <h3>Interactive Story Timeline & Source Citations</h3>
            </div>
            <span className="yt-chapters-count">
              {storiesOnly.length ? `${storiesOnly.length} Verified Segments` : "Continuous Broadcast"}
            </span>
          </div>

          {loadingTimeline ? (
            <div className="yt-chapters-loading">
              <div className="yt-spinner" />
              <span>Loading broadcast story index from Supabase CDN...</span>
            </div>
          ) : storiesOnly.length === 0 ? (
            <div className="yt-chapters-empty">
              <span>This broadcast edition plays continuously without segmented chapter markers.</span>
            </div>
          ) : (
            <div className="yt-chapters-grid">
              {storiesOnly.map((item, idx) => {
                const isCurrent = idx === activeChapterIndex;
                const isIntro = item.segment === "INTRO";
                const storyNum = item.index ? `#${String(item.index).padStart(2, "0")}` : item.segment;

                return (
                  <div
                    key={`${item.segment}-${idx}`}
                    className={`yt-chapter-card ${isCurrent ? "is-playing" : ""}`}
                  >
                    <div className="yt-chapter-top">
                      <div className="yt-chapter-badge-wrap">
                        <span className={`yt-chapter-num ${isIntro ? "intro" : ""}`}>{storyNum}</span>
                        {item.category && <span className="yt-chapter-cat">{item.category}</span>}
                      </div>

                      <button
                        type="button"
                        className="yt-jump-btn"
                        onClick={() => handleSeek(item.start_time)}
                        title={`Jump to ${formatTime(item.start_time)}`}
                      >
                        <Play size={10} fill="currentColor" />
                        <span>{formatTime(item.start_time)}</span>
                      </button>
                    </div>

                    <h5 className="yt-chapter-story-title">{item.title}</h5>

                    {item.source && (
                      <div className="yt-chapter-source-row">
                        <span className="yt-source-text">Source: {item.source}</span>
                        {item.link ? (
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="yt-source-link"
                            title="Read original verified article"
                          >
                            <span>Read</span>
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
      </section>

      {/* ============================================================== */}
      {/* 3. YOUTUBE VIDEO HOMEPAGE GRID (LATEST NEWS FIRST)              */}
      {/* ============================================================== */}
      <section className="yt-homepage-feed" aria-label="Broadcast Editions Gallery">
        <div className="yt-feed-header-bar">
          <div className="yt-feed-title-left">
            <Radio size={20} color="#e50914" />
            <h3 className="yt-feed-heading">Latest Video Broadcasts</h3>
            <span className="yt-feed-count-pill">{filteredVideos.length} Videos</span>
          </div>
          <div className="yt-feed-hint">
            <span>⚡ Latest News Appears First</span>
          </div>
        </div>

        {/* 16:9 YouTube Video Card Grid */}
        <div className="yt-video-grid">
          {filteredVideos.map((v, index) => {
            const isPlaying = v.id === activeVideoKey;
            const isFirst = index === 0;

            return (
              <article
                key={v.id}
                className={`yt-card ${isPlaying ? "active-watching" : ""}`}
                onClick={() => handleVideoSelect(v.id)}
              >
                {/* 16:9 Video Thumbnail Area */}
                <div className="yt-card-thumbnail">
                  <img
                    src={v.thumbnailUrl || `/broadcast/thumbnails/${v.id}.jpg`}
                    alt={v.title}
                    className="yt-thumb-image"
                    loading="lazy"
                    onError={(e) => {
                      // Fallback gradient poster if thumbnail is unavailable
                      e.target.style.display = "none";
                    }}
                  />
                  <div className="yt-thumb-placeholder">
                    <Tv size={32} strokeWidth={1.5} color="rgba(255,255,255,0.4)" />
                  </div>

                  {/* Badges on Thumbnail */}
                  <div className="yt-thumb-badge-top">
                    {isFirst ? (
                      <span className="badge-new-latest">🔴 LATEST</span>
                    ) : (
                      <span className="badge-tag">{v.badge}</span>
                    )}
                  </div>

                  <div className="yt-thumb-duration">{v.duration || "10:00"}</div>

                  {/* Play Overlay on Hover */}
                  <div className="yt-hover-overlay">
                    <div className="yt-play-button-icon">
                      <Play size={22} fill="white" color="white" />
                    </div>
                  </div>
                </div>

                {/* Video Metadata Below Thumbnail (Classic YouTube Layout) */}
                <div className="yt-card-details">
                  <div className="yt-card-avatar" aria-hidden="true">
                    <span className="yt-card-avatar-e">E</span>
                  </div>

                  <div className="yt-card-meta">
                    <h4 className="yt-card-title" title={v.title}>
                      {v.title}
                    </h4>

                    <div className="yt-card-channel-row">
                      <span className="yt-card-channel-name">Elinity News Network</span>
                      <CheckCircle2 size={12} className="yt-card-verified" />
                    </div>

                    <div className="yt-card-stats-row">
                      <span>{v.views || v.coverageBadge}</span>
                      <span className="yt-stat-bullet">•</span>
                      <span>{v.publishedAgo || v.publishedAt}</span>
                    </div>

                    <div className="yt-card-action-row">
                      <button
                        type="button"
                        className={`yt-watch-btn ${isPlaying ? "is-active" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleVideoSelect(v.id);
                        }}
                      >
                        <Play size={11} fill="currentColor" />
                        <span>{isPlaying ? "Now Playing" : "Watch Now"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
