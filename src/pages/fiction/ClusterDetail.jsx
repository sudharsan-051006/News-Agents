import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { Layers, ArrowLeft, Sparkles, BookOpen } from "lucide-react";
import { getClusterById } from "../../api/fictionApi";
import "../../styles/Fiction.css";

export default function ClusterDetail() {
  const { clusterId } = useParams();
  const [cluster, setCluster] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCluster();
  }, [clusterId]);

  async function loadCluster() {
    try {
      setLoading(true);
      const res = await getClusterById(clusterId);
      setCluster(res);
    } catch (err) {
      console.error("Failed to load cluster details:", err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <div className="fiction-container"><p>Loading cluster...</p></div>;
  if (!cluster) return <div className="fiction-container"><p>Cluster not found.</p></div>;

  return (
    <div className="fiction-container">
      <header className="fiction-nav">
        <div className="fiction-nav-left">
          <Link to="/fiction/clusters" className="fiction-link">
            <ArrowLeft className="w-4 h-4" /> Back to Clusters
          </Link>
          <span className="fiction-brand">{cluster.name}</span>
        </div>
      </header>

      <div style={{ background: "#131722", padding: "1.75rem", borderRadius: "0.75rem", marginBottom: "2rem", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
        <div className="fiction-card-tag">{(cluster.domains || []).join(" • ")}</div>
        <h1 style={{ fontSize: "1.85rem", fontWeight: 800, color: "#fff", marginBottom: "0.75rem" }}>{cluster.name}</h1>
        <p style={{ color: "#94a3b8", lineHeight: 1.6 }}>{cluster.summary || cluster.theme}</p>
      </div>

      <div className="fiction-section-title">
        <span>Constituent Real-World Events ({(cluster.events || []).length})</span>
      </div>

      <div className="fiction-grid" style={{ marginBottom: "2.5rem" }}>
        {(cluster.events || []).map((e) => (
          <div key={e.id} className="fiction-card">
            <div>
              <div className="fiction-card-tag">{e.event_type}</div>
              <h3 className="fiction-card-title">{e.title}</h3>
              <p className="fiction-card-desc">{e.description}</p>
            </div>
            <div className="fiction-card-footer">
              <span>{e.event_date || "Recent"}</span>
              <span>{e.country || "Global"}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="fiction-section-title">
        <span>Generated Fictional Scenarios ({(cluster.scenarios || []).length})</span>
      </div>

      <div className="fiction-grid">
        {(cluster.scenarios || []).map((sc) => (
          <Link to={`/fiction/scenarios/${sc.id}`} key={sc.id} className="fiction-card">
            <div>
              <div className="fiction-card-tag">{sc.genre}</div>
              <h3 className="fiction-card-title">{sc.title}</h3>
              <p className="fiction-card-desc">{sc.logline}</p>
            </div>
            <div className="fiction-card-footer">
              <span style={{ color: "#38bdf8", fontWeight: 600 }}>Review Premise & Scores →</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
