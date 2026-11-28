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
} from "lucide-react";
import "./NewsBulletinPlayer.css";

const BULLETINS = {
  top25: {
    id: "top25",
    label: "25 Headlines",
    badge: "DAILY BROADCAST",
    videoUrl: "/broadcast/top25_headlines_latest.mp4",
    timelineUrl: "/broadcast/headlines_timeline.json",
    title: "Top 25 Daily News Bulletin",
    subtitle: "National & Global Broadcast • Evening Edition • Multi-Source AI Synthesis",
    summary:
      "An automated broadcast synthesizing 25 verified international and national headlines across geopolitics, regional conflicts, international trade agreements, and domestic affairs. Curated from official feeds including UN News, The Diplomat, and global newsrooms, each segment features fact-checked reporting, scannable QR verification, and on-screen sources.",
    coverageBadge: "25 Verified Headlines",
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Evening World Edition",
  },
  trending: {
    id: "trending",
    label: "Trending Videos",
    badge: "TRENDING NOW",
    videoUrl: "/broadcast/trending_headlines_latest.mp4",
    timelineUrl: "/broadcast/trending_timeline.json",
    title: "Top Trending Stories Bulletin",
    subtitle: "High-Velocity Breakout Topics • Real-time Neon Database Event Stream",
    summary:
      "A high-velocity bulletin analyzing the fastest-moving trending news events currently accelerating in momentum across social platforms, search queries, and digital bureaus. Extracted directly from live Neon Database topic clusters, covering breaking sports tournaments, judicial rulings, and international policy updates.",
    coverageBadge: "10 Velocity Breakouts",
    audioEngine: "Neural Voice Narration (en-IN)",
    resolution: "1080p 24fps Full HD",
    edition: "Real-time Breakout Feed",
  },
  spotlight: {
    id: "spotlight",
    label: "Spotlight (60s)",
    badge: "INVESTIGATIVE SHORT",
    videoUrl: "/broadcast/spotlight_latest.mp4",
    timelineUrl: null,
    reportUrl: "/reports/incident_2062.md",
    title: "60-Second Breaking Incident Spotlight",
    subtitle: "Incident #2062: AI Transformation in Arabic Language Technology",
    summary:
      "A 60-second investigative deep-dive examining the rapid escalation of dialectal Arabic natural language processing models, sovereign GCC compute investments, and cross-border enterprise deployments across the MENA region. Synthesizes multi-source intelligence, fact-checked claims, and sovereign infrastructure milestones.",
    coverageBadge: "4 Incident Segments",
    audioEngine: "Dual-Engine Neural Audio",
    resolution: "1080p 24fps Full HD",
    edition: "Investigative Incident Dossier",
    fallbackChapters: [
      {
        segment: "SEGMENT #1",
        title: "Catalyst: Middle East AI Transformation & Model Launches",
        start_time: 0,
        end_time: 14.5,
        category: "CATALYST",
        source: "Investigative Fact Check Desk",
      },
      {
        segment: "SEGMENT #2",
        title: "Dialectal Arabic Processing & Linguistic Breakthroughs",
        start_time: 14.5,
        end_time: 29.0,
        category: "ANALYSIS",
        source: "Tech & Sovereign AI Monitor",
      },
      {
        segment: "SEGMENT #3",
        title: "Sovereign GCC Infrastructure & Cloud Computing Clusters",
        start_time: 29.0,
        end_time: 43.5,
        category: "INFRASTRUCTURE",
        source: "Regional Economic Desks",
      },
      {
        segment: "SEGMENT #4",
        title: "Enterprise Deployment, Government Adoption & Next Milestones",
        start_time: 43.5,
        end_time: 60.0,
        category: "IMPACT",
        source: "Official Dossier #2062",
      },
    ],
  },
};

function formatTime(seconds) {
  if (isNaN(seconds) || seconds == null) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function NewsBulletinPlayer({ initialMode = "top25", forcedMode = null } = {}) {
  const [activeMode, setActiveMode] = useState(forcedMode || initialMode);
  const [timeline, setTimeline] = useState([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);
  const [currentPlayTime, setCurrentPlayTime] = useState(0);
  const [activeChapterIndex, setActiveChapterIndex] = useState(null);
  const videoRef = useRef(null);

  useEffect(() => {
    if (forcedMode && forcedMode !== activeMode) {
      setActiveMode(forcedMode);
    }
  }, [forcedMode]);

  const currentBulletin = BULLETINS[activeMode] || BULLETINS.top25;

  // Fetch timeline chapters whenever mode switches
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
            // Filter out intro/outro if desired, or keep all
            setTimeline(Array.isArray(data) ? data : []);
            setLoadingTimeline(false);
          }
        })
        .catch((err) => {
          console.warn("Could not load timeline JSON:", err);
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
  }, [activeMode]);

  const handleModeSwitch = (mode) => {
    if (mode === activeMode) return;
    setActiveMode(mode);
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

  // Filter valid news stories (exclude generic INTRO / OUTRO from the story list count if desired)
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

        {/* Video Mode Switcher Pills: 25 Headlines, Trending Videos, Spotlight */}
        <div className="elinity-video-controls">
          <div className="elinity-switcher-pills">
            <button
              type="button"
              className={`elinity-pill-btn ${activeMode === "top25" ? "active" : ""}`}
              onClick={() => handleModeSwitch("top25")}
              title="Top 25 Daily News Bulletin"
            >
              <Radio size={14} />
              <span>25 Headlines</span>
            </button>

            <button
              type="button"
              className={`elinity-pill-btn ${activeMode === "trending" ? "active" : ""}`}
              onClick={() => handleModeSwitch("trending")}
              title="High-Velocity Trending Stories Bulletin"
            >
              <Flame size={14} />
              <span>Trending Videos</span>
            </button>

            <button
              type="button"
              className={`elinity-pill-btn ${activeMode === "spotlight" ? "active" : ""}`}
              onClick={() => handleModeSwitch("spotlight")}
              title="60-Second Breaking Incident Spotlight"
            >
              <Sparkles size={14} />
              <span>Spotlight (60s)</span>
            </button>
          </div>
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
              <span className="elinity-chapter-count">({storiesOnly.length} Segments)</span>
            </div>
            <p className="elinity-chapters-hint">
              Click any timestamp pill to jump directly to that story in the video player.
            </p>
          </div>

          {loadingTimeline ? (
            <div className="elinity-chapters-loading">
              <div className="elinity-pulse-spinner" />
              <span>Loading broadcast timeline and source index...</span>
            </div>
          ) : storiesOnly.length === 0 ? (
            <div className="elinity-chapters-empty">
              <span>Full chapter metadata will appear here when playback begins.</span>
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
      </div>
    </div>
  );
}
