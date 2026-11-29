import React, { useState, useEffect, useRef } from "react";
import { rememberPage, useResumeScroll, useResumeState } from "../utils/resumeState";
import { Link } from "react-router-dom";
import {
  Cpu,
  Globe2,
  TrendingUp,
  Activity,
  ShieldCheck,
  Terminal,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Layers,
  Database,
  Zap,
  Flame,
  Clock,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Code2,
  Filter,
  Newspaper,
} from "lucide-react";
import Footer from "../components/Footer";
import "../styles/TrendingAgents.css";

const PIPELINE_STAGES = [
  {
    id: "stage-01",
    stepNum: "01",
    tabLabel: "01 Ingestion",
    title: "Feed Ingestion & Extraction",
    icon: Globe2,
    badge: "STAGE 01 OF 05",
    subtitle: "RSS Ingress, Publisher Balancing & Body Parsing",
    description:
      "Fetches active RSS feeds from Supabase into Neon PostgreSQL. Enforces a publisher fairness rule (capping articles at 10 per publisher per run) to maintain balanced coverage across sources. Extracts clean body text and image metadata using Trafilatura.",
    highlights: [
      "Polls 19+ active RSS feeds dynamically",
      "Publisher cap: max 10 articles per source per cycle",
      "Trafilatura extracts clean body text without boilerplates or ads",
      "Parses OpenGraph media tags with Wikimedia Commons fallback",
    ],
    tags: ["Trafilatura", "BeautifulSoup4", "Feedparser", "Supabase Ingress"],
    visualType: "ingestion",
    visualData: {
      feedsCount: "19 Feeds Active",
      fairnessStatus: "Balanced (Max 10/pub)",
      sampleFeeds: [
        { name: "BBC World", status: "200 OK", items: 10 },
        { name: "The Verge", status: "200 OK", items: 8 },
        { name: "The Hindu", status: "200 OK", items: 10 },
        { name: "Ars Technica", status: "200 OK", items: 6 },
      ],
    },
  },
  {
    id: "stage-02",
    stepNum: "02",
    tabLabel: "02 Clustering",
    title: "Event Clustering & Pillars",
    icon: Cpu,
    badge: "STAGE 02 OF 05",
    subtitle: "Cross-Publisher Grouping & Pillar Classification",
    description:
      "Groups related headlines across publishers into singular story events using semantic clustering. Multiple reports on the same story are consolidated into a single cluster while preserving source attribution and original publication timestamps.",
    highlights: [
      "Consolidates multi-outlet coverage into singular event clusters",
      "Maps stories into 7 core topic pillars",
      "Preserves primary source publication timestamps",
      "Deduplicates intra-day headlines with fuzzy title matching",
    ],
    tags: ["Semantic Clustering", "Deduplication", "7 Topic Pillars", "Zero-Shot"],
    visualType: "clustering",
    visualData: {
      clustersIdentified: "14 Story Clusters",
      pruningRate: "62% Duplicate Redundancy Cut",
      activeClusters: [
        { pillar: "Technology", label: "Etsy AI Policy Seller Backlash", outlets: 4 },
        { pillar: "Geopolitics", label: "US Announces Global Import Tariffs", outlets: 6 },
        { pillar: "India Affairs", label: "Constitution Day Judicial Reforms", outlets: 5 },
      ],
    },
  },
  {
    id: "stage-03",
    stepNum: "03",
    tabLabel: "03 Velocity",
    title: "Velocity Calculation: V(t)",
    icon: Activity,
    badge: "STAGE 03 OF 05",
    subtitle: "Historical Moving Average & Surge Detection",
    description:
      "Calculates topic velocity V(t) by comparing current mention volume against a 6-day trailing moving average stored in Neon DB. Flags surges when velocity passes thresholds and at least 2 distinct publishers corroborate the event.",
    highlights: [
      "Formula: V(t) = Today's Volume / (μ(6-Day Baseline) + 0.5)",
      "0.5 smoothing term prevents zero-division spikes on low-volume terms",
      "Classifies momentum into Breaking, Emerging, Sustained, and Cooling",
      "Requires corroboration from ≥ 2 distinct publishers",
    ],
    tags: ["Velocity Scoring", "6-Day Baseline", "Surge Detection", "Corroboration"],
    visualType: "velocity",
    visualData: {
      formula: "V(t) = Volume(today) / (μ_6day + 0.5)",
      currentBreakingScore: "2.84x Surge",
      tiers: [
        { name: "Breaking", threshold: "≥ 2.5x", active: true },
        { name: "Emerging", threshold: "≥ 1.5x", active: false },
        { name: "Sustained", threshold: "≥ 1.0x", active: false },
        { name: "Cooling", threshold: "< 0.8x", active: false },
      ],
    },
  },
  {
    id: "stage-04",
    stepNum: "04",
    tabLabel: "04 CrewAI",
    title: "Editorial Pipeline (CrewAI)",
    icon: ShieldCheck,
    badge: "STAGE 04 OF 05",
    subtitle: "Automated Fact-Checking, Synthesis & Quality Gate",
    description:
      "Runs four CrewAI agents sequentially: News Scout flags candidate topics; Investigative Researcher checks primary sources via DuckDuckGo; Chief Editor writes the summary and 'Why It's Trending' explanation; Critic Gatekeeper validates factual accuracy and drops runs scoring below 8.5/10.",
    highlights: [
      "News Scout: queries DB for candidate topics above velocity threshold",
      "Investigative Researcher: verifies claims via live DuckDuckGo queries",
      "Chief Editor: generates concise briefing and 'Why It's Trending' card",
      "Critic Gatekeeper: scores output and rejects dispatches below 8.5/10",
    ],
    tags: ["CrewAI", "DuckDuckGo API", "Critic Gatekeeper", "LLM Verification"],
    visualType: "crew",
    visualData: {
      agents: [
        { role: "News Scout", status: "Identified 6 Candidates", icon: "🔭" },
        { role: "Researcher", status: "DuckDuckGo Corroborated", icon: "🔍" },
        { role: "Chief Editor", status: "Summary Completed", icon: "✍️" },
        { role: "Critic Gatekeeper", status: "Score: 9.2/10 (Passed)", icon: "🛡️" },
      ],
    },
  },
  {
    id: "stage-05",
    stepNum: "05",
    tabLabel: "05 Delivery",
    title: "Database Persistence & API",
    icon: Database,
    badge: "STAGE 05 OF 05",
    subtitle: "Neon DB Storage, Canonical Timestamps & Client Delivery",
    description:
      "Writes verified topics and velocity scores into Neon PostgreSQL (`topic_snapshots`). Anchors publication dates to source articles so relative timestamps ('2 hrs ago') reflect original publication time. Delivers snapshots to the web dashboard via FastAPI.",
    highlights: [
      "Neon PostgreSQL writes with connection pooling",
      "Stores original publication timestamp for relative time calculations",
      "FastAPI endpoint GET /api/trends serves active snapshots",
      "Client falls back to direct Neon SQL query if API is offline",
    ],
    tags: ["Neon PostgreSQL", "FastAPI Proxy", "Topic Snapshots", "Canonical Time"],
    visualType: "delivery",
    visualData: {
      dbTable: "topic_snapshots",
      committedRecords: "6 Top Trends Snapshot",
      apiStatus: "FastAPI /api/trends Ready",
      timestampAccuracy: "Exact Source Time (UTC)",
    },
  },
];

export default function TrendingAgentsPage() {
  const [copiedCmd, setCopiedCmd] = useState(null);
  const [activeStage, setActiveStage] = useResumeState("trending:stage", 0);
  const [isAutoplay, setIsAutoplay] = useResumeState("trending:autoplay", true);
  useResumeScroll("page:trending", true);
  useEffect(() => rememberPage("/how-trending-works"), []);
  const [isHovered, setIsHovered] = useState(false);
  const autoplayTimerRef = useRef(null);

  // Auto-advance carousel every 6.5 seconds when autoplay is enabled and not hovered
  useEffect(() => {
    if (isAutoplay && !isHovered) {
      autoplayTimerRef.current = setInterval(() => {
        setActiveStage((prev) => (prev + 1) % PIPELINE_STAGES.length);
      }, 6500);
    }
    return () => {
      if (autoplayTimerRef.current) clearInterval(autoplayTimerRef.current);
    };
  }, [isAutoplay, isHovered]);

  const handleNextStage = () => {
    setActiveStage((prev) => (prev + 1) % PIPELINE_STAGES.length);
  };

  const handlePrevStage = () => {
    setActiveStage((prev) => (prev - 1 + PIPELINE_STAGES.length) % PIPELINE_STAGES.length);
  };

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedCmd(id);
    setTimeout(() => setCopiedCmd(null), 2200);
  };

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="trending-page-root">
      {/* ---------- Top Navigation Bar ---------- */}
      <header className="trending-topbar">
        <div className="trending-topbar-inner">
          <div className="trending-brand-group">
            <Link to="/dashboard" className="trending-brand-logo" aria-label="Back to Dashboard">
              <span className="brand-name">
                <span className="special-e" aria-label="E">
                  <span></span>
                  <span></span>
                  <span></span>
                </span>
                linity
              </span>
            </Link>
            <span className="trending-badge-pill">SYSTEM ARCHITECTURE</span>
          </div>

          <nav className="trending-nav-jump">
            <button type="button" onClick={() => scrollToSection("workflow")}>Pipeline</button>
            <button type="button" onClick={() => scrollToSection("clustering")}>Clustering</button>
            <button type="button" onClick={() => scrollToSection("velocity")}>Velocity: V(t)</button>
            <button type="button" onClick={() => scrollToSection("crew")}>Agent Crew</button>
            <button type="button" onClick={() => scrollToSection("how-we-run")}>CLI & Server</button>
            <button type="button" onClick={() => scrollToSection("specs")}>System Specs</button>
          </nav>

          <Link to="/dashboard" className="trending-back-btn">
            <ArrowLeft size={15} />
            <span>Dashboard</span>
          </Link>
        </div>
      </header>

      {/* ---------- Hero Section ---------- */}
      <section className="trending-hero-section">
        <div className="trending-hero-content">
          <div className="hero-kicker">
            <span className="kicker-pulse-dot" />
            <span>TREND DETECTION & VERIFICATION PIPELINE</span>
          </div>

          <h1 className="trending-hero-title">
            How Elinity's Trending Agents Work
          </h1>

          <p className="trending-hero-lead">
            Technical architecture and runtime specifications for Elinity's trending pipeline:
            RSS ingestion across 19+ sources, publisher balancing, semantic clustering into story events, 
            <strong> 6-day rolling velocity scoring</strong> in Neon PostgreSQL, CrewAI editorial verification, and API delivery.
          </p>

          <div className="trending-stats-ribbon">
            <div className="stat-card">
              <span className="stat-value">19+</span>
              <span className="stat-label">Active RSS Feeds</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">4h</span>
              <span className="stat-label">Sampling Window</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">6-Day</span>
              <span className="stat-label">Rolling Baseline</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">4 Agents</span>
              <span className="stat-label">CrewAI Crew</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">≥ 8.5/10</span>
              <span className="stat-label">Min Critic Score</span>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Main Content Sections ---------- */}
      <main className="trending-content-body">
        {/* Section 1: 5-Stage Architecture Flow (Interactive Carousel) */}
        <section id="workflow" className="trending-section">
          <div className="section-header-block pipeline-header-row">
            <div>
              <span className="section-eyebrow"><Layers size={14} /> PIPELINE STAGES</span>
              <h2>The 5-Stage Processing Pipeline</h2>
              <p>End-to-end data processing from RSS feeds to verified trend snapshots.</p>
            </div>

            {/* Stepper Tabs Bar */}
            <div className="carousel-stepper-tabs" role="tablist" aria-label="Pipeline Stages">
              {PIPELINE_STAGES.map((stage, idx) => (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={activeStage === idx}
                  className={`stepper-tab-btn ${activeStage === idx ? "active" : ""}`}
                  onClick={() => setActiveStage(idx)}
                >
                  <span className="stepper-tab-num">{stage.stepNum}</span>
                  <span className="stepper-tab-text">{stage.tabLabel.replace(/^\d+\s*/, "")}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Carousel Viewport Container */}
          <div
            className="pipeline-carousel-wrapper"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            {/* Viewport & Slide Track */}
            <div className="pipeline-carousel-viewport">
              <div
                className="pipeline-carousel-track"
                style={{ transform: `translateX(-${activeStage * 100}%)` }}
              >
                {PIPELINE_STAGES.map((stage, idx) => {
                  const IconComponent = stage.icon;
                  return (
                    <div
                      key={stage.id}
                      className={`pipeline-carousel-slide ${activeStage === idx ? "active" : ""}`}
                      aria-hidden={activeStage !== idx}
                    >
                      <div className="slide-content-grid">
                        {/* Left Column: Stage Details */}
                        <div className="slide-intel-col">
                          <div className="slide-badge-row">
                            <span className="slide-stage-badge">{stage.badge}</span>
                            <span className="slide-step-indicator">{idx + 1} of {PIPELINE_STAGES.length}</span>
                          </div>

                          <div className="slide-title-group">
                            <div className="slide-icon-box">
                              <IconComponent size={24} />
                            </div>
                            <div>
                              <h3 className="slide-title">{stage.title}</h3>
                              <p className="slide-subtitle">{stage.subtitle}</p>
                            </div>
                          </div>

                          <p className="slide-description">{stage.description}</p>

                          <div className="slide-highlights-list">
                            <h4 className="highlights-heading">Key Implementation Points</h4>
                            <ul>
                              {stage.highlights.map((h, hIdx) => (
                                <li key={hIdx}>
                                  <CheckCircle2 size={15} className="highlight-check-icon" />
                                  <span>{h}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="slide-tags-row">
                            {stage.tags.map((tag, tIdx) => (
                              <span key={tIdx} className="slide-tag-pill">{tag}</span>
                            ))}
                          </div>
                        </div>

                        {/* Right Column: Architectural Visual Card */}
                        <div className="slide-visual-col">
                          <div className="stage-visual-card">
                            <div className="visual-card-header">
                              <span className="visual-dot red" />
                              <span className="visual-dot yellow" />
                              <span className="visual-dot green" />
                              <span className="visual-card-title">Pipeline Step Simulation • {stage.stepNum}</span>
                            </div>

                            <div className="visual-card-body">
                              {stage.visualType === "ingestion" && (
                                <div className="visual-ingestion">
                                  <div className="visual-metric-strip">
                                    <div className="metric-pill">
                                      <span className="metric-label">Status</span>
                                      <span className="metric-val text-green">{stage.visualData.feedsCount}</span>
                                    </div>
                                    <div className="metric-pill">
                                      <span className="metric-label">Fairness Cap</span>
                                      <span className="metric-val text-vermilion">{stage.visualData.fairnessStatus}</span>
                                    </div>
                                  </div>

                                  <div className="visual-feed-stream">
                                    <div className="feed-stream-label">Extracted RSS Feeds:</div>
                                    {stage.visualData.sampleFeeds.map((f, fIdx) => (
                                      <div key={fIdx} className="feed-stream-row">
                                        <span className="feed-name">{f.name}</span>
                                        <span className="feed-status">{f.status}</span>
                                        <span className="feed-count">{f.items} articles parsed</span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {stage.visualType === "clustering" && (
                                <div className="visual-clustering">
                                  <div className="visual-metric-strip">
                                    <div className="metric-pill">
                                      <span className="metric-label">Synthesized</span>
                                      <span className="metric-val text-green">{stage.visualData.clustersIdentified}</span>
                                    </div>
                                    <div className="metric-pill">
                                      <span className="metric-label">Deduplication</span>
                                      <span className="metric-val text-vermilion">{stage.visualData.pruningRate}</span>
                                    </div>
                                  </div>

                                  <div className="visual-clusters-list">
                                    <div className="feed-stream-label">Corroborated Story Clusters:</div>
                                    {stage.visualData.activeClusters.map((c, cIdx) => (
                                      <div key={cIdx} className="cluster-preview-row">
                                        <div className="cluster-preview-meta">
                                          <span className="cluster-pillar-tag">{c.pillar}</span>
                                          <span className="cluster-outlets-tag">{c.outlets} outlets</span>
                                        </div>
                                        <p className="cluster-headline-text">"{c.label}"</p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {stage.visualType === "velocity" && (
                                <div className="visual-velocity">
                                  <div className="velocity-math-card">
                                    <div className="math-badge">VELOCITY EQUATION</div>
                                    <div className="math-code-line">{stage.visualData.formula}</div>
                                  </div>

                                  <div className="velocity-tiers-display">
                                    <div className="feed-stream-label">Momentum Classification Tiers:</div>
                                    <div className="tiers-compact-list">
                                      {stage.visualData.tiers.map((tier, tIdx) => (
                                        <div key={tIdx} className={`tier-compact-item ${tier.active ? "active-tier" : ""}`}>
                                          <span className="tier-compact-name">{tier.name}</span>
                                          <span className="tier-compact-thresh">{tier.threshold}</span>
                                          {tier.active && <span className="tier-pulse-pill">ACTIVE SURGE</span>}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              )}

                              {stage.visualType === "crew" && (
                                <div className="visual-crew">
                                  <div className="feed-stream-label">CrewAI Agent Pipeline:</div>
                                  <div className="crew-agents-flow">
                                    {stage.visualData.agents.map((agent, aIdx) => (
                                      <div key={aIdx} className="agent-flow-item">
                                        <div className="agent-flow-avatar">{agent.icon}</div>
                                        <div className="agent-flow-meta">
                                          <span className="agent-flow-role">{agent.role}</span>
                                          <span className="agent-flow-status">{agent.status}</span>
                                        </div>
                                        <CheckCircle2 size={16} className="agent-flow-check" />
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {stage.visualType === "delivery" && (
                                <div className="visual-delivery">
                                  <div className="visual-metric-strip">
                                    <div className="metric-pill">
                                      <span className="metric-label">Target DB</span>
                                      <span className="metric-val text-green">{stage.visualData.dbTable}</span>
                                    </div>
                                    <div className="metric-pill">
                                      <span className="metric-label">API Status</span>
                                      <span className="metric-val text-vermilion">{stage.visualData.apiStatus}</span>
                                    </div>
                                  </div>

                                  <div className="delivery-log-box">
                                    <div className="delivery-log-line">
                                      <span className="log-time">00:00:01</span>
                                      <span className="log-text">Committed snapshot payload to Neon DB</span>
                                    </div>
                                    <div className="delivery-log-line">
                                      <span className="log-time">00:00:02</span>
                                      <span className="log-text">Anchored canonical publishedAt timestamps</span>
                                    </div>
                                    <div className="delivery-log-line">
                                      <span className="log-time">00:00:03</span>
                                      <span className="log-text">Published 6 top trend cards to Radar Feed</span>
                                    </div>
                                    <div className="delivery-log-line success">
                                      <span className="log-time">00:00:04</span>
                                      <span className="log-text">Streaming verified trends to dashboard</span>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Carousel Controls Bar */}
            <div className="carousel-bottom-controls">
              <div className="carousel-playback-actions">
                <button
                  type="button"
                  className="carousel-nav-btn prev-btn"
                  onClick={handlePrevStage}
                  aria-label="Previous pipeline stage"
                  title="Previous stage"
                >
                  <ChevronLeft size={18} />
                </button>

                <button
                  type="button"
                  className={`carousel-autoplay-btn ${isAutoplay ? "playing" : "paused"}`}
                  onClick={() => setIsAutoplay(!isAutoplay)}
                  aria-label={isAutoplay ? "Pause auto-advance" : "Play auto-advance"}
                  title={isAutoplay ? "Pause autoplay" : "Resume autoplay"}
                >
                  {isAutoplay ? <Pause size={14} /> : <Play size={14} />}
                  <span>{isAutoplay ? "Pause" : "Play"}</span>
                </button>

                <button
                  type="button"
                  className="carousel-nav-btn next-btn"
                  onClick={handleNextStage}
                  aria-label="Next pipeline stage"
                  title="Next stage"
                >
                  <ChevronRight size={18} />
                </button>
              </div>

              {/* Dot Indicators */}
              <div className="carousel-dots-list" role="tablist" aria-label="Pipeline stage indicators">
                {PIPELINE_STAGES.map((stage, idx) => (
                  <button
                    key={stage.id}
                    type="button"
                    className={`carousel-dot ${activeStage === idx ? "active" : ""}`}
                    onClick={() => setActiveStage(idx)}
                    aria-label={`Go to stage ${idx + 1}: ${stage.title}`}
                  />
                ))}
              </div>

              {/* Progress counter text */}
              <div className="carousel-counter-label">
                Stage <strong>0{activeStage + 1}</strong> of <strong>0{PIPELINE_STAGES.length}</strong>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Semantic Clustering & Macro Pillars */}
        <section id="clustering" className="trending-section">
          <div className="section-header-block">
            <span className="section-eyebrow"><Filter size={14} /> EVENT DEDUPLICATION</span>
            <h2>Event Clustering & Content Pillars</h2>
            <p>
              Related headlines from independent outlets are clustered into single stories to prevent duplicated feed entries.
            </p>
          </div>

          <div className="clustering-grid">
            <div className="clustering-card">
              <div className="clustering-card-head">
                <span className="domain-chip tech"><Cpu size={14} /> Technology & AI</span>
                <span className="cluster-count">4 outlets corroborating</span>
              </div>
              <h4>"Etsy clarifies AI terms after seller backlash"</h4>
              <p className="cluster-desc">
                Disparate headlines from Ars Technica, The Verge, and Hacker News are consolidated into a single cluster. 
                Duplicate links are pruned while keeping primary publisher references intact.
              </p>
              <div className="cluster-sources">
                <span>Ars Technica</span>
                <span>Hacker News</span>
                <span>Dev.to</span>
              </div>
            </div>

            <div className="clustering-card">
              <div className="clustering-card-head">
                <span className="domain-chip security"><Globe2 size={14} /> Geopolitics & Security</span>
                <span className="cluster-count">6 outlets corroborating</span>
              </div>
              <h4>"US announces new tariffs on imports as geopolitical tensions rise"</h4>
              <p className="cluster-desc">
                Combines coverage from BBC World, UN News, and The Hindu. Resolves true publication timestamps 
                so the trend card accurately reflects when the alert was first published.
              </p>
              <div className="cluster-sources">
                <span>BBC World</span>
                <span>The Hindu</span>
                <span>UN News</span>
              </div>
            </div>

            <div className="clustering-card">
              <div className="clustering-card-head">
                <span className="domain-chip india"><Newspaper size={14} /> India Affairs</span>
                <span className="cluster-count">5 outlets corroborating</span>
              </div>
              <h4>"CJI addresses National Constitution Day on judicial reforms"</h4>
              <p className="cluster-desc">
                Cross-references regional and national coverage from NDTV, Indian Express, and The Hindu. 
                Extracts press imagery and filters generic outlet placeholders.
              </p>
              <div className="cluster-sources">
                <span>NDTV Top Stories</span>
                <span>The Hindu</span>
                <span>Indian Express</span>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: The 6-Day Rolling Velocity Formula */}
        <section id="velocity" className="trending-section">
          <div className="section-header-block">
            <span className="section-eyebrow"><Activity size={14} /> VELOCITY MODEL</span>
            <h2>The 6-Day Rolling Velocity Formula</h2>
            <p>
              Quantifies topic acceleration by comparing current volume against trailing historical baseline averages.
            </p>
          </div>

          <div className="formula-box">
            <div className="formula-equation">
              <span className="math-var">V(t)</span>
              <span className="math-op">=</span>
              <div className="math-fraction">
                <span className="numerator">Today's Volume of Mentions</span>
                <span className="denominator">μ(6-Day Historical Baseline) + 0.5</span>
              </div>
            </div>
            <p className="formula-explanation">
              Where <span className="math-var">μ</span> is the mean daily article volume for this topic over the past 6 days. 
              The smoothing factor <span className="math-var">+ 0.5</span> prevents zero-division spikes on low-volume terms, 
              ensuring only stories with verified volume reach the dashboard.
            </p>
          </div>

          <div className="velocity-tiers-grid">
            <div className="tier-card tier-breaking">
              <div className="tier-header">
                <Flame size={18} className="tier-icon" />
                <span className="tier-name">BREAKING</span>
                <span className="tier-badge">V(t) ≥ 2.5x</span>
              </div>
              <p>Sudden volume surge within the last 2 hours. Corroborated across multiple independent feeds.</p>
            </div>

            <div className="tier-card tier-emerging">
              <div className="tier-header">
                <TrendingUp size={18} className="tier-icon" />
                <span className="tier-name">EMERGING</span>
                <span className="tier-badge">V(t) ≥ 1.5x</span>
              </div>
              <p>Consistent upward trajectory across two consecutive 4-hour sampling cycles as secondary outlets pick up the story.</p>
            </div>

            <div className="tier-card tier-sustained">
              <div className="tier-header">
                <Zap size={18} className="tier-icon" />
                <span className="tier-name">SUSTAINED</span>
                <span className="tier-badge">V(t) ≥ 1.0x</span>
              </div>
              <p>Ongoing daily volume maintaining attention across a 24-hour cycle (e.g. major summits or tournaments).</p>
            </div>

            <div className="tier-card tier-cooling">
              <div className="tier-header">
                <Clock size={18} className="tier-icon" />
                <span className="tier-name">COOLING</span>
                <span className="tier-badge">V(t) &lt; 0.8x</span>
              </div>
              <p>Coverage has dropped below baseline volume as the news cycle moves on to subsequent developments.</p>
            </div>
          </div>
        </section>

        {/* Section 4: 4-Agent CrewAI Editorial Pipeline */}
        <section id="crew" className="trending-section">
          <div className="section-header-block">
            <span className="section-eyebrow"><ShieldCheck size={14} /> AGENT ROLES</span>
            <h2>The 4-Agent CrewAI Editorial Pipeline</h2>
            <p>
              Four specialized agents execute sequentially to discover, verify, summarize, and review trending topics.
            </p>
          </div>

          <div className="crew-cards-grid">
            <div className="agent-card">
              <div className="agent-avatar scout">🔭</div>
              <div className="agent-info">
                <h3>News Scout Agent</h3>
                <span className="agent-role">Pattern Recognition & Momentum Detector</span>
                <p>
                  Scans the 24-hour article pool from Neon PostgreSQL, cross-references with the 6-day baseline, 
                  and clusters articles into candidate events using semantic matching.
                </p>
                <div className="agent-tools">
                  <span>Tools: DB Baseline Query</span>
                  <span>Cluster Aggregator</span>
                </div>
              </div>
            </div>

            <div className="agent-card">
              <div className="agent-avatar researcher">🔍</div>
              <div className="agent-info">
                <h3>Investigative Researcher</h3>
                <span className="agent-role">Primary Source Verification & Fact Checking</span>
                <p>
                  Queries DuckDuckGo to corroborate breaking claims against official press releases 
                  and wire reports before stories are accepted.
                </p>
                <div className="agent-tools">
                  <span>Tools: DuckDuckGo Search</span>
                  <span>URL Validator</span>
                </div>
              </div>
            </div>

            <div className="agent-card">
              <div className="agent-avatar editor">✍️</div>
              <div className="agent-info">
                <h3>Chief Editor Agent</h3>
                <span className="agent-role">Editorial Synthesis & Framing</span>
                <p>
                  Synthesizes multi-source coverage into concise briefings and generates the signature 
                  <strong>"⚡ Why It's Trending Today"</strong> explanation for every top trend card.
                </p>
                <div className="agent-tools">
                  <span>Tools: LLM Synthesis</span>
                  <span>Markdown Formatter</span>
                </div>
              </div>
            </div>

            <div className="agent-card">
              <div className="agent-avatar critic">🛡️</div>
              <div className="agent-info">
                <h3>Critic Gatekeeper Agent</h3>
                <span className="agent-role">Quality Control & Audit Gatekeeper</span>
                <p>
                  Audits the briefing for factual grounding, clarity, and relevance. 
                  Enforces a strict <strong>score threshold of ≥ 8.5/10</strong>; dispatches with flat signals or low scores are suppressed.
                </p>
                <div className="agent-tools">
                  <span>Tools: Editorial Scoring Engine</span>
                  <span>Audit Logger</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: How We Run It (Execution Modes & CLI) */}
        <section id="how-we-run" className="trending-section">
          <div className="section-header-block">
            <span className="section-eyebrow"><Terminal size={14} /> RUNTIME & OPERATIONS</span>
            <h2>Execution Modes & CLI Commands</h2>
            <p>
              CLI commands for background sampling, daily briefings, and the local FastAPI server.
            </p>
          </div>

          <div className="commands-list">
            <div className="command-card">
              <div className="command-meta">
                <span className="cmd-badge">BACKGROUND SAMPLING</span>
                <h4>4-Hour Trend Velocity Ingestion</h4>
                <p>
                  Polls all 19+ active RSS feeds, extracts body text, dedupes intra-day articles, calculates rolling 6-day momentum, 
                  and records fresh <code>topic_snapshots</code> into Neon DB without sending emails.
                </p>
              </div>
              <div className="command-code-box">
                <code>python main.py --sample-now</code>
                <button
                  type="button"
                  className="copy-btn"
                  onClick={() => handleCopy("python main.py --sample-now", "sample")}
                  title="Copy command"
                >
                  {copiedCmd === "sample" ? <CheckCircle2 size={16} color="#22c55e" /> : <Copy size={16} />}
                </button>
              </div>
            </div>

            <div className="command-card">
              <div className="command-meta">
                <span className="cmd-badge briefing">DAILY BRIEFING</span>
                <h4>07:00 AM IST Executive Email Briefing</h4>
                <p>
                  Triggers the full 4-agent CrewAI editorial pipeline. Discovers top trends across the 4 key news domains, 
                  fact-checks evidence, runs Critic evaluation, and dispatches the HTML intelligence briefing.
                </p>
              </div>
              <div className="command-code-box">
                <code>python main.py --run-now</code>
                <button
                  type="button"
                  className="copy-btn"
                  onClick={() => handleCopy("python main.py --run-now", "briefing")}
                  title="Copy command"
                >
                  {copiedCmd === "briefing" ? <CheckCircle2 size={16} color="#22c55e" /> : <Copy size={16} />}
                </button>
              </div>
            </div>

            <div className="command-card">
              <div className="command-meta">
                <span className="cmd-badge daemon">BACKGROUND SCHEDULER</span>
                <h4>24/7 Autonomous Daemon</h4>
                <p>
                  Launches APScheduler in blocking mode to orchestrate both schedules simultaneously: 
                  every 4 hours for background sampling, and daily at 07:00 AM IST for the executive briefing.
                </p>
              </div>
              <div className="command-code-box">
                <code>python main.py --daemon</code>
                <button
                  type="button"
                  className="copy-btn"
                  onClick={() => handleCopy("python main.py --daemon", "daemon")}
                  title="Copy command"
                >
                  {copiedCmd === "daemon" ? <CheckCircle2 size={16} color="#22c55e" /> : <Copy size={16} />}
                </button>
              </div>
            </div>

            <div className="command-card">
              <div className="command-meta">
                <span className="cmd-badge api">FASTAPI SERVER</span>
                <h4>Real-Time Trends API & Proxy</h4>
                <p>
                  Starts the Uvicorn web server on port 8000. Provides <code>GET /api/trends</code> and <code>POST /api/trends/refresh</code> 
                  with automatic background feed polling every 2 hours while online.
                </p>
              </div>
              <div className="command-code-box">
                <code>python main.py --api --port 8000</code>
                <button
                  type="button"
                  className="copy-btn"
                  onClick={() => handleCopy("python main.py --api --port 8000", "api")}
                  title="Copy command"
                >
                  {copiedCmd === "api" ? <CheckCircle2 size={16} color="#22c55e" /> : <Copy size={16} />}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 6: System Technical Specs Table */}
        <section id="specs" className="trending-section">
          <div className="section-header-block">
            <span className="section-eyebrow"><Code2 size={14} /> SPECIFICATIONS</span>
            <h2>System Technical Architecture</h2>
            <p>Components powering the ingestion, intelligence, and presentation layers.</p>
          </div>

          <div className="specs-table-container">
            <table className="specs-table">
              <thead>
                <tr>
                  <th>Layer</th>
                  <th>Technology</th>
                  <th>Purpose</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Agent Framework</strong></td>
                  <td>CrewAI (Python 3.10+)</td>
                  <td>Orchestrates 4 agents for topic discovery, verification, editing, and auditing</td>
                </tr>
                <tr>
                  <td><strong>LLM Inference</strong></td>
                  <td>Google Gemini 2.5 / Groq (Llama-3.3) / Ollama</td>
                  <td>Event clustering, headline deduplication, and summary generation</td>
                </tr>
                <tr>
                  <td><strong>Primary Database</strong></td>
                  <td>Neon Serverless PostgreSQL</td>
                  <td>Stores articles, 6-day topic snapshots, and audit logs with connection pooling</td>
                </tr>
                <tr>
                  <td><strong>User & Catalog DB</strong></td>
                  <td>Supabase PostgreSQL</td>
                  <td>User authentication, RSS source catalog (<code>rss</code> table), and saved bookmarks</td>
                </tr>
                <tr>
                  <td><strong>Text & Media Scraper</strong></td>
                  <td>Trafilatura + BeautifulSoup4 + Feedparser</td>
                  <td>Full-article body extraction and OpenGraph metadata parsing</td>
                </tr>
                <tr>
                  <td><strong>Image Search Engine</strong></td>
                  <td>Wikimedia Commons API + Unsplash API</td>
                  <td>Finds context-specific images when feeds lack native OpenGraph images</td>
                </tr>
                <tr>
                  <td><strong>Web Verification</strong></td>
                  <td>DuckDuckGo Search API</td>
                  <td>Live internet search for primary source corroboration before publishing</td>
                </tr>
                <tr>
                  <td><strong>Web Dashboard</strong></td>
                  <td>Vite + React 19 + Framer Motion</td>
                  <td>Web interface with live topic navigation, filtering, and bookmarks</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* ---------- Neat Footer ---------- */}
      <Footer />
    </div>
  );
}
