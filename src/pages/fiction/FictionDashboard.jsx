import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Sparkles,
  BookOpen,
  Compass,
  Layers,
  ArrowRight,
  AlertTriangle,
  Play,
  Clock,
  CheckCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  getStories,
  getClusters,
  triggerGeneration,
  getJobStatus,
} from "../../api/fictionApi";
import "../../styles/Fiction.css";

export default function FictionDashboard() {
  const [stories, setStories] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeJob, setActiveJob] = useState(null);
  const [jobProgress, setJobProgress] = useState(0);
  const [jobStage, setJobStage] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const [storyRes, clusterRes] = await Promise.all([
        getStories(6),
        getClusters(6),
      ]);
      setStories(storyRes.stories || []);
      setClusters(clusterRes.clusters || []);
    } catch (err) {
      console.error("Failed to load fiction dashboard data:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleStartGeneration() {
    try {
      setIsGenerating(true);
      const res = await triggerGeneration();
      setActiveJob(res.job_id);
      pollJob(res.job_id);
    } catch (err) {
      alert(`Generation trigger failed: ${err.message}`);
      setIsGenerating(false);
    }
  }

  function pollJob(jobId) {
    const interval = setInterval(async () => {
      try {
        const job = await getJobStatus(jobId);
        setJobProgress(job.progress_pct || 0);
        setJobStage(job.current_stage || "Processing...");

        if (job.status === "COMPLETED" || job.status === "FAILED") {
          clearInterval(interval);
          setIsGenerating(false);
          setActiveJob(null);
          loadData();
          if (job.status === "COMPLETED") {
            alert("New Fiction Arc successfully generated and architected!");
          } else {
            alert(`Pipeline run failed: ${job.error_message || "Unknown error"}`);
          }
        }
      } catch (e) {
        console.error("Job poll error:", e);
      }
    }, 2500);
  }

  return (
    <div className="fiction-container">
      {/* Top Navigation */}
      <header className="fiction-nav">
        <div className="fiction-nav-left">
          <Link to="/fiction" className="fiction-brand">
            <Sparkles className="w-6 h-6 text-indigo-400" />
            <span>Elinity Fiction</span>
            <span className="fiction-badge">Engine</span>
          </Link>
          <nav className="fiction-links">
            <Link to="/dashboard" className="fiction-link">
              ← News Radar
            </Link>
            <Link to="/fiction" className="fiction-link active">
              Overview
            </Link>
            <Link to="/fiction/events" className="fiction-link">
              <Compass className="w-4 h-4" /> Events
            </Link>
            <Link to="/fiction/clusters" className="fiction-link">
              <Layers className="w-4 h-4" /> Clusters
            </Link>
            <Link to="/fiction/stories" className="fiction-link">
              <BookOpen className="w-4 h-4" /> Story Library
            </Link>
          </nav>
        </div>
      </header>

      {/* Mandatory Fact/Fiction Distinction Alert */}
      <div className="fiction-disclaimer-box">
        <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
        <div>
          <strong>MANDATORY FACT-FICTION SEPARATION:</strong> Stories in this
          engine are creative fictional works inspired by real news events. The
          narrative connections, characters, and plot lines are invented and do
          NOT imply that real-world events are causally related. Real people are
          never depicted committing fictional crimes.
        </div>
      </div>

      {/* Hero Section */}
      <section className="fiction-hero">
        <div className="fiction-hero-content">
          <h1 className="fiction-hero-title">
            Real News Turned into Interconnected Novels
          </h1>
          <p className="fiction-hero-subtitle">
            Autonomous narrative architecture extracting verifiable world events,
            identifying multi-hop thematic tensions, and weaving multi-chapter
            speculative thrillers while maintaining strict factual transparency.
          </p>
          <div style={{ display: "flex", gap: "1rem" }}>
            <button
              onClick={handleStartGeneration}
              disabled={isGenerating}
              className="fiction-btn"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Generating Arc...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> Generate New Fiction Arc
                </>
              )}
            </button>
            <Link to="/fiction/stories" className="fiction-btn fiction-btn-secondary">
              Browse Library ({stories.length})
            </Link>
          </div>
        </div>
      </section>

      {/* Active Job Progress */}
      {isGenerating && (
        <div className="progress-banner">
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}>
            <span>Stage: <strong>{jobStage}</strong></span>
            <span>{jobProgress}%</span>
          </div>
          <div className="progress-bar-container">
            <div className="progress-bar-fill" style={{ width: `${jobProgress}%` }} />
          </div>
        </div>
      )}

      {/* Featured Stories */}
      <section>
        <div className="fiction-section-title">
          <span>Featured Generated Stories</span>
          <Link to="/fiction/stories" className="fiction-link">
            View All →
          </Link>
        </div>

        {loading ? (
          <p style={{ color: "#64748b" }}>Loading novels...</p>
        ) : stories.length === 0 ? (
          <div style={{ padding: "2rem", background: "#131722", borderRadius: "0.75rem", textAlign: "center" }}>
            <BookOpen className="w-10 h-10 text-gray-500 mx-auto mb-2" />
            <p>No stories generated yet. Click "Generate New Fiction Arc" above to create your first novel!</p>
          </div>
        ) : (
          <div className="fiction-grid">
            {stories.map((story) => (
              <Link to={`/fiction/stories/${story.id}`} key={story.id} className="fiction-card">
                <div>
                  <div className="fiction-card-tag">{story.genre}</div>
                  <h3 className="fiction-card-title">{story.title}</h3>
                  <p className="fiction-card-desc">
                    {story.synopsis ? story.synopsis.slice(0, 160) + "..." : "No synopsis available."}
                  </p>
                </div>
                <div className="fiction-card-footer">
                  <span style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                    <Clock className="w-3.5 h-3.5" /> {story.reading_time_mins || 5} min read
                  </span>
                  <span>{story.chapter_count || 1} Chapters</span>
                  <span style={{ color: "#38bdf8", fontWeight: 600 }}>Read →</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Narrative Clusters */}
      <section>
        <div className="fiction-section-title">
          <span>Recent Event Clusters</span>
          <Link to="/fiction/clusters" className="fiction-link">
            Explore All Clusters →
          </Link>
        </div>

        <div className="fiction-grid">
          {clusters.map((cluster) => (
            <Link to={`/fiction/clusters/${cluster.id}`} key={cluster.id} className="fiction-card">
              <div>
                <div className="fiction-card-tag">{(cluster.domains || []).join(" • ")}</div>
                <h3 className="fiction-card-title">{cluster.name}</h3>
                <p className="fiction-card-desc">{cluster.theme}</p>
              </div>
              <div className="fiction-card-footer">
                <span>{cluster.event_count || 3} Real Events</span>
                <span style={{ color: "#818cf8" }}>View Scenarios →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
