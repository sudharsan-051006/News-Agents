import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Layers, ArrowRight } from "lucide-react";
import { getClusters } from "../../api/fictionApi";
import "../../styles/Fiction.css";

export default function ClusterExplorer() {
  const [clusters, setClusters] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadClusters();
  }, []);

  async function loadClusters() {
    try {
      setLoading(true);
      const res = await getClusters(40);
      setClusters(res.clusters || []);
    } catch (err) {
      console.error("Failed to load clusters:", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fiction-container">
      <header className="fiction-nav">
        <div className="fiction-nav-left">
          <Link to="/fiction" className="fiction-brand">
            <span>Elinity Fiction</span>
            <span className="fiction-badge">Clusters</span>
          </Link>
          <nav className="fiction-links">
            <Link to="/fiction" className="fiction-link">← Overview</Link>
            <Link to="/fiction/events" className="fiction-link">Events</Link>
            <Link to="/fiction/clusters" className="fiction-link active">Clusters</Link>
            <Link to="/fiction/stories" className="fiction-link">Stories</Link>
            <Link to="/fiction/evaluation" className="fiction-link">Evaluation</Link>
          </nav>
        </div>
      </header>

      <div className="fiction-section-title">
        <span>Narrative Event Clusters ({clusters.length})</span>
      </div>

      {loading ? (
        <p style={{ color: "#64748b" }}>Loading clusters...</p>
      ) : (
        <div className="fiction-grid">
          {clusters.map((c) => (
            <Link to={`/fiction/clusters/${c.id}`} key={c.id} className="fiction-card">
              <div>
                <div className="fiction-card-tag">{(c.domains || []).join(" • ")}</div>
                <h3 className="fiction-card-title">{c.name}</h3>
                <p className="fiction-card-desc">{c.summary || c.theme}</p>
              </div>

              <div className="fiction-card-footer">
                <span>{c.event_count || 3} Events Connected</span>
                <span style={{ color: "#818cf8", fontWeight: 600 }}>Explore Scenarios →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
