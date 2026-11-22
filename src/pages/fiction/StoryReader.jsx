import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  RotateCcw,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Users,
} from "lucide-react";
import { getStoryById, regenerateChapter, generateChapter } from "../../api/fictionApi";
import "../../styles/Fiction.css";

export default function StoryReader() {
  const { storyId } = useParams();
  const [story, setStory] = useState(null);
  const [selectedChapterIndex, setSelectedChapterIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isRegenerating, setIsRegenerating] = useState(false);

  useEffect(() => {
    loadStory();
  }, [storyId]);

  async function loadStory() {
    try {
      setLoading(true);
      const res = await getStoryById(storyId);
      setStory(res);
    } catch (err) {
      console.error("Failed to load story:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegenerate(chapterId) {
    if (!confirm("Regenerate this chapter with fresh prose while preserving continuity?")) return;
    try {
      setIsRegenerating(true);
      await regenerateChapter(chapterId);
      await loadStory();
      alert("Chapter regenerated successfully!");
    } catch (err) {
      alert(`Regeneration failed: ${err.message}`);
    } finally {
      setIsRegenerating(false);
    }
  }

  if (loading) return <div className="fiction-container"><p>Opening novel...</p></div>;
  if (!story) return <div className="fiction-container"><p>Story not found.</p></div>;

  const chapters = story.chapters || [];
  const currentChapter = chapters[selectedChapterIndex] || chapters[0] || {};
  const characters = story.characters || [];
  const sourceEvents = story.source_events || [];

  return (
    <div className="fiction-container">
      {/* Top Navigation */}
      <header className="fiction-nav">
        <div className="fiction-nav-left">
          <Link to="/fiction/stories" className="fiction-link">
            <ArrowLeft className="w-4 h-4" /> Back to Library
          </Link>
          <span className="fiction-brand">{story.title}</span>
        </div>

        <div style={{ display: "flex", gap: "0.75rem" }}>
          {currentChapter.id && (
            <button
              onClick={() => handleRegenerate(currentChapter.id)}
              disabled={isRegenerating}
              className="fiction-btn fiction-btn-secondary"
              style={{ padding: "0.45rem 0.9rem", fontSize: "0.85rem" }}
            >
              {isRegenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Rewriting...
                </>
              ) : (
                <>
                  <RotateCcw className="w-3.5 h-3.5" /> Regenerate Chapter
                </>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Mandatory Fiction Disclaimer Banner */}
      <div className="fiction-disclaimer-box">
        <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
        <div>
          <strong>MANDATORY FICTION DISCLAIMER:</strong> {story.disclaimer}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: "2.5rem" }}>
        {/* Main Reader Column */}
        <div className="reader-wrapper">
          {/* Chapter Selector Tabs */}
          <div style={{ display: "flex", gap: "0.5rem", overflowX: "auto", borderBottom: "1px solid rgba(255, 255, 255, 0.08)", paddingBottom: "0.75rem", marginBottom: "2rem" }}>
            {chapters.map((ch, idx) => (
              <button
                key={ch.id || idx}
                onClick={() => setSelectedChapterIndex(idx)}
                style={{
                  background: selectedChapterIndex === idx ? "#6366f1" : "#131722",
                  color: "#fff",
                  border: "none",
                  borderRadius: "0.375rem",
                  padding: "0.5rem 1rem",
                  fontSize: "0.85rem",
                  fontWeight: selectedChapterIndex === idx ? 700 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                Chapter {ch.chapter_number}: {ch.title}
              </button>
            ))}
          </div>

          {/* Chapter Header */}
          <div style={{ marginBottom: "2.5rem" }}>
            <div style={{ fontSize: "0.9rem", color: "#818cf8", textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
              Chapter {currentChapter.chapter_number}
            </div>
            <h1 style={{ fontSize: "2.5rem", fontWeight: 800, color: "#fff", lineHeight: 1.2, marginBottom: "1rem" }}>
              {currentChapter.title}
            </h1>
            {currentChapter.summary && (
              <div style={{ background: "rgba(255, 255, 255, 0.03)", borderLeft: "3px solid #6366f1", padding: "0.75rem 1rem", fontSize: "0.9rem", color: "#94a3b8", fontStyle: "italic", marginBottom: "2rem" }}>
                {currentChapter.summary}
              </div>
            )}
          </div>

          {/* Chapter Prose */}
          <div className="reader-prose">
            {(currentChapter.content || "").split("\n\n").map((para, pIdx) => (
              <p key={pIdx}>{para}</p>
            ))}
          </div>

          {/* MANDATORY SOURCE TRANSPARENCY SECTION */}
          <section className="transparency-section">
            <h3 style={{ fontSize: "1.3rem", fontWeight: 700, color: "#fff", display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              Source Transparency & Fact Verification
            </h3>
            <p style={{ fontSize: "0.88rem", color: "#94a3b8", lineHeight: 1.5, marginBottom: "1.25rem" }}>
              In accordance with Elinity's strict fact-fiction integrity policy, the following section itemizes the actual real-world news events that inspired this fiction, alongside the fictional narrative transformations made by the engine:
            </p>

            {sourceEvents.length === 0 ? (
              <p style={{ color: "#64748b", fontSize: "0.85rem" }}>No source event links recorded.</p>
            ) : (
              sourceEvents.map((se) => (
                <div key={se.event_id} className="transparency-event-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.4rem" }}>
                    <h5 style={{ fontSize: "0.95rem", fontWeight: 700, color: "#fff" }}>{se.title}</h5>
                    <span style={{ fontSize: "0.75rem", background: "rgba(255, 255, 255, 0.08)", padding: "0.15rem 0.5rem", borderRadius: "0.25rem", color: "#94a3b8" }}>
                      {se.event_date || "Recent"}
                    </span>
                  </div>
                  <p style={{ fontSize: "0.85rem", color: "#cbd5e1", marginBottom: "0.6rem" }}>{se.description}</p>
                  <div style={{ fontSize: "0.8rem", color: "#38bdf8", marginBottom: "0.5rem" }}>
                    <strong>Fictional Adaptation:</strong> {se.fictional_transformation}
                  </div>

                  {(se.sources || []).map((src, sIdx) => (
                    <div key={sIdx} style={{ fontSize: "0.78rem", color: "#64748b", display: "flex", alignItems: "center", gap: "0.3rem" }}>
                      <span>Source: <strong>{src.publisher}</strong></span>
                      {src.source_url && (
                        <a href={src.source_url} target="_blank" rel="noreferrer" style={{ color: "#818cf8", display: "flex", alignItems: "center", gap: "0.2rem" }}>
                          View Report <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ))
            )}
          </section>
        </div>

        {/* Story Bible Sidebar */}
        <div>
          <div style={{ background: "#131722", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "0.75rem", padding: "1.25rem", position: "sticky", top: "2rem" }}>
            <h4 style={{ fontSize: "1rem", fontWeight: 700, color: "#fff", display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "1rem" }}>
              <Users className="w-4 h-4 text-indigo-400" />
              Story Bible & Continuity
            </h4>

            <div style={{ marginBottom: "1.25rem" }}>
              <div style={{ fontSize: "0.75rem", color: "#64748b", textTransform: "uppercase" }}>Setting</div>
              <div style={{ fontSize: "0.85rem", color: "#cbd5e1", marginTop: "0.2rem" }}>{story.world_setting || "Global"}</div>
            </div>

            <div style={{ marginBottom: "1.25rem" }}>
              <div style={{ fontSize: "0.75rem", color: "#64748b", textTransform: "uppercase" }}>Central Conflict</div>
              <div style={{ fontSize: "0.85rem", color: "#cbd5e1", marginTop: "0.2rem" }}>{story.central_conflict}</div>
            </div>

            <div>
              <div style={{ fontSize: "0.75rem", color: "#64748b", textTransform: "uppercase", marginBottom: "0.5rem" }}>Fictional Characters</div>
              {characters.map((c) => (
                <div key={c.id} style={{ marginBottom: "0.85rem", paddingBottom: "0.5rem", borderBottom: "1px solid rgba(255, 255, 255, 0.04)" }}>
                  <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "#fff" }}>{c.name}</div>
                  <div style={{ fontSize: "0.75rem", color: "#818cf8" }}>{c.role}</div>
                  <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "0.2rem" }}>{c.description}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
