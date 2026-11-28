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
} from "lucide-react";
import { supabase } from "../supabaseClient";
import "./NewsBulletinPlayer.css";

const CDN_BASE = "https://atonkzxonfemlctmtdvo.supabase.co/storage/v1/object/public/news_videos";

// Complete catalog of verified Supabase videos
const SUPABASE_VIDEOS = {
  top25_latest: {
    id: "top25_latest",
    categoryKey: "top25",
    label: "Top 25 (Latest)",
    badge: "LATEST BROADCAST",
    videoUrl: `${CDN_BASE}/top25_headlines_latest.mp4`,
    timelineUrl: `${CDN_BASE}/headlines_timeline.json`,
    title: "Top 25 Daily News Bulletin (Latest Edition)",
    subtitle: "National & Global Broadcast • Evening Edition • Multi-Source AI Synthesis",
    summary:
      "Our flagship automated evening bulletin synthesizing 25 verified international and national headlines across geopolitics, regional conflicts, international trade agreements, and domestic affairs. Curated from official feeds including UN News, The Diplomat, and global newsrooms, each segment features fact-checked reporting, scannable QR verification, and on-screen sources.",
    coverageBadge: "25 Verified Headlines",
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Evening World Edition",
    publishedAt: "Latest Evening Broadcast",
  },
  top25_morning: {
    id: "top25_morning",
    categoryKey: "top25",
    label: "Top 25 (10:44 AM)",
    badge: "MORNING BROADCAST",
    videoUrl: `${CDN_BASE}/top25_headlines_2026-11-28_10-44AM.mp4`,
    timelineUrl: `${CDN_BASE}/top25_headlines_2026-11-28_10-44AM_timeline.json`,
    title: "Top 25 Daily News Bulletin (Morning Edition)",
    subtitle: "National & Global Broadcast • Nov 28 • 10:44 AM IST Edition",
    summary:
      "Comprehensive morning news broadcast covering key overnight geopolitical shifts, the Pakistan-Afghanistan border standoff, regional economic pacts, and national headlines verified against wire agencies.",
    coverageBadge: "25 Verified Headlines",
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Nov 28 • 10:44 AM IST",
    publishedAt: "Nov 28, 10:44 AM",
  },
  top25_early: {
    id: "top25_early",
    categoryKey: "top25",
    label: "Top 25 (07:41 AM)",
    badge: "DAWN EDITION",
    videoUrl: `${CDN_BASE}/top25_headlines_2026-11-28_07-41AM.mp4`,
    timelineUrl: `${CDN_BASE}/top25_headlines_2026-11-28_07-41AM_timeline.json`,
    title: "Top 25 Daily News Bulletin (Early Morning Edition)",
    subtitle: "National & Global Broadcast • Nov 28 • 07:41 AM IST Edition",
    summary:
      "Early dawn broadcast summarizing early morning global headlines, international diplomacy, defense movements, and key market open signals synthesized by our AI news presenter.",
    coverageBadge: "25 Verified Headlines",
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Nov 28 • 07:41 AM IST",
    publishedAt: "Nov 28, 07:41 AM",
  },
  trending_latest: {
    id: "trending_latest",
    categoryKey: "trending",
    label: "Trending Stories",
    badge: "TRENDING NOW",
    videoUrl: `${CDN_BASE}/trending_headlines_latest.mp4`,
    timelineUrl: `${CDN_BASE}/trending_timeline.json`,
    title: "Top Trending Stories Bulletin",
    subtitle: "High-Velocity Breakout Topics • Real-time Neon Database Event Stream",
    summary:
      "A high-velocity bulletin analyzing the fastest-moving trending news events currently accelerating in momentum across social platforms, search queries, and digital bureaus. Extracted directly from live Neon Database topic clusters, covering breaking sports tournaments, judicial rulings, and international policy updates.",
    coverageBadge: "10 Velocity Breakouts",
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Real-time Breakout Feed",
    publishedAt: "Live Trending Radar",
  },
  top5_express: {
    id: "top5_express",
    categoryKey: "express",
    label: "Top 5 Express",
    badge: "EXPRESS BRIEFING",
    videoUrl: `${CDN_BASE}/top5_headlines_latest.mp4`,
    timelineUrl: null,
    title: "Top 5 Express News Briefing",
    subtitle: "Rapid 5-Story World & Domestic Executive Snapshot",
    summary:
      "A concise, rapid-fire executive briefing highlighting the top 5 highest-priority stories of the day for quick consumption on mobile and desktop.",
    coverageBadge: "5 Core Headlines",
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Express Snapshot",
    publishedAt: "Executive Edition",
  },
  spotlight_ai: {
    id: "spotlight_ai",
    categoryKey: "spotlight",
    label: "AI Spotlight (60s)",
    badge: "INVESTIGATIVE SHORT",
    videoUrl: `${CDN_BASE}/short_artificial_intelligence_can_t_2026-11-28_08-30AM.mp4`,
    timelineUrl: null,
    reportUrl: "/reports/incident_2062.md",
    title: "60-Second Breaking Incident Spotlight: Frontier AI Breakthroughs",
    subtitle: "Incident #2062: High-Velocity AI Compute & Paradigm Shifts",
    summary:
      "A fast-paced 60-second investigative breakdown examining emerging breakthroughs in artificial intelligence foundation models, neural architectures, and computational infrastructure scaling.",
    coverageBadge: "4 Deep-Dive Segments",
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
    id: "spotlight_arabic",
    categoryKey: "spotlight",
    label: "Arabic AI (60s)",
    badge: "INVESTIGATIVE SHORT",
    videoUrl: `${CDN_BASE}/short_ai_transformation_of_arabic_la_2026-11-28_08-25AM.mp4`,
    timelineUrl: null,
    reportUrl: "/reports/incident_2062.md",
    title: "60-Second Incident Spotlight: AI Transformation in Arabic Language",
    subtitle: "Incident #2062: Dialectal Processing & Sovereign GCC Cloud Clusters",
    summary:
      "An investigative 60-second deep dive analyzing the sudden acceleration in Arabic language AI foundation models, sovereign GCC compute infrastructure investments, and cross-border enterprise deployments across the MENA region.",
    coverageBadge: "4 Incident Segments",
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
  }, [activeVideoKey]);

  const handleVideoSelect = (videoKey) => {
    if (videoKey === activeVideoKey) return;
    setActiveVideoKey(videoKey);
    setCurrentPlayTime(0);
    setActiveChapterIndex(null);
    if (videoRef.current) {
      videoRef.current.load();
    }
  };

  const handleSeek = (startTime) => {
    if (videoRef.current && startTime != null) {
      videoRef.current.currentTime = startTime;
      videoRef.current.play().catch(() => {});
      videoRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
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

  const allVideoList = Object.values(videosCatalog);
  const filteredVideos =
    activeCategory === "all"
      ? allVideoList
      : allVideoList.filter(
          (v) =>
            v.categoryKey === activeCategory ||
            (activeCategory === "spotlight" && (v.categoryKey === "spotlight" || v.categoryKey === "shorts"))
        );

  const storiesOnly = timeline.filter((item) => item.segment && !item.segment.includes("OUTRO"));

  return (
    <div className="elinity-video-container">
      {/* ---------- Top Switcher Header ---------- */}
      <div className="elinity-video-header">
        <div className="elinity-video-title-area">
          <div className="elinity-live-pill">
            <span className="elinity-pulse-dot" />
            <span>{currentBulletin.badge}</span>
          </div>
          <div className="elinity-title-text">
            <h2 className="elinity-video-title">{currentBulletin.title}</h2>
            <p className="elinity-video-subtitle">{currentBulletin.subtitle}</p>
          </div>
        </div>

        {/* Category Switcher Tabs */}
        <div className="elinity-video-controls">
          <div className="elinity-switcher-pills">
            <button
              type="button"
              className={`elinity-pill-btn ${activeCategory === "all" ? "active" : ""}`}
              onClick={() => setActiveCategory("all")}
              title="Show all 7 broadcasts stored in Supabase"
            >
              <Archive size={14} />
              <span>All Broadcasts ({allVideoList.length})</span>
            </button>

            <button
              type="button"
              className={`elinity-pill-btn ${activeCategory === "top25" ? "active" : ""}`}
              onClick={() => {
                setActiveCategory("top25");
                if (currentBulletin.categoryKey !== "top25") handleVideoSelect("top25_latest");
              }}
              title="Top 25 Daily News Editions"
            >
              <Radio size={14} />
              <span>25 Headlines</span>
            </button>

            <button
              type="button"
              className={`elinity-pill-btn ${activeCategory === "trending" ? "active" : ""}`}
              onClick={() => {
                setActiveCategory("trending");
                handleVideoSelect("trending_latest");
              }}
              title="Top Trending Stories Bulletin"
            >
              <Flame size={14} />
              <span>Trending</span>
            </button>

            <button
              type="button"
              className={`elinity-pill-btn ${activeCategory === "spotlight" ? "active" : ""}`}
              onClick={() => {
                setActiveCategory("spotlight");
                if (currentBulletin.categoryKey !== "spotlight") handleVideoSelect("spotlight_ai");
              }}
              title="60-Second Incident Spotlights"
            >
              <Sparkles size={14} />
              <span>Spotlight (60s)</span>
            </button>
          </div>
        </div>
      </div>

      {/* ---------- Video Selection Bar (All Supabase Editions) ---------- */}
      <div className="elinity-edition-carousel">
        <div className="elinity-edition-bar-label">
          <span>SELECT BROADCAST:</span>
        </div>
        <div className="elinity-edition-chips">
          {filteredVideos.map((video) => (
            <button
              key={video.id}
              type="button"
              className={`elinity-edition-chip ${video.id === activeVideoKey ? "is-selected" : ""}`}
              onClick={() => handleVideoSelect(video.id)}
            >
              <Play size={11} fill="currentColor" />
              <span className="edition-chip-name">{video.label}</span>
              <span className="edition-chip-badge">{video.publishedAt}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ---------- Video Stage (16:9 Cinema) ---------- */}
      <div className="elinity-video-stage">
        <video
          ref={videoRef}
          key={currentBulletin.videoUrl}
          src={currentBulletin.videoUrl}
          className="elinity-player"
          playsInline
          preload="metadata"
          controls
          onTimeUpdate={handleTimeUpdate}
        />
      </div>

      {/* ---------- Rich Video Description & Chapter Breakdown Section Below Video ---------- */}
      <div className="elinity-description-section">
        {/* Editorial Synopsis Card */}
        <div className="elinity-synopsis-card">
          <div className="elinity-synopsis-header">
            <div className="elinity-synopsis-title-group">
              <span className="elinity-edition-badge">{currentBulletin.edition}</span>
              <h3 className="elinity-synopsis-title">About This Broadcast</h3>
            </div>
            <div className="elinity-meta-badges">
              <span className="meta-badge-chip">
                <Layers size={13} />
                <span>{currentBulletin.coverageBadge}</span>
              </span>
              <span className="meta-badge-chip">
                <Tv size={13} />
                <span>{currentBulletin.resolution}</span>
              </span>
              <span className="meta-badge-chip">
                <CheckCircle2 size={13} color="#22c55e" />
                <span>{currentBulletin.audioEngine}</span>
              </span>
              <span className="meta-badge-chip">
                <Calendar size={13} />
                <span>Supabase CDN Verified</span>
              </span>
            </div>
          </div>

          <p className="elinity-synopsis-text">{currentBulletin.summary}</p>

          {currentBulletin.reportUrl && (
            <div className="elinity-report-cta">
              <a
                href={currentBulletin.reportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="elinity-report-btn"
              >
                <FileText size={15} />
                <span>Read Full Investigative Dossier (Markdown)</span>
                <ArrowUpRight size={14} />
              </a>
            </div>
          )}
        </div>

        {/* Interactive Chapters and Verified Story Index */}
        <div className="elinity-chapters-container">
          <div className="elinity-chapters-header">
            <div className="elinity-chapters-title-wrap">
              <Clock size={16} color="#d41414" />
              <h4>Broadcast Chapters & Story Index</h4>
              <span className="elinity-chapter-count">
                ({storiesOnly.length} Verified Segments)
              </span>
            </div>
            <p className="elinity-chapters-hint">
              Click any timestamp pill to seek the video directly to that story.
            </p>
          </div>

          {loadingTimeline ? (
            <div className="elinity-chapters-loading">
              <div className="elinity-pulse-spinner" />
              <span>Loading broadcast timeline and source index from Supabase...</span>
            </div>
          ) : storiesOnly.length === 0 ? (
            <div className="elinity-chapters-empty">
              <span>This express video plays continuously without segmented chapter markers.</span>
            </div>
          ) : (
            <div className="elinity-chapters-grid">
              {storiesOnly.map((item, idx) => {
                const isCurrent = idx === activeChapterIndex;
                const isIntro = item.segment === "INTRO";
                const storyNum = item.index ? `#${String(item.index).padStart(2, "0")}` : item.segment;

                return (
                  <div
                    key={`${item.segment}-${idx}`}
                    className={`elinity-chapter-card ${isCurrent ? "is-playing" : ""}`}
                  >
                    <div className="elinity-chapter-top">
                      <div className="elinity-chapter-badges">
                        <span className={`elinity-badge-tag ${isIntro ? "badge-intro" : "badge-story"}`}>
                          {storyNum}
                        </span>
                        {item.category && (
                          <span className="elinity-badge-category">{item.category}</span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="elinity-timestamp-btn"
                        onClick={() => handleSeek(item.start_time)}
                        title={`Jump to ${formatTime(item.start_time)}`}
                      >
                        <Play size={10} fill="currentColor" />
                        <span>{formatTime(item.start_time)}</span>
                      </button>
                    </div>

                    <div className="elinity-chapter-content">
                      <h5 className="elinity-chapter-title">{item.title}</h5>

                      {item.source && (
                        <div className="elinity-chapter-footer">
                          <span className="elinity-source-label">Source: {item.source}</span>
                          {item.link ? (
                            <a
                              href={item.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="elinity-source-link"
                              title="Open original verified news article in new tab"
                            >
                              <span>Original Article</span>
                              <ExternalLink size={12} />
                            </a>
                          ) : null}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ---------- All Supabase Broadcast Videos Archive Grid ---------- */}
        <div className="elinity-archive-gallery">
          <div className="elinity-archive-header">
            <Archive size={16} color="#d41414" />
            <h4>All Broadcast Editions in Supabase ({allVideoList.length} Videos)</h4>
          </div>

          <div className="elinity-archive-grid">
            {allVideoList.map((v) => {
              const isSelected = v.id === activeVideoKey;
              return (
                <div
                  key={v.id}
                  className={`elinity-archive-card ${isSelected ? "selected" : ""}`}
                  onClick={() => handleVideoSelect(v.id)}
                >
                  <div className="archive-card-top">
                    <span className="archive-badge">{v.badge}</span>
                    <span className="archive-date">{v.publishedAt}</span>
                  </div>
                  <h5 className="archive-card-title">{v.title}</h5>
                  <p className="archive-card-sub">{v.subtitle}</p>
                  <div className="archive-card-footer">
                    <span className="archive-meta">{v.coverageBadge}</span>
                    <button
                      type="button"
                      className="archive-play-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleVideoSelect(v.id);
                      }}
                    >
                      <Play size={12} fill="currentColor" />
                      <span>{isSelected ? "Now Playing" : "Watch"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
