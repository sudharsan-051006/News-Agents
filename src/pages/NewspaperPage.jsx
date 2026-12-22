import React, { forwardRef, memo, useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import HTMLFlipBook from "react-pageflip";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Mail,
  MailX,
  Newspaper,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import NewsChatbot from "../components/NewsChatbot";
import "../styles/Dashboard.css";
import "../styles/NewspaperPage.css";

const NewspaperSheet = memo(
  forwardRef(
    ({ page, pageIdx, totalPages, selectedEdition }, ref) => {
    const [brokenHeroImg, setBrokenHeroImg] = useState(false);
    const hero = page?.hero || null;
    const showHeroPhoto = Boolean(hero?.has_verified_photo && hero?.image_url && !brokenHeroImg);

    return (
      <div ref={ref} data-density="soft" className="newspaper-sheet">
        <div className="newspaper-sheet-scroll">
          <header className="newspaper-masthead">
            <a
              href="/dashboard"
              className="newspaper-masthead-brand"
              aria-label="Back to Elinity Dashboard"
            >
              {pageIdx === 0 ? (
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
              {selectedEdition.title}
              {selectedEdition.edition_date &&
              !String(selectedEdition.title || "").includes(selectedEdition.edition_date) &&
              !String(selectedEdition.title || "").includes(String(selectedEdition.edition_date).slice(0, 4))
                ? ` • ${selectedEdition.edition_date}`
                : ""}{" "}
              &bull; Page {pageIdx + 1} of {totalPages}
            </div>
          </header>

          {pageIdx === 0 && selectedEdition.editor_note && (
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
            {(page?.stories || []).map((st, sIdx) => (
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
        </div>
      </div>
    );
  })
);
NewspaperSheet.displayName = "NewspaperSheet";

export default function NewspaperPage() {
  const { id: paramId } = useParams();
  const bookRef = useRef(null);
  const [userId, setUserId] = useState(null);
  const [editions, setEditions] = useState([]);
  const [selectedEdition, setSelectedEdition] = useState(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [savingEmailPref, setSavingEmailPref] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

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

      const [{ data }, { data: prefRow }] = await Promise.all([
        supabase
          .from("daily_newspapers")
          .select("id, edition_date, title, editor_note, pages_json, drive_url, created_at")
          .eq("user_id", user.id)
          .order("edition_date", { ascending: false })
          .limit(14),
        supabase
          .from("user_interest_profiles")
          .select("daily_newspaper_email_enabled")
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);

      if (!mounted) return;
      if (typeof prefRow?.daily_newspaper_email_enabled === "boolean") {
        setEmailEnabled(prefRow.daily_newspaper_email_enabled);
      } else {
        setEmailEnabled(true);
      }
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

  const goToPage = useCallback(
    (nextIdx) => {
      const maxIdx = Math.max(0, (selectedEdition?.pages_json?.pages?.length || 3) - 1);
      const clamped = Math.max(0, Math.min(maxIdx, nextIdx));
      bookRef.current?.pageFlip()?.flip(clamped);
    },
    [selectedEdition]
  );

  const handleFlip = useCallback((e) => {
    setPageIndex(Number(e?.data ?? 0));
  }, []);

  const toggleEmailPref = useCallback(async () => {
    if (!userId || savingEmailPref) return;
    const nextVal = !emailEnabled;
    setEmailEnabled(nextVal);
    setSavingEmailPref(true);
    try {
      const { error } = await supabase
        .from("user_interest_profiles")
        .upsert(
          {
            user_id: userId,
            daily_newspaper_email_enabled: nextVal,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );
      if (error) {
        console.error("Failed to update daily email preference:", error);
        setEmailEnabled(!nextVal);
      }
    } catch (err) {
      console.error("Failed to update daily email preference:", err);
      setEmailEnabled(!nextVal);
    } finally {
      setSavingEmailPref(false);
    }
  }, [userId, emailEnabled, savingEmailPref]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "ArrowRight") bookRef.current?.pageFlip()?.flipNext();
      if (e.key === "ArrowLeft") bookRef.current?.pageFlip()?.flipPrev();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const pages = selectedEdition?.pages_json?.pages || [];

  return (
    <div className="newspaper-page">
      <div className="newspaper-shell">
        <div className="newspaper-controls-bar">
          
          <div className="newspaper-actions">
            <button
              type="button"
              className="newspaper-action-btn"
              disabled={pageIndex === 0}
              onClick={() => goToPage(pageIndex - 1)}
            >
              <ChevronLeft size={14} /> Prev Page
            </button>
            <button
              type="button"
              className="newspaper-action-btn"
              disabled={pageIndex >= Math.max(0, pages.length - 1)}
              onClick={() => goToPage(pageIndex + 1)}
            >
              Next Page <ChevronRight size={14} />
            </button>
            <button
              type="button"
              className={`newspaper-action-btn ${emailEnabled ? "email-on" : "email-off"}`}
              disabled={!userId || savingEmailPref}
              onClick={toggleEmailPref}
              title={
                emailEnabled
                  ? "Daily 7:30 AM newspaper email is ON (click to pause)"
                  : "Daily newspaper email is OFF (click to enable)"
              }
            >
              {emailEnabled ? <Mail size={14} /> : <MailX size={14} />}
              {emailEnabled ? "Daily Email: On" : "Daily Email: Off"}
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
        ) : !selectedEdition || pages.length === 0 ? (
          <div className="newspaper-sheet" style={{ textAlign: "center", padding: 48 }}>
            <Newspaper size={32} color="#ef4444" style={{ marginBottom: 10 }} />
            <h2 style={{ margin: "0 0 8px" }}>No Daily Newspaper Edition Yet</h2>
            <p style={{ margin: 0, color: "#a1a1aa", fontSize: 14 }}>
              Your personalized 3-page broadsheet is generated once daily at 7:30 AM IST based on your reading interests and delivered to your inbox.
            </p>
          </div>
        ) : (
          <div className="newspaper-stage newspaper-single-stage">
            <HTMLFlipBook
              key={`${selectedEdition.id}-${isMobile ? "m" : "d"}`}
              ref={bookRef}
              width={isMobile ? 340 : 1120}
              height={isMobile ? 720 : 860}
              size="stretch"
              minWidth={isMobile ? 280 : 760}
              maxWidth={isMobile ? 740 : 1180}
              minHeight={isMobile ? 480 : 580}
              maxHeight={isMobile ? 920 : 1040}
              showCover={false}
              drawShadow={!isMobile}
              maxShadowOpacity={isMobile ? 0 : 0.45}
              flippingTime={isMobile ? 450 : 650}
              useMouseEvents={true}
              mobileScrollSupport={true}
              usePortrait={true}
              onFlip={handleFlip}
            >
              {pages.map((pg, idx) => (
                <NewspaperSheet
                  key={`${selectedEdition.id}-pg-${idx}`}
                  page={pg}
                  pageIdx={idx}
                  totalPages={pages.length}
                  selectedEdition={selectedEdition}
                />
              ))}
            </HTMLFlipBook>
          </div>
        )}
      </div>

      <NewsChatbot userId={userId} />
    </div>
  );
}
