import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Clock,
  ExternalLink,
  Flame,
  Newspaper,
  Share2,
  ShieldCheck,
  Tv,
} from "lucide-react";
import { neonSql } from "../neonClient";
import { getTrends } from "../api/trendsApi";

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

function renderInlineBold(text) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} style={{ color: "#f8fafc" }}>
        {part.slice(2, -2)}
      </strong>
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
        <ul
          key={`${keyPrefix}-ul`}
          style={{
            margin: "10px 0 18px",
            paddingLeft: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            color: "#cbd5e1",
            lineHeight: 1.7,
          }}
        >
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
      const heading = line.replace(/^#{2,3}\s+/, "");
      blocks.push(
        <h2
          key={`h-${idx}`}
          style={{
            margin: "24px 0 10px",
            fontSize: "19px",
            fontWeight: 700,
            color: "#ffffff",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            paddingBottom: "8px",
          }}
        >
          {heading}
        </h2>
      );
      return;
    }
    if (line.startsWith("•") || line.startsWith("- ") || line.startsWith("* ")) {
      listItems.push(line.replace(/^[•\-*]\s*/, ""));
      return;
    }
    flushList(`p-${idx}`);
    blocks.push(
      <p
        key={`p-${idx}`}
        style={{
          margin: "0 0 14px",
          fontSize: "16px",
          lineHeight: 1.75,
          color: "#cbd5e1",
        }}
      >
        {renderInlineBold(line)}
      </p>
    );
  });

  flushList("end");
  return blocks;
}

export default function InvestigativeArticlePage() {
  const { id } = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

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

  const refs = parseReferences(article?.reference_articles);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0b0d12",
        color: "#f8fafc",
        padding: "24px 16px 64px",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <div style={{ maxWidth: "820px", margin: "0 auto" }}>
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "28px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <Link
              to="/dashboard"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                borderRadius: "999px",
                border: "1px solid rgba(255,255,255,0.14)",
                background: "rgba(255,255,255,0.04)",
                color: "#f8fafc",
                textDecoration: "none",
                fontSize: "13px",
                fontWeight: 600,
              }}
            >
              <ArrowLeft size={15} /> Dashboard
            </Link>
            <Link
              to="/broadcast"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                borderRadius: "999px",
                border: "1px solid rgba(225,29,46,0.35)",
                background: "rgba(225,29,46,0.14)",
                color: "#fda4af",
                textDecoration: "none",
                fontSize: "13px",
                fontWeight: 600,
              }}
            >
              <Tv size={15} /> Watch Broadcasts
            </Link>
          </div>

          {article && (
            <button
              type="button"
              onClick={handleShare}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                borderRadius: "999px",
                border: "1px solid rgba(255,255,255,0.14)",
                background: "rgba(255,255,255,0.06)",
                color: "#f8fafc",
                cursor: "pointer",
                fontSize: "13px",
                fontWeight: 600,
              }}
            >
              {copied ? <Check size={15} color="#4ade80" /> : <Share2 size={15} />}
              {copied ? "Link copied!" : "Share"}
            </button>
          )}
        </header>

        {loading && (
          <div
            style={{
              padding: "48px 24px",
              textAlign: "center",
              borderRadius: "20px",
              border: "1px solid rgba(255,255,255,0.08)",
              background: "#131720",
              color: "#94a3b8",
            }}
          >
            Loading verified investigative dossier #{id}...
          </div>
        )}

        {!loading && error && (
          <div
            style={{
              padding: "40px 24px",
              textAlign: "center",
              borderRadius: "20px",
              border: "1px solid rgba(225,29,46,0.3)",
              background: "#131720",
            }}
          >
            <Newspaper size={32} style={{ color: "#e11d2e", marginBottom: "10px" }} />
            <h1 style={{ margin: "0 0 8px", fontSize: "20px" }}>Report Unavailable</h1>
            <p style={{ margin: "0 0 20px", color: "#94a3b8" }}>{error}</p>
            <Link
              to="/dashboard"
              style={{
                display: "inline-block",
                padding: "10px 18px",
                borderRadius: "999px",
                background: "#e11d2e",
                color: "#fff",
                textDecoration: "none",
                fontWeight: 600,
                fontSize: "14px",
              }}
            >
              Explore Latest News
            </Link>
          </div>
        )}

        {!loading && article && (
          <article
            style={{
              borderRadius: "24px",
              border: "1px solid rgba(255,255,255,0.1)",
              background: "#131720",
              overflow: "hidden",
              boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
            }}
          >
            {article.image_url && (
              <div style={{ width: "100%", maxHeight: "420px", overflow: "hidden", background: "#090b10" }}>
                <img
                  src={article.image_url}
                  alt={article.topic_name}
                  style={{ width: "100%", height: "100%", maxHeight: "420px", objectFit: "cover", display: "block" }}
                />
              </div>
            )}

            <div style={{ padding: "28px 28px 36px" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", marginBottom: "14px" }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "4px 10px",
                    borderRadius: "999px",
                    background: "rgba(225,29,46,0.18)",
                    color: "#fda4af",
                    fontSize: "12px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                  }}
                >
                  <ShieldCheck size={14} /> {article.pillar || "Investigative Dossier"}
                </span>
                {article.velocity_score != null && (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "4px 10px",
                      borderRadius: "999px",
                      background: "rgba(251,146,60,0.15)",
                      color: "#fdba74",
                      fontSize: "12px",
                      fontWeight: 700,
                    }}
                  >
                    <Flame size={13} /> {Number(article.velocity_score).toFixed(1)}x Velocity
                  </span>
                )}
                {article.created_at && (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      color: "#94a3b8",
                      fontSize: "12px",
                    }}
                  >
                    <Clock size={13} /> {new Date(article.created_at).toLocaleString()}
                  </span>
                )}
              </div>

              <h1 style={{ margin: "0 0 18px", fontSize: "28px", lineHeight: 1.28, fontWeight: 800, color: "#fff" }}>
                {article.topic_name}
              </h1>

              <div>{renderReportMarkdown(article.summary || article.why_trending)}</div>

              {refs.length > 0 && (
                <section
                  style={{
                    marginTop: "28px",
                    paddingTop: "20px",
                    borderTop: "1px solid rgba(255,255,255,0.1)",
                  }}
                >
                  <h3 style={{ margin: "0 0 12px", fontSize: "15px", color: "#e2e8f0" }}>
                    Corroborated Primary Sources ({refs.length})
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {refs.map((ref, i) => {
                      const href = ref?.url || ref?.link;
                      if (!href) return null;
                      return (
                        <a
                          key={i}
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "10px",
                            padding: "10px 14px",
                            borderRadius: "10px",
                            border: "1px solid rgba(255,255,255,0.08)",
                            background: "rgba(255,255,255,0.03)",
                            color: "#93c5fd",
                            textDecoration: "none",
                            fontSize: "13px",
                          }}
                        >
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {ref.title || ref.source || href}
                          </span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", flexShrink: 0, fontWeight: 600 }}>
                            {ref.source || "Read"} <ExternalLink size={13} />
                          </span>
                        </a>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          </article>
        )}
      </div>
    </div>
  );
}
