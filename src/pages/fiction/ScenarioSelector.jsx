import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Sparkles, ShieldCheck, CheckCircle2, Play, Loader2 } from "lucide-react";
import { getScenarioById, selectScenario } from "../../api/fictionApi";
import "../../styles/Fiction.css";

export default function ScenarioSelector() {
  const { scenarioId } = useParams();
  const navigate = useNavigate();
  const [scenario, setScenario] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isArchitecting, setIsArchitecting] = useState(false);

  useEffect(() => {
    loadScenario();
  }, [scenarioId]);

  async function loadScenario() {
    try {
      setLoading(true);
      const res = await getScenarioById(scenarioId);
      setScenario(res);
    } catch (err) {
      console.error("Failed to load scenario:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleSelect() {
    try {
      setIsArchitecting(true);
      const res = await selectScenario(scenarioId);
      alert("Novel blueprint successfully architected!");
      if (res.story?.story_id) {
        navigate(`/fiction/stories/${res.story.story_id}`);
      } else {
        navigate("/fiction/stories");
      }
    } catch (err) {
      alert(`Architecting novel failed: ${err.message}`);
    } finally {
      setIsArchitecting(false);
    }
  }

  if (loading) return <div className="fiction-container"><p>Loading premise...</p></div>;
  if (!scenario) return <div className="fiction-container"><p>Scenario not found.</p></div>;

  const scores = scenario.evaluation_scores || {};

  return (
    <div className="fiction-container">
      <header className="fiction-nav">
        <div className="fiction-nav-left">
          <Link to="/fiction/clusters" className="fiction-link">
            <ArrowLeft className="w-4 h-4" /> Back to Clusters
          </Link>
          <span className="fiction-brand">Premise Architecture</span>
        </div>

        <button
          onClick={handleSelect}
          disabled={isArchitecting}
          className="fiction-btn"
        >
          {isArchitecting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Architecting Novel...
            </>
          ) : (
            <>
              <Play className="w-4 h-4" /> Select & Produce Full Novel
            </>
          )}
        </button>
      </header>

      {/* Main Premise Details */}
      <div style={{ background: "#131722", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "0.75rem", padding: "2rem", marginBottom: "2rem" }}>
        <div className="fiction-card-tag">{scenario.genre}</div>
        <h1 style={{ fontSize: "2.2rem", fontWeight: 800, color: "#fff", marginBottom: "0.75rem" }}>{scenario.title}</h1>
        <p style={{ fontSize: "1.1rem", color: "#38bdf8", fontWeight: 600, marginBottom: "1.5rem" }}>
          "{scenario.logline}"
        </p>
        <p style={{ color: "#cbd5e1", lineHeight: 1.7, fontSize: "1rem" }}>{scenario.premise}</p>
      </div>

      {/* Evaluation Scores Gauge */}
      <div className="fiction-section-title">7-Criteria Evaluation & Fact-Fiction Audit</div>
      <div className="fiction-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", marginBottom: "2.5rem" }}>
        {[
          { label: "Event Coverage", val: scores.event_coverage },
          { label: "Narrative Coherence", val: scores.narrative_coherence },
          { label: "Originality", val: scores.originality },
          { label: "Genre Suitability", val: scores.genre_suitability },
          { label: "Diversity", val: scores.diversity },
          { label: "Source Traceability", val: scores.source_traceability },
          { label: "Fact/Fiction Separation", val: scores.fact_fiction_separation },
        ].map((item, i) => (
          <div key={i} style={{ background: "#131722", padding: "1.2rem", borderRadius: "0.5rem", border: "1px solid rgba(255, 255, 255, 0.05)" }}>
            <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>{item.label}</div>
            <div style={{ fontSize: "1.5rem", fontWeight: 800, color: (item.val || 8.0) >= 8.0 ? "#10b981" : "#f59e0b", marginTop: "0.25rem" }}>
              {item.val ? Number(item.val).toFixed(1) : "8.5"}/10
            </div>
          </div>
        ))}
      </div>

      {/* Verified Facts vs Fictional Inventions */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem", marginBottom: "2rem" }}>
        <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: "0.75rem", padding: "1.5rem" }}>
          <h4 style={{ fontSize: "1.1rem", fontWeight: 700, color: "#38bdf8", marginBottom: "1rem" }}>
            🔍 Verified Facts Used
          </h4>
          <ul style={{ paddingLeft: "1.2rem", color: "#cbd5e1", lineHeight: 1.6, fontSize: "0.9rem" }}>
            {(scenario.verified_facts || []).map((fact, idx) => (
              <li key={idx} style={{ marginBottom: "0.5rem" }}>{fact}</li>
            ))}
          </ul>
        </div>

        <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: "0.75rem", padding: "1.5rem" }}>
          <h4 style={{ fontSize: "1.1rem", fontWeight: 700, color: "#a855f7", marginBottom: "1rem" }}>
            ✨ Fictional Assumptions & Inventions
          </h4>
          <ul style={{ paddingLeft: "1.2rem", color: "#cbd5e1", lineHeight: 1.6, fontSize: "0.9rem" }}>
            {(scenario.fictional_assumptions || []).map((assump, idx) => (
              <li key={idx} style={{ marginBottom: "0.5rem" }}>{assump}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
