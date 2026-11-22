import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Compass, ExternalLink, Calendar, MapPin, Search } from "lucide-react";
import { getEvents } from "../../api/fictionApi";
import "../../styles/Fiction.css";

export default function EventExplorer() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    loadEvents();
  }, []);

  async function loadEvents() {
    try {
      setLoading(true);
      const res = await getEvents(60);
      setEvents(res.events || []);
    } catch (err) {
      console.error("Failed to load events:", err);
    } finally {
      setLoading(false);
    }
  }

  const filtered = events.filter((e) =>
    (e.title || "").toLowerCase().includes(filter.toLowerCase()) ||
    (e.description || "").toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="fiction-container">
      <header className="fiction-nav">
        <div className="fiction-nav-left">
          <Link to="/fiction" className="fiction-brand">
            <span>Elinity Fiction</span>
            <span className="fiction-badge">Events</span>
          </Link>
          <nav className="fiction-links">
            <Link to="/fiction" className="fiction-link">← Overview</Link>
            <Link to="/fiction/events" className="fiction-link active">Events</Link>
            <Link to="/fiction/clusters" className="fiction-link">Clusters</Link>
            <Link to="/fiction/stories" className="fiction-link">Stories</Link>
            <Link to="/fiction/evaluation" className="fiction-link">Evaluation</Link>
          </nav>
        </div>

        <div style={{ position: "relative" }}>
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search extracted events..."
            style={{
              background: "#131722",
              border: "1px solid rgba(255, 255, 255, 0.15)",
              borderRadius: "0.375rem",
              padding: "0.5rem 1rem",
              color: "#fff",
              fontSize: "0.85rem",
              width: "260px",
            }}
          />
        </div>
      </header>

      <div className="fiction-section-title">
        <span>Extracted Real-World Events ({filtered.length})</span>
      </div>

      {loading ? (
        <p style={{ color: "#64748b" }}>Loading events...</p>
      ) : (
        <div className="fiction-grid">
          {filtered.map((ev) => (
            <div key={ev.id} className="fiction-card">
              <div>
                <div className="fiction-card-tag">{ev.event_type || "NEWS_EVENT"}</div>
                <h3 className="fiction-card-title">{ev.title}</h3>
                <p className="fiction-card-desc">{ev.description}</p>
              </div>

              <div className="fiction-card-footer">
                <span style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                  <Calendar className="w-3.5 h-3.5" /> {ev.event_date || "Recent"}
                </span>
                <span>{ev.country || "Global"}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
