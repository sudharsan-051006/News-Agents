// Vercel Serverless Function: Hybrid RAG + DuckDuckGo Web Search -> Hugging Face RAGAI Llama

const DEFAULT_RAGAI_URL = "https://sudharsan051006-movie-sentiment.hf.space";

const PLATFORM_KNOWLEDGE = `Elinity Platform Overview (https://elinity.in):
- Elinity is an autonomous AI newsroom and news aggregation platform that brings public RSS news feeds, trend velocity tracking, multi-source investigative dossiers, and automated 1080p news broadcasts into one place.
- Guest access (no login required): Visitors can browse Elinity-created investigative Articles (/dashboard and /article/:id), How Trending Works (/how-trending-works), and Terms of Service & AI Disclaimer (/legal).
- Signed-in features: Personalized Dashboard feed (Trending Stories, Stories for You, Your Stories from custom RSS sources), Broadcast player (Top 25 bulletins, Trending Top 10, 60-second spotlight shorts with likes, comments, shares, views, and saved videos), Public/Manage category and RSS controls, RSS Journals, Saved library, and the Your Interests keyword graph.
- Transparency & Legal: Broadcasts, summaries, and investigative articles are generated with AI and may make mistakes; users should verify key claims with the linked primary sources. Contact: sudharsan051006@gmail.com.`;

async function searchDuckDuckGo(query, maxResults = 4) {
  const results = [];
  const trimmed = String(query || "").trim();
  if (!trimmed) return results;

  try {
    const htmlRes = await fetch(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(trimmed)}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        },
        signal: AbortSignal.timeout(5000),
      }
    );

    if (htmlRes.ok) {
      const html = await htmlRes.text();
      const blocks = html.split('class="result__body"').slice(1, maxResults + 2);
      for (const block of blocks) {
        const titleMatch = block.match(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
        const snippetMatch = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/i)
          || block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/div>/i);
        if (!titleMatch) continue;

        let url = titleMatch[1].replace(/&amp;/g, "&");
        const uddg = url.match(/[?&]uddg=([^&]+)/);
        if (uddg) {
          try {
            url = decodeURIComponent(uddg[1]);
          } catch {
            // keep raw url
          }
        }
        const stripTags = (s) =>
          s
            .replace(/<[^>]+>/g, " ")
            .replace(/&quot;/g, '"')
            .replace(/&#x27;/g, "'")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/\s+/g, " ")
            .trim();

        const title = stripTags(titleMatch[2]);
        const snippet = snippetMatch ? stripTags(snippetMatch[1]) : "";
        if (title && url.startsWith("http")) {
          results.push({
            title,
            source: "Web Search",
            url,
            snippet,
            origin: "web",
          });
        }
        if (results.length >= maxResults) break;
      }
    }
  } catch (err) {
    console.warn("DuckDuckGo HTML search failed:", err?.message || err);
  }

  return results;
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      mode = "chat",
      text = "",
      messages = [],
      contextItems = [],
      userInterests = [],
      userInterestCategories = [],
      includeWebSearch = true,
      pageContext = null,
      isGreeting = false,
    } = req.body || {};

    const baseUrl = (process.env.RAGAI_API_URL || DEFAULT_RAGAI_URL).replace(/\/+$/, "");
    const apiKey = (process.env.RAGAI_API_KEY || "").trim();
    const authHeaders = { "Content-Type": "application/json" };
    if (apiKey) authHeaders.Authorization = `Bearer ${apiKey}`;

    if (mode === "embed") {
      const queryText = String(text || "").trim();
      if (!queryText) return res.status(200).json({ embedding: null });
      try {
        const embRes = await fetch(`${baseUrl}/v1/embeddings`, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({ input: [queryText] }),
          signal: AbortSignal.timeout(15000),
        });
        if (!embRes.ok) return res.status(200).json({ embedding: null });
        const embData = await embRes.json();
        return res.status(200).json({ embedding: embData?.data?.[0]?.embedding || null });
      } catch {
        return res.status(200).json({ embedding: null });
      }
    }

    const cleanMessages = Array.isArray(messages)
      ? messages
          .filter((m) => m && typeof m.content === "string" && m.content.trim())
          .slice(-8)
      : [];

    if (cleanMessages.length === 0) {
      return res.status(400).json({ error: "No messages provided." });
    }

    const latestUserMsg = [...cleanMessages].reverse().find((m) => m.role === "user")?.content || "";

    // Build combined RAG sources: Page Context + Elinity DB Articles + Optional Web Search
    const sources = [];
    if (pageContext && pageContext.title) {
      sources.push({
        title: pageContext.title,
        source: "Current Elinity Dossier",
        url: pageContext.url || "",
        snippet: String(pageContext.summary || "").slice(0, 700),
        origin: "elinity",
      });
    }

    for (const item of Array.isArray(contextItems) ? contextItems.slice(0, 10) : []) {
      if (!item?.title) continue;
      sources.push({
        title: item.title,
        source: item.source || "Elinity News",
        url: item.url || "",
        snippet: String(item.snippet || "").slice(0, 420),
        origin: item.origin || "elinity",
      });
    }

    const isPersonalizedAsk =
      /\b(my interest|my interests|interest profile|topics i like|what i like|for me|recommend|recommended|personalized)\b/i.test(
        latestUserMsg
      ) ||
      /^(what('?s| is)?\s+(the\s+)?)?(latest|today'?s|top|breaking|current|give me|show me|any)?\s*(news|headlines|stories|updates?)[\s?.!]*$/i.test(
        latestUserMsg.trim()
      );

    if (!isGreeting && (includeWebSearch || sources.length < 2)) {
      const searchQuery =
        isPersonalizedAsk && Array.isArray(userInterests) && userInterests.length > 0
          ? `${userInterests.slice(0, 3).join(" ")} latest news`
          : latestUserMsg;
      const webHits = await searchDuckDuckGo(searchQuery, 3);
      for (const hit of webHits) {
        if (!sources.some((s) => s.url && s.url === hit.url)) {
          sources.push(hit);
        }
      }
    }

    const contextBlock = sources.length
      ? sources
          .map(
            (s, i) =>
              `[${i + 1}] (${s.origin === "web" ? "Web Search" : "Elinity Article"} • ${s.source}) ${s.title}\n${s.snippet.slice(0, 220)}${s.url ? `\nLink: ${s.url}` : ""}`
          )
          .join("\n\n")
      : "";

    const isPlatformQuestion = /\b(elinity|platform|website|site|broadcast|dashboard|trending|articles|login|account|legal|terms|privacy|how does|what is this)\b/i.test(
      latestUserMsg
    );

    const catList = Array.isArray(userInterestCategories) ? userInterestCategories.filter(Boolean) : [];
    const topicList = Array.isArray(userInterests) ? userInterests.filter(Boolean).slice(0, 8) : [];
    const interestsLine =
      catList.length > 0 || topicList.length > 0
        ? `The reader follows these categories (${catList.join(", ") || "General"}) and keywords (${topicList.join(", ") || "none yet"}). Address them as "you" ("You follow...", "Based on your interests..."), NEVER say "I am interested in...". Do not use ** markdown asterisks. Summarize the matching stories from Context Sources below that relate to their interests.`
        : isPersonalizedAsk
        ? "The reader has no saved interest keywords yet. Answer in plain text (no ** markdown asterisks), summarize the top stories from Context Sources below, and briefly mention they can read or save stories on Elinity to build their interest profile."
        : "";

    const systemPrompt = isGreeting
      ? [
          isPlatformQuestion
            ? `You are Elinity AI, a friendly assistant for Elinity. Answer concisely using this platform info:\n${PLATFORM_KNOWLEDGE}`
            : "You are Elinity AI, a friendly, helpful assistant for the Elinity news platform. Chat naturally and concisely with the user.",
          interestsLine,
        ]
          .filter(Boolean)
          .join("\n")
      : [
          "You are Elinity AI, a concise, accurate news research assistant.",
          "Answer using the numbered Context Sources below (Elinity articles and web search results).",
          "Cite sources inline using [1], [2], etc. when stating facts.",
          "If the sources do not contain enough information, say so honestly instead of guessing.",
          interestsLine,
          isPlatformQuestion ? `\nPlatform Info:\n${PLATFORM_KNOWLEDGE}` : "",
          "",
          "Context Sources:",
          contextBlock || "No matching articles or web results were found.",
        ]
          .filter(Boolean)
          .join("\n");

    const llmRes = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        messages: [
          { role: "system", content: systemPrompt },
          ...cleanMessages.map((m) => ({
            role: m.role === "assistant" ? "assistant" : "user",
            content: m.content.trim(),
          })),
        ],
        temperature: 0.3,
        max_tokens: 280,
        frequency_penalty: 0.6,
        presence_penalty: 0.3,
      }),
      signal: AbortSignal.timeout(90000),
    });

    if (!llmRes.ok) {
      const errText = await llmRes.text().catch(() => "");
      return res.status(502).json({
        error:
          llmRes.status === 503
            ? "Elinity AI model is warming up on Hugging Face. Please retry in a few seconds."
            : `LLM request failed (${llmRes.status}): ${errText.slice(0, 200)}`,
        sources,
      });
    }

    const llmData = await llmRes.json();
    const reply =
      llmData?.choices?.[0]?.message?.content?.trim() ||
      "I could not generate a response right now. Please try again.";

    return res.status(200).json({
      reply,
      sources,
      model: llmData?.model || "Llama-3.2-3B-Instruct",
    });
  } catch (err) {
    console.error("Chat API error:", err);
    return res.status(500).json({
      error: err?.name === "TimeoutError"
        ? "The AI model took too long to respond (cold start). Please try again."
        : "Failed to process chat request.",
    });
  }
}
