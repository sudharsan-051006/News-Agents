import { supabase } from "../supabaseClient";
import { neonSql } from "../neonClient";

const CHITCHAT_RE = /^(hi|hello|hey|hii+|hola|yo|sup|good\s*(morning|afternoon|evening|night)|how are you|who are you|what is your name|what's your name|thanks|thank you|bye|goodbye|ok|okay|cool|nice|great|tell me a joke)[!.?\s]*$/i;
const NEWS_INTENT_RE = /\b(news|article|articles|trending|headline|headlines|summary|summarize|dossier|report|breaking|latest|today|update|updates|geopolitics|politics|sports|tech|technology|finance|market|markets|movie|movies|india|world|war|election|ai)\b/i;

function shouldRetrieveArticles(query, pageContext) {
  const q = String(query || "").trim();
  if (!q || CHITCHAT_RE.test(q)) return false;
  if (pageContext && /\b(this|article|dossier|report|summarize|explain)\b/i.test(q)) return true;
  if (NEWS_INTENT_RE.test(q)) return true;
  // Also trigger retrieval for longer specific questions (e.g. "tell me about X", "what happened in Y")
  return q.split(/\s+/).length >= 4 && /\b(about|happened|happening|explain|what|who|why|where)\b/i.test(q);
}

const STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "about", "what", "when", "where",
  "which", "who", "how", "why", "are", "was", "were", "have", "has", "had",
  "this", "that", "these", "those", "latest", "news", "today", "tell", "give",
  "summarize", "summary", "explain", "can", "you", "please", "top", "trending",
]);

function extractKeywords(query) {
  return [...new Set(
    String(query || "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOPWORDS.has(w))
  )].slice(0, 5);
}

async function getQueryEmbedding(query) {
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "embed", text: query }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.embedding) ? data.embedding : null;
  } catch {
    return null;
  }
}

async function fetchVectorContext(query) {
  const embedding = await getQueryEmbedding(query);
  if (!embedding || embedding.length === 0) return [];

  const vecLiteral = `[${embedding.map((v) => Number(v).toFixed(6)).join(",")}]`;
  const results = [];
  const seen = new Set();

  const [neonVecRes, supaVecRes] = await Promise.allSettled([
    neonSql
      ? neonSql`
          SELECT snapshot_id, topic_name, pillar, chunk_text,
                 1 - (embedding <=> ${vecLiteral}::vector) AS similarity
          FROM public.topic_snapshot_chunks
          ORDER BY embedding <=> ${vecLiteral}::vector
          LIMIT 5
        `
      : Promise.resolve([]),
    supabase.rpc("match_news_archive", {
      query_embedding: vecLiteral,
      match_count: 5,
    }),
  ]);

  if (neonVecRes.status === "fulfilled" && Array.isArray(neonVecRes.value)) {
    for (const r of neonVecRes.value) {
      const key = `/article/${r.snapshot_id}#${r.chunk_text?.slice(0, 30)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push({
        title: r.topic_name,
        source: `Trending Archive • ${r.pillar || "General"}`,
        url: `/article/${r.snapshot_id}`,
        snippet: String(r.chunk_text || "").replace(/[#*]/g, "").slice(0, 380),
        origin: "elinity",
      });
    }
  }

  if (
    supaVecRes.status === "fulfilled" &&
    !supaVecRes.value?.error &&
    Array.isArray(supaVecRes.value?.data)
  ) {
    for (const r of supaVecRes.value.data) {
      const key = r.link || r.title;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      results.push({
        title: r.title,
        source: `${r.category || "Archive"}${r.source ? ` • ${r.source}` : ""}`,
        url: r.link || "",
        snippet: String(r.summary || "").slice(0, 340),
        origin: "elinity",
      });
    }
  }

  return results;
}

async function fetchElinityContext(query) {
  // Prefer persistent pgvector semantic search over past news & dossiers
  const vectorHits = await fetchVectorContext(query);
  if (vectorHits.length >= 2) {
    return vectorHits.slice(0, 8);
  }

  const keywords = extractKeywords(query);
  const neonItems = [];
  const supabaseItems = [];
  const seenKeys = new Set();

  // 1. Fetch Neon DB Trending & Investigative Articles (`topic_snapshots`)
  if (neonSql) {
    try {
      const rows = await neonSql`
        SELECT id, topic_name, pillar, velocity_score, why_trending, summary, created_at
        FROM topic_snapshots
        ORDER BY created_at DESC, velocity_score DESC
        LIMIT 40
      `;
      const scored = (rows || []).map((r) => {
        const hay = `${r.topic_name || ""} ${r.pillar || ""} ${r.why_trending || ""} ${r.summary || ""}`.toLowerCase();
        const hits = keywords.reduce((acc, kw) => acc + (hay.includes(kw) ? 1 : 0), 0);
        return { r, hits };
      });
      scored.sort((a, b) => b.hits - a.hits);

      const picks = keywords.length > 0 && scored.some((s) => s.hits > 0)
        ? scored.filter((s) => s.hits > 0).slice(0, 5)
        : scored.slice(0, 5);

      for (const { r } of picks) {
        const key = `/article/${r.id}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        const velocityTag = r.velocity_score != null ? ` (${Number(r.velocity_score).toFixed(1)}x)` : "";
        neonItems.push({
          title: r.topic_name,
          source: `Trending • ${r.pillar || "General"}${velocityTag}`,
          url: key,
          snippet: String(r.why_trending || r.summary || "").replace(/[#*]/g, "").slice(0, 400),
          origin: "elinity",
        });
      }
    } catch (err) {
      console.warn("Neon topic_snapshots retrieval warning:", err);
    }
  }

  // 2. Fetch Supabase Public News Cache (`news_cache`)
  try {
    const { data, error } = await supabase
      .from("news_cache")
      .select("id, category, ai_headline, ai_summary, original_title, link, source, published_at")
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(60);

    if (error) throw error;

    const scored = (data || []).map((r) => {
      const title = r.ai_headline || r.original_title || "";
      const hay = `${title} ${r.ai_summary || ""} ${r.category || ""} ${r.source || ""}`.toLowerCase();
      const hits = keywords.reduce((acc, kw) => acc + (hay.includes(kw) ? 1 : 0), 0);
      return { r, title, hits };
    });
    scored.sort((a, b) => b.hits - a.hits);

    const picks = keywords.length > 0 && scored.some((s) => s.hits > 0)
      ? scored.filter((s) => s.hits > 0).slice(0, 5)
      : scored.slice(0, 5);

    for (const { r, title } of picks) {
      if (!title) continue;
      const key = r.link || title;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      supabaseItems.push({
        title,
        source: `${r.category || "News"}${r.source ? ` • ${r.source}` : ""}`,
        url: r.link || "",
        snippet: String(r.ai_summary || "").slice(0, 350),
        origin: "elinity",
      });
    }
  } catch (err) {
    console.warn("Supabase news_cache retrieval warning:", err);
  }

  return [...neonItems, ...supabaseItems].slice(0, 8);
}

export async function askElinityChatbot({
  messages,
  includeWebSearch = true,
  pageContext = null,
}) {
  const latestUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const needsArticles = shouldRetrieveArticles(latestUserMsg, pageContext);

  const contextItems = needsArticles ? await fetchElinityContext(latestUserMsg) : [];

  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages,
      contextItems,
      includeWebSearch: needsArticles ? includeWebSearch : false,
      pageContext: needsArticles ? pageContext : null,
      isGreeting: !needsArticles,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Chat request failed (${res.status})`);
  }

  return data;
}
