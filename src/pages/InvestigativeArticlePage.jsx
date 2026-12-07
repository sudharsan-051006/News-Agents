import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  Flame,
  Newspaper,
  Share2,
  ShieldCheck,
  Tv,
  Zap,
} from "lucide-react";
import { neonSql } from "../neonClient";
import { getTrends } from "../api/trendsApi";
import { useResumeScroll } from "../utils/resumeState";
import NewsChatbot from "../components/NewsChatbot";
import "../styles/InvestigativeArticle.css";

function parseReferences(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function renderInlineBold(text) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

function renderReportMarkdown(summary) {
  const lines = String(summary || "").split(/\r?\n/);
  const blocks = [];
  let listItems = [];

  const flushList = (keyPrefix) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={`${keyPrefix}-ul`}>
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineBold(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`b-${idx}`);
      return;
    }
    if (line.startsWith("### ") || line.startsWith("## ")) {
      flushList(`h-${idx}`);
      blocks.push(<h2 key={`h-${idx}`}>{line.replace(/^#{2,3}\s+/, "")}</h2>);
      return;
    }
    if (line.startsWith("•") || line.startsWith("- ") || line.startsWith("* ")) {
      listItems.push(line.replace(/^[•\-*]\s*/, ""));
      return;
    }
    flushList(`p-${idx}`);
    blocks.push(<p key={`p-${idx}`}>{renderInlineBold(line)}</p>);
  });

  flushList("end");
  return blocks;
}

function ArticleSkeleton() {
  return (
    <div className="ia-skeleton" aria-busy="true" aria-label="Loading investigative report">
      <div className="ia-sk tag" />
      <div className="ia-sk title" />
      <div className="ia-sk title short" />
      <div className="ia-sk meta" />
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <div key={n} className={`ia-sk line${n % 3 === 2 ? " short" : ""}`} />
      ))}
    </div>
  );
}

export default function InvestigativeArticlePage() {
  const { id } = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const progressRef = useRef(null);

  // Come back to the same spot after a refresh
  useResumeScroll(`page:article:${id}`, !loading);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setArticle(null);
    setCoverFailed(false);

    (async () => {
      try {
        let row = null;
        if (neonSql) {
          if (id === "latest") {
            const rows = await neonSql`
              SELECT id, topic_name, pillar, velocity_score, summary, why_trending, image_url, reference_articles, created_at
              FROM topic_snapshots
              WHERE summary IS NOT NULL
              ORDER BY created_at DESC
              LIMIT 1
            `;
            row = rows?.[0] || null;
          } else if (/^\d+$/.test(String(id || ""))) {
            const numericId = Number(id);
            const rows = await neonSql`
              SELECT id, topic_name, pillar, velocity_score, summary, why_trending, image_url, reference_articles, created_at
              FROM topic_snapshots
              WHERE id = ${numericId}
              LIMIT 1
            `;
            row = rows?.[0] || null;
          }
        }

        if (!row) {
          const data = await getTrends(100);
          const list = Array.isArray(data?.trends) ? data.trends : Array.isArray(data) ? data : [];
          row =
            id === "latest"
              ? list[0]
              : list.find((t) => String(t.id) === String(id)) || null;
        }

        if (!cancelled) {
          if (!row) {
            setError("Investigative dossier not found or may have expired.");
          } else {
            setArticle(row);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Unable to load investigative report.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id]);

  // Reading progress bar
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const bar = progressRef.current;
      if (!bar) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [article]);

  const handleShare = async () => {
    const url = window.location.href;
    const title = article?.topic_name || "Elinity Investigative Report";
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore user cancel
    }
  };

  const refs = parseReferences(article?.reference_articles).filter((r) => r?.url || r?.link);
  const bodyText = article?.summary || article?.why_trending || "";
  const readMinutes = useMemo(
    () => Math.max(1, Math.round(String(bodyText).split(/\s+/).filter(Boolean).length / 220)),
    [bodyText]
  );
  // When there is a full report, show "why it's trending" as a highlighted lead-in
  const showTrendingCallout = Boolean(article?.summary && article?.why_trending);
  const created = article?.created_at ? new Date(article.created_at) : null;

  return (
    <div className="ia-page">
      <div className="ia-progress" aria-hidden="true">
        <div className="ia-progress-bar" ref={progressRef} />
      </div>

      <header className="ia-topbar">
        <div className="ia-topbar-inner">
          <div className="ia-topbar-left">
            <Link to="/dashboard" className="ia-brand" aria-label="Elinity home">
              <span className="ia-brand-e" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              linity
            </Link>
            <Link to="/dashboard" className="ia-pill">
              <ArrowLeft size={15} /> Dashboard
            </Link>
            <Link to="/dashboard?view=broadcast" className="ia-pill accent">
              <Tv size={15} /> <span>Watch<span className="ia-label-long"> Broadcasts</span></span>
            </Link>
          </div>

          <div className="ia-topbar-right">
            {article && (
              <button type="button" onClick={handleShare} className={`ia-pill${copied ? " done" : ""}`}>
                {copied ? <Check size={15} /> : <Share2 size={15} />}
                {copied ? "Copied" : "Share"}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="ia-shell">
        {loading && <ArticleSkeleton />}

        {!loading && error && (
          <div className="ia-error" role="alert">
            <div className="ia-error-icon">
              <Newspaper size={26} />
            </div>
            <h1>Report unavailable</h1>
            <p>{error}</p>
            <Link to="/dashboard" className="ia-pill accent">
              Explore latest news
            </Link>
          </div>
        )}

        {!loading && article && (
          <article>
            <header className="ia-hero">
              <div className="ia-eyebrow">
                <span className="ia-tag pillar">
                  <ShieldCheck size={13} /> {article.pillar || "Investigative Dossier"}
                </span>
                {article.velocity_score != null && (
                  <span className="ia-tag velocity">
                    <Flame size={13} /> {Number(article.velocity_score).toFixed(1)}x velocity
                  </span>
                )}
              </div>

              <h1 className="ia-title">{article.topic_name}</h1>

              <div className="ia-meta">
                {created && (
                  <span title={created.toLocaleString()}>
                    <Calendar size={14} />
                    {created.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}
                  </span>
                )}
                <span>
                  <Clock size={14} /> {readMinutes} min read
                </span>
                {refs.length > 0 && (
                  <span>
                    <ShieldCheck size={14} /> {refs.length} corroborating source{refs.length === 1 ? "" : "s"}
                  </span>
                )}
              </div>
            </header>

            {article.image_url && !coverFailed && (
              <figure className="ia-cover" style={{ margin: "8px auto 0" }}>
                <img
                  src={article.image_url}
                  alt={article.topic_name}
                  onError={() => setCoverFailed(true)}
                />
              </figure>
            )}

            <div className="ia-body">
              <div className="ia-prose">{renderReportMarkdown(bodyText)}</div>

              {refs.length > 0 && (
                <section className="ia-sources" aria-labelledby="ia-sources-title">
                  <div className="ia-sources-head">
                    <h3 id="ia-sources-title">Corroborated primary sources</h3>
                    <span className="ia-sources-count">{refs.length}</span>
                  </div>
                  <p className="ia-sources-sub">Independent reports this dossier draws on. Open the originals to check them yourself.</p>
                  <div className="ia-source-list">
                    {refs.map((ref, i) => {
                      const href = ref.url || ref.link;
                      const domain = hostOf(href);
                      const name = ref.source || domain;
                      return (
                        <a key={i} className="ia-source" href={href} target="_blank" rel="noreferrer">
                          <span className="ia-source-badge" aria-hidden="true">{String(name).charAt(0)}</span>
                          <span className="ia-source-text">
                            <span className="ia-source-title">{ref.title || name}</span>
                            <span className="ia-source-domain">{name === domain ? domain : `${name} · ${domain}`}</span>
                          </span>
                          <ArrowUpRight className="ia-source-arrow" size={18} />
                        </a>
                      );
                    })}
                  </div>
                </section>
              )}

              <div className="ia-end">
                <p>You&apos;ve reached the end of this dossier.</p>
                <div className="ia-end-actions">
                  <Link to="/dashboard" className="ia-pill">
                    <ArrowLeft size={15} /> Back to the feed
                  </Link>
                  <Link to="/dashboard?view=broadcast" className="ia-pill accent">
                    <Tv size={15} /> Watch broadcasts
                  </Link>
                </div>
                <p style={{ marginTop: "14px", fontSize: "11px", opacity: 0.55 }}>
                  Written by AI — can make mistakes.
                </p>
              </div>
            </div>
          </article>
        )}
      </main>
      <NewsChatbot
        pageContext={
          article
            ? {
                title: article.topic_name,
                url: `/article/${article.id}`,
                summary:
                  article.why_trending ||
                  article.summary ||
                  String(article.article_markdown || "").slice(0, 700),
              }
            : null
        }
      />
    </div>
  );
}