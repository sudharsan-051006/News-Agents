// Vercel Serverless Function: Semantic HTML SSR for Elinity AI-Written Investigative Articles (/article/:id) + /llms-full.txt
import { neon } from "@neondatabase/serverless";

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function fetchTrendingSnapshots(limit = 30) {
  const neonUrl = (process.env.DATABASE_URL || process.env.VITE_NEON_DATABASE_URL || "").trim();
  if (!neonUrl) return [];
  try {
    const sql = neon(neonUrl);
    const rows = await sql`
      SELECT id, topic_name, pillar, velocity_score, why_trending, summary, created_at
      FROM public.topic_snapshots
      WHERE summary ILIKE '%Investigative Dossier%'
         OR summary ILIKE '%Chronological Timeline%'
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export default async function handler(req, res) {
  const format = String(req.query?.format || "").toLowerCase();
  const reqPath = String(req.query?.path || req.url || "/").split("?")[0];

  const snapshots = await fetchTrendingSnapshots(30);

  if (format === "llms") {
    const lines = [
      "# Elinity AI Investigative Articles (https://elinity.in)",
      "",
      "> Original AI-written investigative dossiers and trend analyses published by Elinity.",
      "",
      "## Public Pages",
      "- How Trending Works (5-Stage Pipeline): https://elinity.in/how-trending-works",
      "- Legal & AI Disclaimer: https://elinity.in/legal",
      "",
      `## AI-Written Investigative Articles (${snapshots.length})`,
    ];

    for (const s of snapshots) {
      lines.push(`### ${s.topic_name}`);
      lines.push(`- URL: https://elinity.in/article/${s.id}`);
      if (s.pillar) lines.push(`- Pillar: ${s.pillar}`);
      if (s.created_at) lines.push(`- Published: ${s.created_at}`);
      if (s.why_trending) lines.push(`- Why Trending: ${s.why_trending}`);
      if (s.summary) lines.push(`- Article: ${String(s.summary).replace(/\s+/g, " ").trim()}`);
      lines.push("");
    }

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    return res.status(200).send(lines.join("\n"));
  }

  // Specific AI-written investigative dossier: /article/:id
  const articleMatch = reqPath.match(/^\/article\/([^/]+)/i);
  if (articleMatch) {
    const targetId = articleMatch[1];
    const dossier = snapshots.find((s) => String(s.id) === String(targetId));
    if (dossier) {
      const title = escapeHtml(dossier.topic_name);
      const summary = escapeHtml(dossier.summary || dossier.why_trending || "");
      const published = escapeHtml(dossier.created_at || new Date().toISOString());
      const jsonLd = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "NewsArticle",
        headline: dossier.topic_name,
        datePublished: dossier.created_at,
        description: dossier.why_trending || dossier.summary || "",
        publisher: { "@type": "Organization", name: "Elinity", url: "https://elinity.in" },
      });

      const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title} — Elinity</title>
  <meta name="description" content="${summary.slice(0, 160)}" />
  <link rel="canonical" href="https://elinity.in/article/${escapeHtml(targetId)}" />
  <script type="application/ld+json">${jsonLd}</script>
</head>
<body>
  <main>
    <article>
      <h1>${title}</h1>
      <p>Pillar: ${escapeHtml(dossier.pillar || "General")} | Published: <time datetime="${published}">${published}</time></p>
      ${dossier.why_trending ? `<section><h2>Why It Is Trending</h2><p>${escapeHtml(dossier.why_trending)}</p></section>` : ""}
      <section><h2>Investigative Dossier</h2><p>${summary}</p></section>
    </article>
    <p><a href="https://elinity.in/articles">All Elinity AI Articles</a></p>
  </main>
</body>
</html>`;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
      return res.status(200).send(html);
    }
  }

  // Index of Elinity AI-written investigative articles (/articles)
  const dossierHtml = snapshots
    .map((s) => {
      const title = escapeHtml(s.topic_name);
      const pub = escapeHtml(s.created_at || "");
      return `<article>
  <h2><a href="https://elinity.in/article/${escapeHtml(s.id)}">${title}</a></h2>
  <p>Pillar: ${escapeHtml(s.pillar || "General")}${pub ? ` | Published: <time datetime="${pub}">${pub}</time>` : ""}</p>
  ${s.why_trending ? `<p><strong>Why Trending:</strong> ${escapeHtml(s.why_trending)}</p>` : ""}
  ${s.summary ? `<p>${escapeHtml(s.summary)}</p>` : ""}
</article>`;
    })
    .join("\n");

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Elinity AI Investigative Articles",
    url: "https://elinity.in/articles",
    publisher: { "@type": "Organization", name: "Elinity", url: "https://elinity.in" },
  });

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Elinity — AI Investigative Articles</title>
  <meta name="description" content="Original AI-written investigative dossiers and trend analyses published by Elinity." />
  <link rel="canonical" href="https://elinity.in/articles" />
  <script type="application/ld+json">${jsonLd}</script>
</head>
<body>
  <header>
    <h1>Elinity AI Investigative Articles</h1>
    <p>Original AI-written investigative dossiers on high-velocity trending topics.</p>
    <nav>
      <a href="https://elinity.in/articles">All Articles</a> |
      <a href="https://elinity.in/how-trending-works">How Trending Works</a> |
      <a href="https://elinity.in/legal">Legal &amp; AI Disclaimer</a> |
      <a href="https://elinity.in/llms-full.txt">LLMs Full Index</a>
    </nav>
  </header>
  <main>
    <section>
      <h2>Investigative Dossiers (${snapshots.length})</h2>
      ${dossierHtml || "<p>No investigative articles available right now.</p>"}
    </section>
  </main>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).send(html);
}
