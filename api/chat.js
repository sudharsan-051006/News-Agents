// Vercel Serverless Function: Elinity Website Assistant + Agentic RSS Source Discovery
import { WEBSITE_KNOWLEDGE } from "./websiteKnowledge.js";
import {
  understand_user_intent,
  runRssDiscoveryAgent,
  runCategoryManagementAgent,
  runUiActionAgent,
} from "./rssDiscoveryAgent.js";

const DEFAULT_RAGAI_URL = "https://sudharsan051006-movie-sentiment.hf.space";

function getSupabaseRestConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  return url && key ? { url, key } : null;
}

async function callLLM(baseUrl, authHeaders, messages, { temperature = 0.25, maxTokens = 520, timeoutMs = 45000 } = {}) {
  const groqKey = (process.env.GROQ_API_KEY || "").trim();
  if (groqKey) {
    const groqCandidates = [];
    for (const m of [
      (process.env.GROQ_MODEL || "").trim(),
      "openai/gpt-oss-20b",
      "openai/gpt-oss-120b",
      "qwen/qwen3.8-27b",
    ]) {
      if (m && !groqCandidates.includes(m)) groqCandidates.push(m);
    }

    for (const groqModel of groqCandidates) {
      try {
        const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${groqKey}`,
          },
          body: JSON.stringify({
            model: groqModel,
            messages,
            temperature,
            max_tokens: maxTokens,
          }),
          signal: AbortSignal.timeout(Math.min(timeoutMs, 20000)),
        });
        if (groqRes.ok) {
          const groqData = await groqRes.json();
          return {
            content: groqData?.choices?.[0]?.message?.content?.trim() || "",
            model: groqData?.model || groqModel,
          };
        }
        console.warn(`Groq fallback (${groqModel} -> ${groqRes.status}):`, await groqRes.text().catch(() => ""));
      } catch (groqErr) {
        console.warn(`Groq fallback (${groqModel}):`, groqErr?.message || groqErr);
      }
    }
  }

  const llmRes = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      messages,
      temperature,
      max_tokens: maxTokens,
      frequency_penalty: 0.4,
      presence_penalty: 0.2,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!llmRes.ok) {
    const errText = await llmRes.text().catch(() => "");
    const err = new Error(
      llmRes.status === 503
        ? "Elinity AI model is warming up. Please retry in a few seconds."
        : `LLM request failed (${llmRes.status}): ${errText.slice(0, 200)}`
    );
    err.status = llmRes.status;
    throw err;
  }

  const llmData = await llmRes.json();
  return {
    content: llmData?.choices?.[0]?.message?.content?.trim() || "",
    model: llmData?.model || "Llama-3.2-3B-Instruct",
  };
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
      userId = null,
      rssSession = null,
      clientContext = {},
      uiContext = {},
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
          .filter(
            (m) =>
              m &&
              typeof m.content === "string" &&
              m.content.trim() &&
              !/aborted due to timeout|could not reach elinity ai/i.test(m.content)
          )
          .slice(-8)
      : [];

    if (cleanMessages.length === 0) {
      return res.status(400).json({ error: "No messages provided." });
    }

    const latestUserMsg = [...cleanMessages].reverse().find((m) => m.role === "user")?.content || "";
    const boundCallLLM = (msgs, opts) => callLLM(baseUrl, authHeaders, msgs, opts);

    // 1. Semantic LLM Intent Detection
    const intent = await understand_user_intent(
      boundCallLLM,
      latestUserMsg,
      cleanMessages,
      rssSession,
      clientContext?.existingCategories || [],
      uiContext
    );

    // 1b. UI Click / Navigation Action path
    if (intent.mode === "ui_action") {
      const uiRes = runUiActionAgent({ message: latestUserMsg, intent, uiContext });
      return res.status(200).json({
        reply: uiRes.reply,
        recommendations: [],
        proposedCategory: "",
        rssSession,
        clientActions: uiRes.clientActions || [],
        agentSteps: uiRes.agentSteps || [],
        sources: [],
      });
    }

    // 2. Category Merge / Split / Deduplication path
    if (intent.mode === "manage_categories") {
      const catResult = await runCategoryManagementAgent({
        callLLM: boundCallLLM,
        userId,
        message: latestUserMsg,
        intent,
        clientContext,
      });
      return res.status(200).json({
        reply: catResult.reply,
        recommendations: [],
        proposedCategory: "",
        rssSession,
        clientActions: catResult.clientActions || [],
        agentSteps: catResult.agentSteps || [],
        sources: [],
      });
    }

    // 3. Agentic RSS Source Discovery / Follow-up Feedback path
    if (intent.mode === "rss_discover" || intent.mode === "rss_feedback") {
      const supabaseCfg = getSupabaseRestConfig();
      const result = await runRssDiscoveryAgent({
        callLLM: boundCallLLM,
        supabaseCfg,
        userId,
        message: latestUserMsg,
        history: cleanMessages,
        priorSession: rssSession,
        intent,
        clientContext,
      });
      return res.status(200).json({
        reply: result.reply,
        recommendations: result.recommendations || [],
        proposedCategory: result.proposedCategory || "",
        rssSession: result.rssSession || null,
        clientActions: result.clientActions || [],
        agentSteps: result.agentSteps || [],
        sources: [],
      });
    }

    // 3. Website Assistant Q&A path
    const out = await boundCallLLM([
      { role: "system", content: WEBSITE_KNOWLEDGE },
      ...cleanMessages.map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content.trim(),
      })),
    ]);

    return res.status(200).json({
      reply: out.content || "Ask me anything about Elinity's pages, features, or discover new RSS sources!",
      recommendations: [],
      proposedCategory: "",
      rssSession,
      clientActions: [],
      agentSteps: [],
      sources: [],
      model: out.model,
    });
  } catch (err) {
    console.error("Elinity AI chat error:", err);
    return res.status(err?.status === 503 ? 502 : 500).json({
      error: err?.message || "Internal server error in Elinity AI.",
      sources: [],
      recommendations: [],
    });
  }
}
