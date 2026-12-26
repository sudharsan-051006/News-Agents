// Agentic RSS Source Discovery & Verification Orchestrator
// Implements: understand_user_intent, get_user_preferences, generate_search_queries,
// search_web, inspect_website, discover_rss_feeds, validate_rss_feed,
// analyze_recent_articles, rank_sources, check_duplicate_sources, request_user_feedback.

import net from "node:net";

const AGENT_STATES = {
  INTENT_DETECTION: "INTENT_DETECTION",
  SOURCE_SEARCH: "SOURCE_SEARCH",
  FEED_DISCOVERY: "FEED_DISCOVERY",
  FEED_VALIDATION: "FEED_VALIDATION",
  ARTICLE_ANALYSIS: "ARTICLE_ANALYSIS",
  SOURCE_RANKING: "SOURCE_RANKING",
  WAITING_FOR_FEEDBACK: "WAITING_FOR_FEEDBACK",
  REFINE_SEARCH: "REFINE_SEARCH",
  USER_APPROVAL: "USER_APPROVAL",
  SOURCE_ADDED: "SOURCE_ADDED",
  NO_VALID_SOURCE_FOUND: "NO_VALID_SOURCE_FOUND",
  SEARCH_FAILED: "SEARCH_FAILED",
};

// SSRF protection: only allow public http(s) URLs, block loopback/private/link-local hosts
export function isSafePublicHttpUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || "").trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
      return false;
    }
    if (net.isIP(host)) {
      if (
        host === "127.0.0.1" ||
        host === "::1" ||
        host.startsWith("10.") ||
        host.startsWith("192.168.") ||
        host.startsWith("169.254.") ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
        host.startsWith("fc") ||
        host.startsWith("fd") ||
        host.startsWith("fe80")
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function stripHtml(text) {
  return String(text || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function parseJsonSafe(raw) {
  const txt = String(raw || "").trim();
  const match = txt.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

// Tool 1: understand_user_intent (LLM semantic intent understanding, no hardcoded keyword lists)
export async function understand_user_intent(
  callLLM,
  message,
  history = [],
  priorSession = null,
  existingCategories = [],
  uiContext = {}
) {
  const hasPriorCandidates =
    priorSession &&
    Array.isArray(priorSession.candidates) &&
    priorSession.candidates.length > 0 &&
    priorSession.state === AGENT_STATES.WAITING_FOR_FEEDBACK;

  const priorSummary = hasPriorCandidates
    ? `Active RSS Investigation State: WAITING_FOR_FEEDBACK. Proposed category: "${
        priorSession.proposedCategory || ""
      }". Candidates:\n` +
      priorSession.candidates
        .map((c, i) => `[${i + 1}] ${c.source_name} (${c.rss_url}) - ${c.topics.join(", ")}`)
        .join("\n")
    : "No active RSS investigation.";

  const systemPrompt = [
    "You are Elinity's Intent Analyzer.",
    "Decide if the user is:",
    "A) Asking about the Elinity website itself (pages, buttons, how trending works, legal terms, login, etc.) -> mode='website_qa'",
    "B) Asking to discover/find/get news sources, channels, blogs, or RSS feeds about any topic (e.g. 'latest news about wars', 'news channel that covers viruses', 'financial news', 'biological research', 'Indian startups', 'AI research not AI business') -> mode='rss_discover'",
    "C) Giving feedback on previously recommended RSS sources (e.g. 'add the first and third ones', 'yes add them', 'only international sources', 'research papers not health advisories', 'change category to Bio', 'reject the second one', 'find more') -> mode='rss_feedback'",
    "D) Asking to merge, combine, split, or deduplicate their custom RSS categories (e.g. 'merge Biology and Science into Bio Science', 'merge Ai research and technology category to AI TECH', 'split Technology into AI and Hardware', 'deduplicate my categories') -> mode='manage_categories'. ALWAYS choose mode='manage_categories' when the user asks to merge/split/deduplicate categories, even if an RSS search is active!",
    "E) Asking to click a button, open/navigate to a page/tab, or trigger a UI control on the website (e.g. 'open broadcast', 'go to manage', 'click Daily Email', 'click Next Page', 'open my interests', 'click Add source', 'open newspaper', 'open legal', 'clear chat') -> mode='ui_action'",
    `Current page: ${uiContext?.path || "/"}. Visible buttons/links: ${
      Array.isArray(uiContext?.visibleControls) && uiContext.visibleControls.length > 0
        ? uiContext.visibleControls.slice(0, 35).join(" | ")
        : "none"
    }`,
    `User's existing private categories: ${
      Array.isArray(existingCategories) && existingCategories.length > 0
        ? existingCategories.join(", ")
        : "none"
    }`,
    'Example merge: "Merge Biology Research and Technology into BioTech" -> {"mode":"manage_categories","category_action":"merge","source_categories":["Biology Research","Technology"],"target_categories":["BioTech"]}',
    'Example UI click: "Click Daily Email" -> {"mode":"ui_action","ui_action_type":"click","ui_target":"Daily Email"}',
    "",
    priorSummary,
    "Return ONLY valid JSON:",
    '{',
    '  "mode": "website_qa" | "rss_discover" | "rss_feedback" | "manage_categories" | "ui_action",',
    '  "primary_topic": "short topic phrase",',
    '  "subtopics": ["sub1", "sub2"],',
    '  "geography": "global | India | Middle East | etc.",',
    '  "exclusions": ["excluded topic 1"],',
    '  "source_type": "news | research | financial | investigative | general",',
    '  "proposed_category": "clean 2-4 word category name",',
    '  "feedback_action": "approve | reject | refine | change_category | more | none",',
    '  "selected_indices": [1, 3],',
    '  "refinement_instruction": "any new constraint from user",',
    '  "category_action": "merge | split | deduplicate | none",',
    '  "source_categories": ["Cat A", "Cat B"],',
    '  "target_categories": ["Target Cat 1", "Target Cat 2"],',
    '  "ui_action_type": "click | navigate | chat_ui | none",',
    '  "ui_target": "button label or route"',
    '}',
  ].join("\n");

  const recentHist = history
    .slice(-4)
    .map((m) => `${m.role}: ${String(m.content || "").slice(0, 180)}`)
    .join("\n");

  const out = await callLLM(
    [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `Recent context:\n${recentHist || "None"}\n\nLatest user message: "${message}"`,
      },
    ],
    { temperature: 0.1, maxTokens: 520 }
  );

  const parsed = parseJsonSafe(out.content);
  const result =
    parsed && ["website_qa", "rss_discover", "rss_feedback", "manage_categories", "ui_action"].includes(parsed.mode)
      ? parsed
      : {
          mode: "website_qa",
          primary_topic: "",
          subtopics: [],
          geography: "global",
          exclusions: [],
          source_type: "general",
          proposed_category: "Custom News",
          feedback_action: "none",
          selected_indices: [],
          refinement_instruction: "",
          category_action: "none",
          source_categories: [],
          target_categories: [],
        };

  if (
    hasPriorCandidates &&
    result.mode === "website_qa" &&
    /\b(add|approve|subscribe|yes|ok|reject|remove|first|second|third|fourth|fifth|1st|2nd|3rd|category|refine|only|more)\b/i.test(
      message
    )
  ) {
    result.mode = "rss_feedback";
    if (!result.feedback_action || result.feedback_action === "none") {
      if (/\b(reject|remove|drop)\b/i.test(message)) result.feedback_action = "reject";
      else if (/\b(add|approve|subscribe|yes|ok|first|second|third|1st|2nd|3rd)\b/i.test(message))
        result.feedback_action = "approve";
      else result.feedback_action = "refine";
    }
    if (!Array.isArray(result.selected_indices) || result.selected_indices.length === 0) {
      const idxs = [];
      if (/\b(first|1st|1)\b/i.test(message)) idxs.push(1);
      if (/\b(second|2nd|2)\b/i.test(message)) idxs.push(2);
      if (/\b(third|3rd|3)\b/i.test(message)) idxs.push(3);
      if (/\b(fourth|4th|4)\b/i.test(message)) idxs.push(4);
      if (/\b(fifth|5th|5)\b/i.test(message)) idxs.push(5);
      result.selected_indices = idxs;
    }
  }

  if (
    result.mode === "website_qa" &&
    /\b(merge|combine|split|deduplicate|dedupe)\b/i.test(message) &&
    /\b(categor|feed|source|rss)\b/i.test(message)
  ) {
    result.mode = "manage_categories";
    if (!result.category_action || result.category_action === "none") {
      result.category_action = /\bsplit\b/i.test(message)
        ? "split"
        : /\bdedup/i.test(message)
        ? "deduplicate"
        : "merge";
    }
    if (
      (!Array.isArray(result.source_categories) || result.source_categories.length === 0) &&
      Array.isArray(existingCategories)
    ) {
      const lowMsg = message.toLowerCase();
      result.source_categories = existingCategories.filter((c) => lowMsg.includes(String(c).toLowerCase()));
    }
  }

  return result;
}

// Tool 2: get_user_preferences (Supabase profile + existing subscriptions + rejected sources)
export async function get_user_preferences(supabaseCfg, userId, clientContext = {}) {
  const prefs = {
    positiveKeywords: Array.isArray(clientContext.userInterests) ? clientContext.userInterests : [],
    negativeKeywords: Array.isArray(clientContext.userDisinterests) ? clientContext.userDisinterests : [],
    subscribedUrls: new Set(
      Array.isArray(clientContext.subscribedUrls)
        ? clientContext.subscribedUrls.map((u) => String(u).trim().toLowerCase())
        : []
    ),
    rejectedUrls: new Set(
      Array.isArray(clientContext.rejectedUrls)
        ? clientContext.rejectedUrls.map((u) => String(u).trim().toLowerCase())
        : []
    ),
    existingCategories: Array.isArray(clientContext.existingCategories)
      ? clientContext.existingCategories
      : [],
  };

  if (!supabaseCfg || !userId) return prefs;

  const headers = {
    apikey: supabaseCfg.key,
    Authorization: `Bearer ${supabaseCfg.key}`,
  };

  try {
    const [profRes, srcRes, catRes, fbRes] = await Promise.allSettled([
      fetch(
        `${supabaseCfg.url}/rest/v1/user_interest_profiles?select=long_term_weights,keyword_flags&user_id=eq.${encodeURIComponent(
          userId
        )}&limit=1`,
        { headers, signal: AbortSignal.timeout(4000) }
      ),
      fetch(
        `${supabaseCfg.url}/rest/v1/user_sources?select=rss(rss_url)&user_id=eq.${encodeURIComponent(userId)}`,
        { headers, signal: AbortSignal.timeout(4000) }
      ),
      fetch(
        `${supabaseCfg.url}/rest/v1/categories?select=id,name,visibility&owner_id=eq.${encodeURIComponent(
          userId
        )}&visibility=eq.private`,
        { headers, signal: AbortSignal.timeout(4000) }
      ),
      fetch(
        `${supabaseCfg.url}/rest/v1/user_rss_feedback?select=rss_url,feedback&user_id=eq.${encodeURIComponent(userId)}`,
        { headers, signal: AbortSignal.timeout(4000) }
      ),
    ]);

    if (profRes.status === "fulfilled" && profRes.value.ok) {
      const rows = await profRes.value.json();
      const row = Array.isArray(rows) ? rows[0] : null;
      if (row?.long_term_weights) {
        const flags = row.keyword_flags || {};
        const pos = [];
        const neg = [];
        for (const [kw, w] of Object.entries(row.long_term_weights)) {
          if (flags[kw] === 0) continue;
          if (Number(w) < 0) neg.push(kw);
          else if (Number(w) > 0) pos.push([kw, Number(w)]);
        }
        pos.sort((a, b) => b[1] - a[1]);
        if (pos.length > 0) prefs.positiveKeywords = pos.slice(0, 12).map((x) => x[0]);
        if (neg.length > 0) prefs.negativeKeywords = [...new Set([...prefs.negativeKeywords, ...neg])];
      }
    }

    if (srcRes.status === "fulfilled" && srcRes.value.ok) {
      const rows = await srcRes.value.json();
      for (const r of Array.isArray(rows) ? rows : []) {
        const u = r?.rss?.rss_url;
        if (u) prefs.subscribedUrls.add(String(u).trim().toLowerCase());
      }
    }

    if (catRes.status === "fulfilled" && catRes.value.ok) {
      const rows = await catRes.value.json();
      prefs.existingCategories = (Array.isArray(rows) ? rows : []).map((c) => c.name).filter(Boolean);
    }

    if (fbRes.status === "fulfilled" && fbRes.value.ok) {
      const rows = await fbRes.value.json();
      for (const r of Array.isArray(rows) ? rows : []) {
        if (r?.rss_url && (r.feedback === "rejected" || r.feedback === "removed")) {
          prefs.rejectedUrls.add(String(r.rss_url).trim().toLowerCase());
        }
      }
    }
  } catch {
    // Graceful fallback to client-provided context
  }

  return prefs;
}

// Tool 3: generate_search_queries
export async function generate_search_queries(callLLM, intent, prefs) {
  const sys = [
    "Generate 3 concise web search queries to find credible news websites, journals, or publishers with RSS/Atom feeds for the user's topic.",
    'Return ONLY JSON: {"queries": ["query 1", "query 2", "query 3"]}',
  ].join("\n");
  const userPrompt = `Topic: ${intent.primary_topic}
Subtopics: ${(intent.subtopics || []).join(", ")}
Geography: ${intent.geography || "global"}
Source type: ${intent.source_type || "news"}
Exclusions: ${(intent.exclusions || []).join(", ") || "none"}
Refinement: ${intent.refinement_instruction || "none"}
User dislikes: ${(prefs.negativeKeywords || []).slice(0, 5).join(", ") || "none"}`;

  const out = await callLLM(
    [
      { role: "system", content: sys },
      { role: "user", content: userPrompt },
    ],
    { temperature: 0.2, maxTokens: 160 }
  );
  const parsed = parseJsonSafe(out.content);
  const qs = Array.isArray(parsed?.queries) ? parsed.queries.filter((q) => typeof q === "string" && q.trim()) : [];
  if (qs.length > 0) return qs.slice(0, 3);
  return [
    `${intent.primary_topic} ${intent.source_type || "news"} rss feed`,
    `${intent.primary_topic} ${intent.geography || ""} news publisher`,
  ];
}

// Tool 4: search_web (DuckDuckGo HTML + Google News RSS fallback -> real publisher URLs)
export async function search_web(queries, maxPerQuery = 4) {
  const foundSites = new Map();

  for (const q of queries.slice(0, 3)) {
    const trimmed = String(q || "").trim();
    if (!trimmed) continue;

    try {
      const ddgRes = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(trimmed)}`, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        },
        signal: AbortSignal.timeout(4500),
      });
      if (ddgRes.ok) {
        const html = await ddgRes.text();
        const blocks = html.split('class="result__body"').slice(1, maxPerQuery + 3);
        for (const block of blocks) {
          const tMatch = block.match(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
          if (!tMatch) continue;
          let url = tMatch[1].replace(/&amp;/g, "&");
          const uddg = url.match(/[?&]uddg=([^&]+)/);
          if (uddg) {
            try {
              url = decodeURIComponent(uddg[1]);
            } catch {
              // keep
            }
          }
          if (!isSafePublicHttpUrl(url)) continue;
          const origin = new URL(url).origin;
          if (!foundSites.has(origin)) {
            foundSites.set(origin, {
              origin,
              discoveredFromUrl: url,
              title: stripHtml(tMatch[2]),
            });
          }
        }
      }
    } catch {
      // ignore DDG timeout
    }

    // Google News RSS fallback/supplement for publisher discovery
    if (foundSites.size < 4) {
      try {
        const gRes = await fetch(
          `https://news.google.com/rss/search?q=${encodeURIComponent(trimmed)}&hl=en-IN&gl=IN&ceid=IN:en`,
          {
            headers: { "User-Agent": "Mozilla/5.0 (compatible; ElinityBot/1.0)" },
            signal: AbortSignal.timeout(4500),
          }
        );
        if (gRes.ok) {
          const xml = await gRes.text();
          const items = xml.split("<item>").slice(1, maxPerQuery + 2);
          for (const item of items) {
            const srcUrlMatch = item.match(/<source[^>]+url=["']([^"']+)["'][^>]*>([\s\S]*?)<\/source>/i);
            if (srcUrlMatch && isSafePublicHttpUrl(srcUrlMatch[1])) {
              const origin = new URL(srcUrlMatch[1]).origin;
              if (!foundSites.has(origin)) {
                foundSites.set(origin, {
                  origin,
                  discoveredFromUrl: origin,
                  title: stripHtml(srcUrlMatch[2]),
                });
              }
            }
          }
        }
      } catch {
        // ignore
      }
    }
  }

  return [...foundSites.values()].slice(0, 8);
}

// Tool 5 & 6: inspect_website + discover_rss_feeds
export async function discover_rss_feeds(siteInfo) {
  const candidateUrls = new Set();
  const origin = siteInfo.origin;
  const pageUrl = siteInfo.discoveredFromUrl || origin;
  let siteTitle = siteInfo.title || new URL(origin).hostname.replace(/^www\./, "");
  let siteDescription = "";

  // If the search result itself is already an XML/RSS URL, include it directly
  if (/\.(xml|rss|atom)(\?|$)|\/feed(\/|$)|\/rss(\/|$)/i.test(pageUrl)) {
    candidateUrls.add(pageUrl);
  }

  for (const target of [...new Set([pageUrl, origin])].slice(0, 2)) {
    if (!isSafePublicHttpUrl(target)) continue;
    try {
      const res = await fetch(target, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; ElinityBot/1.0)" },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) continue;
      const ctype = (res.headers.get("content-type") || "").toLowerCase();
      const body = (await res.text()).slice(0, 120000);

      if (ctype.includes("xml") || /<(rss|feed)\b/i.test(body.slice(0, 500))) {
        candidateUrls.add(target);
        continue;
      }

      const tMatch = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (tMatch) siteTitle = stripHtml(tMatch[1]).slice(0, 90) || siteTitle;

      const dMatch =
        body.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
        body.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
      if (dMatch) siteDescription = stripHtml(dMatch[1]).slice(0, 220);

      // Extract <link rel="alternate" type="application/rss+xml|atom+xml" href="...">
      const linkRegex = /<link\b[^>]*rel=["'][^"']*alternate[^"']*["'][^>]*>/gi;
      let lm;
      while ((lm = linkRegex.exec(body)) !== null) {
        const tag = lm[0];
        if (!/rss\+xml|atom\+xml|application\/xml|text\/xml/i.test(tag)) continue;
        const hrefMatch = tag.match(/href=["']([^"']+)["']/i);
        if (!hrefMatch) continue;
        try {
          const abs = new URL(hrefMatch[1], origin).href;
          if (isSafePublicHttpUrl(abs)) candidateUrls.add(abs);
        } catch {
          // ignore invalid href
        }
      }

      // Also scan anchor links pointing to rss/feed
      const aRegex = /<a\b[^>]*href=["']([^"']*(?:rss|feed|atom)[^"']*)["'][^>]*>/gi;
      let am;
      let count = 0;
      while ((am = aRegex.exec(body)) !== null && count < 4) {
        try {
          const abs = new URL(am[1], origin).href;
          if (isSafePublicHttpUrl(abs) && new URL(abs).origin === origin) {
            candidateUrls.add(abs);
            count++;
          }
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore site fetch failure
    }
  }

  // Common standard feed paths if none found in HTML
  if (candidateUrls.size === 0) {
    for (const suffix of ["/feed", "/rss", "/rss.xml", "/feed.xml", "/atom.xml"]) {
      candidateUrls.add(`${origin}${suffix}`);
    }
  }

  return {
    siteTitle,
    siteDescription,
    websiteUrl: origin,
    feedCandidates: [...candidateUrls].slice(0, 4),
  };
}

// Tool 7: validate_rss_feed (strictly fetches & parses actual RSS/Atom XML, never fabricates)
export async function validate_rss_feed(feedUrl, siteMeta) {
  if (!isSafePublicHttpUrl(feedUrl)) return null;
  try {
    const res = await fetch(feedUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; ElinityBot/1.0)",
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9",
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const xml = await res.text();
    if (!/<(rss|feed|rdf:RDF)\b/i.test(xml.slice(0, 1500))) return null;

    const isAtom = /<feed\b/i.test(xml.slice(0, 1500)) && !/<rss\b/i.test(xml.slice(0, 1500));
    const itemTag = isAtom ? "<entry" : "<item";
    const blocks = xml.split(new RegExp(itemTag + "(?:\\s|>)", "i")).slice(1, 9);
    if (blocks.length === 0) return null;

    const feedTitleMatch = xml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const feedTitle = stripHtml(feedTitleMatch?.[1] || "") || siteMeta.siteTitle;

    const articles = [];
    let newestTs = 0;

    for (const blk of blocks) {
      const tMatch = blk.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const lMatch = isAtom
        ? blk.match(/<link[^>]+href=["']([^"']+)["']/i)
        : blk.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
      const dMatch = blk.match(/<(?:description|summary|content:encoded)[^>]*>([\s\S]*?)<\/(?:description|summary|content:encoded)>/i);
      const dateMatch = blk.match(/<(?:pubDate|published|updated|dc:date)[^>]*>([\s\S]*?)<\/(?:pubDate|published|updated|dc:date)>/i);

      const title = stripHtml(tMatch?.[1] || "");
      const link = stripHtml(lMatch?.[1] || "");
      const summary = stripHtml(dMatch?.[1] || "").slice(0, 220);
      const pubRaw = stripHtml(dateMatch?.[1] || "");
      const ts = pubRaw ? Date.parse(pubRaw) : 0;
      if (ts && !Number.isNaN(ts) && ts > newestTs) newestTs = ts;

      if (title) {
        articles.push({ title, link, summary, published_at: pubRaw || null });
      }
    }

    if (articles.length === 0) return null;

    const daysSinceLatest = newestTs ? Math.max(0, (Date.now() - newestTs) / 86400000) : 7;
    // Freshness score 0..1
    const freshnessScore = daysSinceLatest <= 2 ? 1.0 : daysSinceLatest <= 7 ? 0.8 : daysSinceLatest <= 30 ? 0.5 : 0.2;

    return {
      source_name: feedTitle.slice(0, 80),
      website_url: siteMeta.websiteUrl,
      rss_url: feedUrl,
      description: siteMeta.siteDescription || `Verified RSS feed from ${feedTitle}`,
      article_count: articles.length,
      recent_articles: articles.slice(0, 4),
      freshness_score: freshnessScore,
      days_since_latest: Number(daysSinceLatest.toFixed(1)),
      verified: true,
    };
  } catch {
    return null;
  }
}

// Tool 8 & 9: analyze_recent_articles + rank_sources
// Weights: Topic relevance 35%, Source credibility 25%, Article freshness 20%, Feed reliability 10%, User preference alignment 10%
export async function analyze_and_rank_sources(callLLM, verifiedFeeds, intent, prefs) {
  if (!verifiedFeeds.length) return [];

  const feedSummary = verifiedFeeds
    .map(
      (f, idx) =>
        `[${idx}] ${f.source_name} (${f.website_url})\nRecent titles: ${f.recent_articles
          .map((a) => a.title)
          .join(" | ")}`
    )
    .join("\n\n");

  const sys = [
    "Evaluate each verified RSS feed strictly from its recent article titles.",
    `Requested topic: ${intent.primary_topic} (subtopics: ${(intent.subtopics || []).join(", ")})`,
    `Exclusions (must penalize/exclude if matched): ${(intent.exclusions || []).join(", ") || "none"}`,
    `User dislikes: ${(prefs.negativeKeywords || []).join(", ") || "none"}`,
    "For each feed index, return JSON:",
    '{"evaluations":[{"idx":0,"relevance":0.85,"credibility":0.85,"alignment":0.8,"exclude":false,"topics":["t1","t2"],"reason":"1 sentence why it fits or not"}]}',
  ].join("\n");

  let evalMap = new Map();
  try {
    const out = await callLLM(
      [
        { role: "system", content: sys },
        { role: "user", content: feedSummary },
      ],
      { temperature: 0.1, maxTokens: 520 }
    );
    const parsed = parseJsonSafe(out.content);
    for (const ev of Array.isArray(parsed?.evaluations) ? parsed.evaluations : []) {
      evalMap.set(Number(ev.idx), ev);
    }
  } catch {
    // fallback scoring below
  }

  const ranked = [];
  for (let i = 0; i < verifiedFeeds.length; i++) {
    const feed = verifiedFeeds[i];
    const ev = evalMap.get(i) || {};
    if (ev.exclude === true) continue;

    const relevance = Math.max(0, Math.min(1, Number(ev.relevance ?? 0.65)));
    if (relevance < 0.35) continue;

    const credibility = Math.max(0, Math.min(1, Number(ev.credibility ?? 0.75)));
    const freshness = feed.freshness_score ?? 0.7;
    const reliability = feed.article_count >= 3 ? 1.0 : 0.7;
    const alignment = Math.max(0, Math.min(1, Number(ev.alignment ?? 0.75)));

    const totalScore =
      relevance * 0.35 +
      credibility * 0.25 +
      freshness * 0.2 +
      reliability * 0.1 +
      alignment * 0.1;

    ranked.push({
      source_name: feed.source_name,
      website_url: feed.website_url,
      rss_url: feed.rss_url,
      description: feed.description,
      topics: Array.isArray(ev.topics) && ev.topics.length > 0 ? ev.topics.slice(0, 4) : [intent.primary_topic],
      why_recommended:
        String(ev.reason || "").trim() ||
        `Verified active feed publishing recent articles related to ${intent.primary_topic}.`,
      recent_articles: feed.recent_articles.slice(0, 3),
      verification_status: `Verified (${feed.article_count} recent articles)`,
      score: Math.round(totalScore * 100),
      days_since_latest: feed.days_since_latest,
    });
  }

  ranked.sort((a, b) => b.score - a.score);
  return ranked.slice(0, 5);
}

// Main Orchestrator
export async function runRssDiscoveryAgent({
  callLLM,
  supabaseCfg,
  userId,
  message,
  history,
  priorSession,
  intent,
  clientContext = {},
}) {
  const prefs = await get_user_preferences(supabaseCfg, userId, clientContext);

  // Handle follow-up feedback on an active investigation without restarting search unnecessarily
  if (intent.mode === "rss_feedback" && priorSession?.candidates?.length > 0) {
    const candidates = priorSession.candidates;
    let proposedCategory = priorSession.proposedCategory || intent.proposed_category || "Custom News";

    if (intent.feedback_action === "change_category" && intent.proposed_category) {
      proposedCategory = intent.proposed_category;
      return {
        reply: `Updated the target custom category to "${proposedCategory}". Click Approve & Add on the sources you want, or tell me which ones to add (e.g., "add the first and third").`,
        rssSession: { ...priorSession, proposedCategory, state: AGENT_STATES.WAITING_FOR_FEEDBACK },
        recommendations: candidates,
        proposedCategory,
        clientActions: [],
        agentSteps: [`Updated target category to "${proposedCategory}"`],
      };
    }

    if (intent.feedback_action === "approve") {
      const idxs =
        Array.isArray(intent.selected_indices) && intent.selected_indices.length > 0
          ? intent.selected_indices.map((n) => Number(n) - 1).filter((i) => i >= 0 && i < candidates.length)
          : candidates.map((_, i) => i);

      const approved = idxs.map((i) => candidates[i]).filter(Boolean);
      if (approved.length === 0) {
        return {
          reply: "Please tell me which numbered source(s) you'd like to add (for example: 'add 1 and 2').",
          rssSession: priorSession,
          recommendations: candidates,
          proposedCategory,
          clientActions: [],
          agentSteps: [],
        };
      }

      return {
        reply: `Adding ${approved.length} verified source(s) (${approved
          .map((s) => s.source_name)
          .join(", ")}) to your custom category "${proposedCategory}".`,
        rssSession: {
          ...priorSession,
          state: AGENT_STATES.SOURCE_ADDED,
        },
        recommendations: [],
        proposedCategory,
        clientActions: [
          {
            type: "approve_rss_sources",
            categoryName: proposedCategory,
            sources: approved,
          },
        ],
        agentSteps: [`Approved ${approved.length} source(s) -> "${proposedCategory}"`],
      };
    }

    if (intent.feedback_action === "reject") {
      const idxs = new Set(
        (intent.selected_indices || []).map((n) => Number(n) - 1).filter((i) => i >= 0 && i < candidates.length)
      );
      const rejected = candidates.filter((_, i) => idxs.has(i));
      const remaining = candidates.filter((_, i) => !idxs.has(i));
      return {
        reply:
          remaining.length > 0
            ? `Removed ${rejected.map((r) => r.source_name).join(", ")}. Here are the remaining verified sources for "${proposedCategory}" — let me know which ones to add or how to refine.`
            : "Removed those sources. Tell me how you'd like to refine the search and I'll discover fresh feeds.",
        rssSession: {
          ...priorSession,
          candidates: remaining,
          state: remaining.length > 0 ? AGENT_STATES.WAITING_FOR_FEEDBACK : AGENT_STATES.REFINE_SEARCH,
        },
        recommendations: remaining,
        proposedCategory,
        clientActions: rejected.length
          ? [{ type: "reject_rss_sources", sources: rejected, reason: message }]
          : [],
        agentSteps: [`Filtered out ${rejected.length} rejected source(s)`],
      };
    }

    // Refine search based on prior intent + new constraints
    intent = {
      ...priorSession.intent,
      ...intent,
      primary_topic: intent.primary_topic || priorSession.intent?.primary_topic,
      exclusions: [...new Set([...(priorSession.intent?.exclusions || []), ...(intent.exclusions || [])])],
      refinement_instruction: intent.refinement_instruction || message,
      proposed_category: proposedCategory,
    };
  }

  // Run discovery pipeline (with up to 1 automatic query reformulation if initial pass yields < 2 relevant feeds)
  const agentSteps = [];
  let queries = await generate_search_queries(callLLM, intent, prefs);
  agentSteps.push(`Generated ${queries.length} discovery queries`);

  let ranked = [];
  const seenFeedUrls = new Set();
  const seenValidHosts = new Set();
  const allVerifiedFeeds = [];

  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt === 1) {
      const retryIntent = {
        ...intent,
        refinement_instruction: `${intent.refinement_instruction || ""} Find official newsroom RSS XML feeds or science/specialty publications for ${intent.primary_topic}`.trim(),
      };
      queries = await generate_search_queries(callLLM, retryIntent, prefs);
      agentSteps.push(`Reformulated ${queries.length} queries`);
    }

    const sites = await search_web(queries, 5);
    agentSteps.push(`Found ${sites.length} candidate publishers`);
    if (sites.length === 0) continue;

    const discoveryResults = await Promise.allSettled(sites.slice(0, 8).map((s) => discover_rss_feeds(s)));
    const feedJobs = [];

    for (const res of discoveryResults) {
      if (res.status !== "fulfilled") continue;
      const meta = res.value;
      for (const fUrl of meta.feedCandidates) {
        const low = fUrl.toLowerCase();
        if (seenFeedUrls.has(low)) continue;
        if (prefs.subscribedUrls.has(low) || prefs.rejectedUrls.has(low)) continue;
        seenFeedUrls.add(low);
        feedJobs.push({ fUrl, meta });
      }
    }
    agentSteps.push(`Inspecting ${feedJobs.length} candidate RSS/Atom feeds`);

    const validationResults = await Promise.allSettled(
      feedJobs.slice(0, 20).map(({ fUrl, meta }) => validate_rss_feed(fUrl, meta))
    );
    for (const vRes of validationResults) {
      if (vRes.status !== "fulfilled" || !vRes.value) continue;
      const vf = vRes.value;
      const hostKey = new URL(vf.website_url).hostname;
      if (seenValidHosts.has(hostKey)) continue;
      seenValidHosts.add(hostKey);
      allVerifiedFeeds.push(vf);
    }
    agentSteps.push(`Verified ${allVerifiedFeeds.length} active RSS/Atom feeds`);

    if (allVerifiedFeeds.length > 0) {
      ranked = await analyze_and_rank_sources(callLLM, allVerifiedFeeds, intent, prefs);
      if (ranked.length >= 2) break;
    }
  }

  if (allVerifiedFeeds.length === 0) {
    return {
      reply: `I investigated candidate publishers for "${intent.primary_topic}", but none exposed a valid, active RSS/Atom feed (or you are already subscribed to them). Would you like me to broaden or adjust the topic?`,
      rssSession: { state: AGENT_STATES.NO_VALID_SOURCE_FOUND, intent, candidates: [] },
      recommendations: [],
      proposedCategory: intent.proposed_category || "Custom News",
      clientActions: [],
      agentSteps,
    };
  }

  agentSteps.push(`Ranked top ${ranked.length} relevant sources`);

  if (ranked.length === 0) {
    return {
      reply: `I found ${allVerifiedFeeds.length} feeds, but their recent articles didn't match "${intent.primary_topic}" closely enough (or matched your exclusions). Tell me if you'd like to adjust the topic or exclusions.`,
      rssSession: { state: AGENT_STATES.NO_VALID_SOURCE_FOUND, intent, candidates: [] },
      recommendations: [],
      proposedCategory: intent.proposed_category || "Custom News",
      clientActions: [],
      agentSteps,
    };
  }

  const proposedCategory = intent.proposed_category || intent.primary_topic || "Custom News";
  const intro = `I found and verified ${ranked.length} active RSS source(s) covering ${intent.primary_topic}. Review the cards below — you can approve or reject individual sources, refine the search, or tell me which ones to add to "${proposedCategory}".`;

  return {
    reply: intro,
    rssSession: {
      state: AGENT_STATES.WAITING_FOR_FEEDBACK,
      intent,
      candidates: ranked,
      proposedCategory,
    },
    recommendations: ranked,
    proposedCategory,
    clientActions: [],
    agentSteps,
  };
}

// Category Merge, Split & Deduplication Agent
export async function runCategoryManagementAgent({
  callLLM,
  userId,
  message,
  intent,
  clientContext = {},
}) {
  if (!userId) {
    return {
      reply: "Please sign in to merge, split, or deduplicate your custom categories.",
      clientActions: [],
      agentSteps: [],
    };
  }

  const privateCats = Array.isArray(clientContext.privateCategories)
    ? clientContext.privateCategories
    : [];

  if (privateCats.length === 0) {
    return {
      reply: "You don't have any custom private categories yet. Ask me to discover RSS sources for a topic to create one!",
      clientActions: [],
      agentSteps: [],
    };
  }

  const action = String(intent.category_action || "").toLowerCase();
  const norm = (s) => String(s || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  if (action === "deduplicate") {
    return {
      reply: "Deduplicating your custom categories and removing any duplicate RSS links across them.",
      clientActions: [{ type: "deduplicate_categories" }],
      agentSteps: ["Deduplicated custom categories & RSS mappings"],
    };
  }

  if (action === "merge") {
    let srcNames = Array.isArray(intent.source_categories) ? intent.source_categories : [];
    if (srcNames.length < 2) {
      const lowMsg = String(message || "").toLowerCase();
      srcNames = privateCats
        .map((c) => c.name)
        .filter((name) => lowMsg.includes(String(name).toLowerCase()));
    }
    const matched = [];
    for (const reqName of srcNames) {
      const nReq = norm(reqName);
      const hit = privateCats.find((c) => {
        const nc = norm(c.name);
        return nc === nReq || nc.includes(nReq) || nReq.includes(nc);
      });
      if (hit && !matched.some((m) => m.id === hit.id)) matched.push(hit);
    }

    if (matched.length < 2) {
      const namesList = privateCats.map((c) => `"${c.name}"`).join(", ");
      return {
        reply: `I need at least two of your existing categories to merge. Your current private categories are: ${namesList}. Tell me which ones to merge and what to name the combined category.`,
        clientActions: [],
        agentSteps: [],
      };
    }

    const targetName =
      (Array.isArray(intent.target_categories) && intent.target_categories[0]) ||
      intent.proposed_category ||
      matched.map((m) => m.name).join(" & ");

    return {
      reply: `Merging ${matched.map((m) => `"${m.name}"`).join(" + ")} into "${targetName}" and deduplicating RSS links.`,
      clientActions: [
        {
          type: "merge_categories",
          sourceCategoryIds: matched.map((m) => m.id),
          targetCategoryName: targetName,
        },
      ],
      agentSteps: [`Merged ${matched.length} categories -> "${targetName}"`],
    };
  }

  if (action === "split") {
    const srcNames = Array.isArray(intent.source_categories) ? intent.source_categories : [];
    const targets = Array.isArray(intent.target_categories)
      ? intent.target_categories.filter(Boolean).slice(0, 2)
      : [];

    const srcCat =
      privateCats.find((c) => {
        const nc = norm(c.name);
        return srcNames.some((s) => nc === norm(s) || nc.includes(norm(s)) || norm(s).includes(nc));
      }) || privateCats[0];

    if (!srcCat || targets.length < 2) {
      return {
        reply: `Tell me which category to split and the two new category names (for example: "Split Technology into AI Research and Hardware"). Your categories: ${privateCats
          .map((c) => `"${c.name}"`)
          .join(", ")}.`,
        clientActions: [],
        agentSteps: [],
      };
    }

    const feeds = Array.isArray(srcCat.feeds) ? srcCat.feeds : [];
    if (feeds.length === 0) {
      return {
        reply: `"${srcCat.name}" has 0 RSS links right now, so there are no feeds to split into "${targets[0]}" and "${targets[1]}".`,
        clientActions: [],
        agentSteps: [],
      };
    }

    // Use LLM to classify each RSS feed into one of the two target categories
    const sys = [
      `Assign each RSS feed into one of these two categories: "${targets[0]}" or "${targets[1]}".`,
      'Return ONLY JSON: {"assignments":[{"rss_id":"...","target":"..."}]}',
    ].join("\n");
    const feedList = feeds.map((f) => `- id=${f.id} | name=${f.name} | url=${f.rss_url}`).join("\n");

    let assignMap = new Map();
    try {
      const out = await callLLM(
        [
          { role: "system", content: sys },
          { role: "user", content: feedList },
        ],
        { temperature: 0.1, maxTokens: 320 }
      );
      const parsed = parseJsonSafe(out.content);
      for (const a of Array.isArray(parsed?.assignments) ? parsed.assignments : []) {
        if (a?.rss_id && a?.target) {
          const chosen = norm(a.target).includes(norm(targets[1])) ? targets[1] : targets[0];
          assignMap.set(String(a.rss_id), chosen);
        }
      }
    } catch {
      // fallback round-robin
    }

    const assignments = feeds.map((f, idx) => ({
      rssId: f.id,
      targetCategoryName: assignMap.get(String(f.id)) || targets[idx % 2],
    }));

    return {
      reply: `Splitting "${srcCat.name}" (${feeds.length} feeds) into "${targets[0]}" and "${targets[1]}".`,
      clientActions: [
        {
          type: "split_category",
          sourceCategoryId: srcCat.id,
          sourceCategoryName: srcCat.name,
          assignments,
        },
      ],
      agentSteps: [`Split "${srcCat.name}" -> "${targets[0]}" & "${targets[1]}"`],
    };
  }

  return {
    reply: `You can merge two categories (e.g. "Merge Biology Research and Science into Bio Science"), split one into two (e.g. "Split Technology into AI and Hardware"), or say "Deduplicate my categories".`,
    clientActions: [],
    agentSteps: [],
  };
}

// UI Click & Navigation Agent
export function runUiActionAgent({ message, intent, uiContext = {} }) {
  const target = String(intent?.ui_target || message || "").trim();
  const low = `${target} ${message}`.toLowerCase();

  // Security guard: never automate login, signup, or password actions
  if (/\b(log\s*in|sign\s*in|sign\s*up|register|password|passcode|otp|credential)\b/i.test(low)) {
    return {
      reply:
        "For your security, I cannot perform login, sign-up, or password actions. Please use the Sign in or Account menu directly.",
      clientActions: [],
      agentSteps: [],
    };
  }

  // Logout / Sign out
  if (/\b(log\s*out|sign\s*out)\b/i.test(low)) {
    return {
      reply: "Signing you out now...",
      clientActions: [{ type: "logout" }],
      agentSteps: ["Signed out"],
    };
  }

  // Chatbot window commands
  if (/\bclear chat\b/i.test(low)) {
    return {
      reply: "Cleared the chat history.",
      clientActions: [{ type: "chat_ui", action: "clear" }],
      agentSteps: ["Cleared chat"],
    };
  }
  if (/\b(expand|maximize)\s*(chat|window)?\b/i.test(low)) {
    return {
      reply: "Expanded the chat window.",
      clientActions: [{ type: "chat_ui", action: "expand" }],
      agentSteps: ["Expanded chat window"],
    };
  }
  if (/\b(close|hide)\s*(chat|window)\b/i.test(low)) {
    return {
      reply: "Closing the chat window.",
      clientActions: [{ type: "chat_ui", action: "close" }],
      agentSteps: ["Closed chat window"],
    };
  }

  // Known route shortcuts when user asks to open a page/tab
  const routeMap = [
    { re: /\b(broadcast|live)\b/i, to: "/dashboard?view=broadcast", label: "Broadcast" },
    { re: /\b(saved(\s+newsletters|\s+articles|\s+stories)?|bookmarks?)\b/i, to: "/dashboard?view=saved", label: "Saved Newsletters" },
    { re: /\bjournals?\b/i, to: "/dashboard?view=journals", label: "Journals" },
    { re: /\b(newspaper|broadsheet|3-page)\b/i, to: "/newspaper", label: "Daily 3-Page Newspaper" },
    { re: /\b(interests?|reading graph|history)\b/i, to: "/interests", label: "Your Interests & History" },
    { re: /\b(how trending|trending works|pipeline)\b/i, to: "/how-trending-works", label: "How Trending Works" },
    { re: /\b(legal|terms|privacy|disclaimer)\b/i, to: "/legal", label: "Legal & Terms" },
    { re: /\bmanage\b/i, to: "/dashboard?view=manage", label: "Manage" },
    { re: /\bpublic\b/i, to: "/dashboard?view=public", label: "Public" },
    { re: /\barticles?\b/i, to: "/dashboard?view=articles", label: "Articles" },
    { re: /\bdashboard|home\b/i, to: "/dashboard?view=feed", label: "Dashboard" },
  ];

  // Prefer clicking a matching visible button on the current page first!
  const visible = Array.isArray(uiContext?.visibleControls) ? uiContext.visibleControls : [];
  const cleanTarget = target
    .replace(/^(click|press|tap|open|go to|navigate to|toggle|hit)\s+/i, "")
    .replace(/\b(button|link|tab)\b/gi, "")
    .trim();

  if (cleanTarget) {
    const tLow = cleanTarget.toLowerCase();
    const matchedControl =
      visible.find((c) => c.toLowerCase() === tLow) ||
      visible.find((c) => c.toLowerCase().includes(tLow) || tLow.includes(c.toLowerCase()));

    if (matchedControl && intent?.ui_action_type !== "navigate") {
      return {
        reply: `Clicked "${matchedControl}".`,
        clientActions: [{ type: "click_element", label: matchedControl }],
        agentSteps: [`Clicked "${matchedControl}"`],
      };
    }
  }

  for (const r of routeMap) {
    if (r.re.test(low)) {
      return {
        reply: `Opening ${r.label}...`,
        clientActions: [{ type: "navigate", to: r.to }],
        agentSteps: [`Navigated to ${r.label}`],
      };
    }
  }

  if (cleanTarget) {
    return {
      reply: `Trying to click "${cleanTarget}" on this page.`,
      clientActions: [{ type: "click_element", label: cleanTarget }],
      agentSteps: [`Clicked "${cleanTarget}"`],
    };
  }

  return {
    reply: "Tell me which button or page you want me to click or open (for example: 'Open Broadcast', 'Click Daily Email', or 'Click Next Page').",
    clientActions: [],
    agentSteps: [],
  };
}
