import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Clock, Layers, ArrowRight } from "lucide-react";
import { getStories } from "../../api/fictionApi";
import "../../styles/Fiction.css";

export default function StoryLibrary() {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStories();
  }, []);

  async function loadStories() {
    try {
      setLoading(true);
      const res = await getStories(50);
      setStories(res.stories || []);
    } catch (err) {
      console.error("Failed to load stories:", err);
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
            <span className="fiction-badge">Library</span>
          </Link>
          <nav className="fiction-links">
            <Link to="/fiction" className="fiction-link">← Overview</Link>
            <Link to="/fiction/events" className="fiction-link">Events</Link>
            <Link to="/fiction/clusters" className="fiction-link">Clusters</Link>
            <Link to="/fiction/stories" className="fiction-link active">Stories</Link>
            <Link to="/fiction/evaluation" className="fiction-link">Evaluation</Link>
          </nav>
        </div>
      </header>

      <div className="fiction-section-title">
        <span>Story Library ({stories.length})</span>
      </div>

      {loading ? (
        <p style={{ color: "#64748b" }}>Loading novels...</p>
      ) : stories.length === 0 ? (
        <p style={{ color: "#64748b" }}>No stories available. Generate an arc from the overview page!</p>
      ) : (
        <div className="fiction-grid">
          {stories.map((st) => (
            <Link to={`/fiction/stories/${st.id}`} key={st.id} className="fiction-card">
              <div>
                <div className="fiction-card-tag">{st.genre}</div>
                <h3 className="fiction-card-title">{st.title}</h3>
                <p className="fiction-card-desc">
                  {st.synopsis ? st.synopsis.slice(0, 180) + "..." : "No synopsis provided."}
                </p>
              </div>

              <div className="fiction-card-footer">
                <span style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                  <Clock className="w-3.5 h-3.5" /> {st.reading_time_mins || 5} min read
                </span>
                <span>{st.chapter_count || 1} Chapters</span>
                <span style={{ color: "#38bdf8", fontWeight: 600 }}>Read Story →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
