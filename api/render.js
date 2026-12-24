// Vercel Serverless Function: Semantic HTML SSR for AI/Search Crawlers + /llms-full.txt Markdown
import { neon } from "@neondatabase/serverless";

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  return url && key ? { url, key } : null;
}

async function fetchPublicArticles(limit = 30) {
  const cfg = getSupabaseConfig();
  if (!cfg) return [];
  try {
    const endpoint = `${cfg.url}/rest/v1/news_cache?select=id,ai_headline,original_title,ai_summary,category,source,link,image_url,published_at,created_at&order=created_at.desc&limit=${limit}`;
    const res = await fetch(endpoint, {
      headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

async function fetchTrendingSnapshots(limit = 20) {
  const neonUrl = (process.env.DATABASE_URL || process.env.VITE_NEON_DATABASE_URL || "").trim();
  if (!neonUrl) return [];
  try {
    const sql = neon(neonUrl);
    const rows = await sql`
      SELECT id, topic_name, pillar, velocity_score, why_trending, summary, created_at
      FROM public.topic_snapshots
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

  const [articles, snapshots] = await Promise.all([
    fetchPublicArticles(30),
    fetchTrendingSnapshots(15),
  ]);

  if (format === "llms") {
    const lines = [
      "# Elinity AI Newsroom (https://elinity.in)",
      "",
      "> Autonomous AI newsroom, personalized news reader, daily 3-page broadsheet, and automated broadcast platform.",
      "",
      "## Key Public Pages",
      "- Home / Public News Feed: https://elinity.in/",
      "- How Trending Works (5-Stage Pipeline): https://elinity.in/how-trending-works",
      "- Legal & AI Disclaimer: https://elinity.in/legal",
      "",
      "## Latest Home Page Articles",
    ];

    for (const a of articles) {
      const title = a.ai_headline || a.original_title || "Untitled";
      const summary = String(a.ai_summary || "").replace(/\s+/g, " ").trim();
      const cat = a.category || "General";
      const src = a.source || "Elinity";
      const date = a.published_at || a.created_at || "";
      lines.push(`### ${title}`);
      lines.push(`- Category: ${cat} | Source: ${src}${date ? ` | Published: ${date}` : ""}`);
      if (summary) lines.push(`- Summary: ${summary}`);
      if (a.link) lines.push(`- Original Source: ${a.link}`);
      lines.push("");
    }

    if (snapshots.length > 0) {
      lines.push("## Investigative Trending Dossiers");
      for (const s of snapshots) {
        lines.push(`### ${s.topic_name}`);
        lines.push(`- URL: https://elinity.in/article/${s.id}`);
        if (s.pillar) lines.push(`- Pillar: ${s.pillar}`);
        if (s.why_trending) lines.push(`- Why Trending: ${s.why_trending}`);
        if (s.summary) lines.push(`- Summary: ${String(s.summary).slice(0, 400)}`);
        lines.push("");
      }
    }

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    return res.status(200).send(lines.join("\n"));
  }

  // If requesting a specific investigative dossier /article/:id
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
      <section><h2>Summary</h2><p>${summary}</p></section>
    </article>
    <p><a href="https://elinity.in/">Back to Elinity Home</a></p>
  </main>
</body>
</html>`;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
      return res.status(200).send(html);
    }
  }

  // Default: Semantic HTML rendering of Home Page Articles & Trending Dossiers
  const articleHtml = articles
    .map((a) => {
      const title = escapeHtml(a.ai_headline || a.original_title || "Untitled");
      const summary = escapeHtml(a.ai_summary || "");
      const cat = escapeHtml(a.category || "General");
      const src = escapeHtml(a.source || "Elinity");
      const pub = escapeHtml(a.published_at || a.created_at || "");
      const link = a.link ? `<p><a href="${escapeHtml(a.link)}" rel="noopener noreferrer">Original Source (${src})</a></p>` : "";
      return `<article>
  <h2>${title}</h2>
  <p>Category: ${cat} | Source: ${src}${pub ? ` | Published: <time datetime="${pub}">${pub}</time>` : ""}</p>
  ${summary ? `<p>${summary}</p>` : ""}
  ${link}
</article>`;
    })
    .join("\n");

  const dossierHtml = snapshots
    .map((s) => {
      const title = escapeHtml(s.topic_name);
      return `<article>
  <h3><a href="https://elinity.in/article/${escapeHtml(s.id)}">${title}</a></h3>
  <p>${escapeHtml(s.why_trending || s.summary || "")}</p>
</article>`;
    })
    .join("\n");

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Elinity AI Newsroom — Latest Articles",
    url: "https://elinity.in/",
    publisher: { "@type": "Organization", name: "Elinity", url: "https://elinity.in" },
  });

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Elinity — AI Newsroom &amp; Latest Stories</title>
  <meta name="description" content="Latest curated news articles, AI summaries, trending stories, and investigative dossiers on Elinity." />
  <link rel="canonical" href="https://elinity.in/" />
  <script type="application/ld+json">${jsonLd}</script>
</head>
<body>
  <header>
    <h1>Elinity AI Newsroom</h1>
    <p>Curated news articles, AI-generated summaries, trend velocity tracking, and personalized daily broadsheets.</p>
    <nav>
      <a href="https://elinity.in/">Home</a> |
      <a href="https://elinity.in/how-trending-works">How Trending Works</a> |
      <a href="https://elinity.in/legal">Legal &amp; AI Disclaimer</a> |
      <a href="https://elinity.in/llms-full.txt">LLMs Full Index</a>
    </nav>
  </header>
  <main>
    <section>
      <h2>Latest Home Page Articles (${articles.length})</h2>
      ${articleHtml || "<p>No public articles available right now.</p>"}
    </section>
    ${
      dossierHtml
        ? `<section><h2>Trending Investigative Dossiers</h2>${dossierHtml}</section>`
        : ""
    }
  </main>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).send(html);
}
