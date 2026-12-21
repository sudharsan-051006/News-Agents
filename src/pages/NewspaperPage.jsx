import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Newspaper,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import NewsChatbot from "../components/NewsChatbot";
import "../styles/Dashboard.css";
import "../styles/NewspaperPage.css";

export default function NewspaperPage() {
  const { id: paramId } = useParams();
  const [userId, setUserId] = useState(null);
  const [userEmail, setUserEmail] = useState("");
  const [editions, setEditions] = useState([]);
  const [selectedEdition, setSelectedEdition] = useState(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [brokenHeroImg, setBrokenHeroImg] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      const { data: authData } = await supabase.auth.getUser();
      const user = authData?.user;
      if (!user || !mounted) {
        setLoading(false);
        return;
      }
      setUserId(user.id);
      setUserEmail(user.email || "");

      const { data } = await supabase
        .from("daily_newspapers")
        .select("id, edition_date, title, editor_note, pages_json, drive_url, created_at")
        .eq("user_id", user.id)
        .order("edition_date", { ascending: false })
        .limit(14);

      if (!mounted) return;
      const list = Array.isArray(data) ? data : [];
      setEditions(list);
      const match = paramId ? list.find((e) => e.id === paramId) : list[0];
      setSelectedEdition(match || list[0] || null);
      setPageIndex(0);
      setLoading(false);
    }
    load();
    return () => {
      mounted = false;
    };
  }, [paramId]);

  useEffect(() => {
    setBrokenHeroImg(false);
  }, [pageIndex, selectedEdition?.id]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "ArrowRight") setPageIndex((p) => Math.min(2, p + 1));
      if (e.key === "ArrowLeft") setPageIndex((p) => Math.max(0, p - 1));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const pages = selectedEdition?.pages_json?.pages || [];
  const currentPage = pages[pageIndex] || null;
  const hero = currentPage?.hero || null;
  const showHeroPhoto = Boolean(hero?.has_verified_photo && hero?.image_url && !brokenHeroImg);

  return (
    <div className="newspaper-page">
      <div className="newspaper-shell">
        <div className="newspaper-controls-bar">
          <div className="newspaper-page-tabs" role="tablist" aria-label="Newspaper pages">
            {[
              { idx: 0, label: "Page 1 • Front Page" },
              { idx: 1, label: "Page 2 • Your Interests" },
              { idx: 2, label: "Page 3 • Radar & Bytes" },
            ].map((t) => (
              <button
                key={t.idx}
                type="button"
                role="tab"
                aria-selected={pageIndex === t.idx}
                className={`newspaper-tab-btn${pageIndex === t.idx ? " active" : ""}`}
                onClick={() => setPageIndex(t.idx)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="newspaper-actions">
            <button
              type="button"
              className="newspaper-action-btn"
              disabled={pageIndex === 0}
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
            >
              <ChevronLeft size={14} /> Prev Page
            </button>
            <button
              type="button"
              className="newspaper-action-btn"
              disabled={pageIndex >= Math.max(0, pages.length - 1)}
              onClick={() => setPageIndex((p) => Math.min(pages.length - 1, p + 1))}
            >
              Next Page <ChevronRight size={14} />
            </button>
            {selectedEdition?.drive_url && (
              <a
                href={selectedEdition.drive_url}
                target="_blank"
                rel="noopener noreferrer"
                className="newspaper-action-btn primary"
              >
                <Download size={14} /> 3-Page PDF
              </a>
            )}
          </div>
        </div>

        {editions.length > 1 && (
          <div className="newspaper-archive-strip">
            <span style={{ fontSize: 12, color: "#a1a1aa" }}>Editions:</span>
            {editions.map((ed) => (
              <button
                key={ed.id}
                type="button"
                className={`newspaper-tab-btn${selectedEdition?.id === ed.id ? " active" : ""}`}
                onClick={() => {
                  setSelectedEdition(ed);
                  setPageIndex(0);
                }}
              >
                {ed.edition_date}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="newspaper-sheet" style={{ textAlign: "center", padding: 48, color: "#a1a1aa" }}>
            Loading your daily 3-page newspaper...
          </div>
        ) : !selectedEdition || !currentPage ? (
          <div className="newspaper-sheet" style={{ textAlign: "center", padding: 48 }}>
            <Newspaper size={32} color="#ef4444" style={{ marginBottom: 10 }} />
            <h2 style={{ margin: "0 0 8px" }}>No Daily Newspaper Edition Yet</h2>
            <p style={{ margin: 0, color: "#a1a1aa", fontSize: 14 }}>
              Your personalized 3-page broadsheet is generated once daily at 7:30 AM IST based on your reading interests and delivered to your inbox.
            </p>
          </div>
        ) : (
          <div className="newspaper-stage">
            <article key={`${selectedEdition.id}-${pageIndex}`} className="newspaper-sheet">
              <header className="newspaper-masthead">
                <a href="/dashboard" className="newspaper-masthead-brand" aria-label="Back to Elinity Dashboard">
                  {pageIndex === 0 ? (
                    <img
                      src="/logo.png"
                      alt="Elinity"
                      className="newspaper-masthead-logo"
                    />
                  ) : (
                    <span className="special-e newspaper-e-logo" aria-label="Elinity">
                      <span></span>
                      <span></span>
                      <span></span>
                    </span>
                  )}
                </a>
                <div className="newspaper-masthead-meta">
                  {selectedEdition.title} &bull; {selectedEdition.edition_date} &bull; Page {pageIndex + 1} of {pages.length}
                </div>
              </header>

              {pageIndex === 0 && selectedEdition.editor_note && (
                <div className="newspaper-editor-note">
                  <strong style={{ color: "#ef4444" }}>Editor&apos;s Note:</strong>{" "}
                  {selectedEdition.editor_note}
                </div>
              )}

              {hero && (
                <section className={`newspaper-hero${showHeroPhoto ? " with-photo" : ""}`}>
                  {showHeroPhoto && (
                    <img
                      src={hero.image_url}
                      alt={hero.title || "Lead story"}
                      className="newspaper-hero-photo"
                      onError={() => setBrokenHeroImg(true)}
                    />
                  )}
                  <div>
                    <h2>{hero.title}</h2>
                    <p className="newspaper-story-body">{hero.summary}</p>
                    {hero.link && (
                      <a
                        href={hero.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="newspaper-read-link"
                      >
                        Source <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </section>
              )}

              <section className="newspaper-columns">
                {(currentPage.stories || []).map((st, sIdx) => (
                  <div key={`${st.title}-${sIdx}`} className="newspaper-col-card">
                    <h3>{st.title}</h3>
                    <p className="newspaper-story-body">{st.summary}</p>
                    {st.link && (
                      <a
                        href={st.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="newspaper-read-link"
                      >
                        Source <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                ))}
              </section>
            </article>
          </div>
        )}
      </div>

      <NewsChatbot userId={userId} />
    </div>
  );
}
