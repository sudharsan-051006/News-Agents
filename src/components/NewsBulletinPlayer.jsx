import React, { useState, useRef, useEffect } from "react";
import { Radio, Flame } from "lucide-react";
import "./NewsBulletinPlayer.css";

const BULLETINS = {
  top25: {
    id: "top25",
    label: "Top 25",
    badge: "AI BROADCAST",
    videoUrl: "/broadcast/top25_headlines_latest.mp4",
    title: "Top 25 Daily News Bulletin",
    subtitle: "National & Global Broadcast • Evening Edition",
  },
  trending: {
    id: "trending",
    label: "Trending Stories",
    badge: "TRENDING NOW",
    videoUrl: "/broadcast/trending_headlines_latest.mp4",
    title: "Top Trending Stories Bulletin",
    subtitle: "High-Velocity Breakout Topics • Real-time Neon Feed",
  },
};

export default function NewsBulletinPlayer({ initialMode = "top25", forcedMode = null } = {}) {
  const [activeMode, setActiveMode] = useState(forcedMode || initialMode);
  const videoRef = useRef(null);

  useEffect(() => {
    if (forcedMode && forcedMode !== activeMode) {
      setActiveMode(forcedMode);
    }
  }, [forcedMode]);

  const currentBulletin = BULLETINS[activeMode] || BULLETINS.top25;

  const handleModeSwitch = (mode) => {
    setActiveMode(mode);
    if (videoRef.current) {
      videoRef.current.load();
    }
  };

  return (
    <div className="elinity-video-container">
      {/* Sleek Minimal Elinity Header Bar */}
      <div className="elinity-video-header">
        <div className="elinity-video-title-area">
          <div className="elinity-title-text">
            <h2 className="elinity-video-title">{currentBulletin.title}</h2>
            <p className="elinity-video-subtitle">{currentBulletin.subtitle}</p>
          </div>
        </div>

        {/* Clean Elinity Switcher Pills */}
        <div className="elinity-video-controls">
          <div className="elinity-switcher-pills">
            <button
              type="button"
              className={`elinity-pill-btn ${activeMode === "top25" ? "active" : ""}`}
              onClick={() => handleModeSwitch("top25")}
            >
              <Radio size={14} />
              <span>Top 25</span>
            </button>

            <button
              type="button"
              className={`elinity-pill-btn ${activeMode === "trending" ? "active" : ""}`}
              onClick={() => handleModeSwitch("trending")}
            >
              <Flame size={14} />
              <span>Trending</span>
            </button>
          </div>
        </div>
      </div>

      {/* Pure Edge-to-Edge 16:9 Video Player */}
      <div className="elinity-video-stage">
        <video
          ref={videoRef}
          key={currentBulletin.videoUrl}
          src={currentBulletin.videoUrl}
          className="elinity-player"
          playsInline
          preload="metadata"
          controls
        />
      </div>
    </div>
  );
}
