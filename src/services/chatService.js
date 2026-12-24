import { supabase } from "../supabaseClient";
import { neonSql } from "../neonClient";
import { loadUserInterestProfile, getTopUserInterests } from "../lib/interestRecommender";

export async function loadChatHistoryFromNeon(userId) {
  if (!neonSql || !userId) return null;
  try {
    const rows = await neonSql`
      SELECT role, content, metadata
      FROM public.elinity_chat_history
      WHERE user_id = ${String(userId)}
      ORDER BY created_at DESC
      LIMIT 30
    `;
    if (!Array.isArray(rows) || rows.length === 0) return [];
    return rows.reverse().map((r) => ({
      role: r.role === "user" ? "user" : "assistant",
      content: r.content,
      ...(r.metadata && typeof r.metadata === "object" ? r.metadata : {}),
    }));
  } catch (err) {
    console.warn("Neon loadChatHistory warning:", err);
    return null;
  }
}

export async function saveChatMessageToNeon(userId, msg) {
  if (!neonSql || !userId || !msg?.content) return;
  try {
    const metadata = {};
    if (Array.isArray(msg.recommendations) && msg.recommendations.length > 0) {
      metadata.recommendations = msg.recommendations;
    }
    if (msg.proposedCategory) metadata.proposedCategory = msg.proposedCategory;
    if (Array.isArray(msg.agentSteps) && msg.agentSteps.length > 0) {
      metadata.agentSteps = msg.agentSteps;
    }
    if (msg.isError) metadata.isError = true;

    await neonSql`
      INSERT INTO public.elinity_chat_history (user_id, role, content, metadata)
      VALUES (${String(userId)}, ${msg.role === "user" ? "user" : "assistant"}, ${String(msg.content)}, ${JSON.stringify(metadata)}::jsonb)
    `;
  } catch (err) {
    console.warn("Neon saveChatMessage warning:", err);
  }
}

export async function clearChatHistoryInNeon(userId) {
  if (!neonSql || !userId) return;
  try {
    await neonSql`
      DELETE FROM public.elinity_chat_history
      WHERE user_id = ${String(userId)}
    `;
  } catch (err) {
    console.warn("Neon clearChatHistory warning:", err);
  }
}

export function collectVisibleUiControls() {
  if (typeof document === "undefined") return [];
  const els = document.querySelectorAll("button, a, [role='button'], [role='menuitem']");
  const labels = [];
  const seen = new Set();
  for (const el of els) {
    if (el.closest(".elinity-chat-panel") || el.closest(".elinity-chat-launcher")) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    const txt = (el.innerText || el.getAttribute("aria-label") || el.getAttribute("title") || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!txt || txt.length > 50 || seen.has(txt)) continue;
    seen.add(txt);
    labels.push(txt);
    if (labels.length >= 40) break;
  }
  return labels;
}

async function updateInterestWeightsForSource(userId, topics = [], delta = 3) {
  if (!userId || !Array.isArray(topics) || topics.length === 0) return;
  try {
    const { data: row } = await supabase
      .from("user_interest_profiles")
      .select("long_term_weights, keyword_flags")
      .eq("user_id", userId)
      .maybeSingle();

    const weights = { ...(row?.long_term_weights || {}) };
    const flags = { ...(row?.keyword_flags || {}) };

    for (const rawTopic of topics.slice(0, 5)) {
      const kw = String(rawTopic || "").trim().toLowerCase();
      if (kw.length < 2) continue;
      flags[kw] = 1;
      weights[kw] = Number(weights[kw] || 0) + delta;
    }

    await supabase
      .from("user_interest_profiles")
      .upsert(
        {
          user_id: userId,
          long_term_weights: weights,
          keyword_flags: flags,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
  } catch {
    // non-fatal
  }
}

export async function approveRssSources({ userId, categoryName, sources }) {
  if (!userId) throw new Error("Please sign in to add RSS sources to your custom categories.");
  if (!Array.isArray(sources) || sources.length === 0) return { added: 0 };

  const cleanCat = String(categoryName || "Custom News").trim() || "Custom News";

  // 1. Find or create private category for user
  let categoryId = null;
  const { data: existingCats } = await supabase
    .from("categories")
    .select("id, name")
    .eq("owner_id", userId)
    .eq("visibility", "private")
    .ilike("name", cleanCat)
    .limit(1);

  if (existingCats && existingCats[0]?.id) {
    categoryId = existingCats[0].id;
  } else {
    const { data: newCat, error: catErr } = await supabase
      .from("categories")
      .insert({
        owner_id: userId,
        name: cleanCat,
        description: `Custom category created by Elinity AI for ${cleanCat}`,
        visibility: "private",
      })
      .select("id")
      .single();
    if (catErr) throw catErr;
    categoryId = newCat.id;
  }

  let added = 0;
  for (const src of sources) {
    const rssUrl = String(src.rss_url || "").trim();
    if (!rssUrl) continue;

    // 2. Find or insert rss row
    let rssId = null;
    const { data: existingRss, error: rssLookupErr } = await supabase
      .from("rss")
      .select("id")
      .eq("rss_url", rssUrl)
      .maybeSingle();
    if (rssLookupErr) {
      console.error("RSS lookup failed:", rssLookupErr);
      continue;
    }

    if (existingRss?.id) {
      rssId = existingRss.id;
    } else {
      const { data: newRss, error: rssErr } = await supabase
        .from("rss")
        .insert({
          name: String(src.source_name || "Custom Source").slice(0, 80),
          rss_url: rssUrl,
          category: cleanCat,
          category_id: categoryId,
        })
        .select("id")
        .single();
      if (rssErr) {
        console.error("RSS insert failed:", rssErr);
        throw new Error(rssErr.message || `Could not insert RSS feed ${rssUrl}`);
      }
      rssId = newRss.id;
    }

    // 3. Link in category_sources & user_sources (matching CategoriesPanel.jsx exact insert pattern)
    const { data: existingLink } = await supabase
      .from("category_sources")
      .select("category_id")
      .eq("category_id", categoryId)
      .eq("rss_id", rssId)
      .maybeSingle();

    if (!existingLink) {
      const { error: linkErr } = await supabase
        .from("category_sources")
        .insert({ category_id: categoryId, rss_id: rssId });
      if (linkErr) {
        console.error("category_sources insert failed:", linkErr);
        throw new Error(linkErr.message || "Could not link RSS feed to category");
      }
    }

    const { data: existingUserSrc } = await supabase
      .from("user_sources")
      .select("rss_id")
      .eq("user_id", userId)
      .eq("rss_id", rssId)
      .maybeSingle();

    if (!existingUserSrc) {
      const { error: userSrcErr } = await supabase
        .from("user_sources")
        .insert({ user_id: userId, rss_id: rssId });
      if (userSrcErr) console.warn("user_sources insert warning:", userSrcErr);
    }

    const { data: existingUserCatSrc } = await supabase
      .from("user_category_sources")
      .select("rss_id")
      .eq("user_id", userId)
      .eq("category_id", categoryId)
      .eq("rss_id", rssId)
      .maybeSingle();

    if (!existingUserCatSrc) {
      const { error: userCatSrcErr } = await supabase
        .from("user_category_sources")
        .insert({ user_id: userId, category_id: categoryId, rss_id: rssId });
      if (userCatSrcErr) console.warn("user_category_sources insert warning:", userCatSrcErr);
    }

    // 4. Record feedback & update interest graph (non-blocking if optional table absent)
    try {
      await supabase.from("user_rss_feedback").upsert(
        {
          user_id: userId,
          rss_url: rssUrl,
          source_name: src.source_name || "",
          feedback: "approved",
          reason: `Added to ${cleanCat}`,
        },
        { onConflict: "user_id,rss_url" }
      );
    } catch {
      // optional table
    }

    await updateInterestWeightsForSource(userId, src.topics || [cleanCat], 4);
    added++;
  }

  if (added > 0 && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("elinity:rss-updated", { detail: { categoryName: cleanCat, added } }));
  }

  return { added, categoryName: cleanCat };
}

export async function rejectRssSources({ userId, sources, reason = "" }) {
  if (!userId || !Array.isArray(sources) || sources.length === 0) return;
  for (const src of sources) {
    const rssUrl = String(src.rss_url || "").trim();
    if (!rssUrl) continue;
    try {
      await supabase.from("user_rss_feedback").upsert(
        {
          user_id: userId,
          rss_url: rssUrl,
          source_name: src.source_name || "",
          feedback: "rejected",
          reason: reason || "User rejected recommendation",
        },
        { onConflict: "user_id,rss_url" }
      );
    } catch {
      // optional table
    }
    await updateInterestWeightsForSource(userId, src.topics || [], -3);
  }
}

export async function mergeCategories({ userId, sourceCategoryIds, targetCategoryName }) {
  if (!userId || !Array.isArray(sourceCategoryIds) || sourceCategoryIds.length < 2) return;
  const cleanTarget = String(targetCategoryName || "Merged Category").trim() || "Merged Category";

  const { data: existingTarget } = await supabase
    .from("categories")
    .select("id")
    .eq("owner_id", userId)
    .eq("visibility", "private")
    .ilike("name", cleanTarget)
    .maybeSingle();

  let targetId = existingTarget?.id || null;
  if (!targetId) {
    const { data: created, error: createErr } = await supabase
      .from("categories")
      .insert({
        owner_id: userId,
        name: cleanTarget,
        description: `Merged category created by Elinity AI`,
        visibility: "private",
      })
      .select("id")
      .single();
    if (createErr) throw createErr;
    targetId = created.id;
  }

  const { data: links } = await supabase
    .from("category_sources")
    .select("category_id, rss_id")
    .in("category_id", sourceCategoryIds);

  const uniqueRssIds = [...new Set((links || []).map((l) => l.rss_id).filter(Boolean))];
  for (const rssId of uniqueRssIds) {
    const { data: exists } = await supabase
      .from("category_sources")
      .select("rss_id")
      .eq("category_id", targetId)
      .eq("rss_id", rssId)
      .maybeSingle();
    if (!exists) {
      await supabase.from("category_sources").insert({ category_id: targetId, rss_id: rssId });
    }
    const { data: uExists } = await supabase
      .from("user_category_sources")
      .select("rss_id")
      .eq("user_id", userId)
      .eq("category_id", targetId)
      .eq("rss_id", rssId)
      .maybeSingle();
    if (!uExists) {
      await supabase
        .from("user_category_sources")
        .insert({ user_id: userId, category_id: targetId, rss_id: rssId });
    }
    await supabase.from("rss").update({ category: cleanTarget, category_id: targetId }).eq("id", rssId);
  }

  for (const srcId of sourceCategoryIds) {
    if (srcId === targetId) continue;
    await supabase.from("user_category_sources").delete().eq("user_id", userId).eq("category_id", srcId);
    await supabase.from("category_sources").delete().eq("category_id", srcId);
    await supabase.from("categories").delete().eq("id", srcId).eq("owner_id", userId);
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("elinity:rss-updated", { detail: { merged: cleanTarget } }));
  }
}

export async function splitCategory({ userId, sourceCategoryId, assignments }) {
  if (!userId || !sourceCategoryId || !Array.isArray(assignments) || assignments.length === 0) return;
  const targetIdsByName = new Map();

  for (const item of assignments) {
    const name = String(item.targetCategoryName || "").trim();
    if (!name || !item.rssId) continue;
    let targetId = targetIdsByName.get(name.toLowerCase());
    if (!targetId) {
      const { data: existing } = await supabase
        .from("categories")
        .select("id")
        .eq("owner_id", userId)
        .eq("visibility", "private")
        .ilike("name", name)
        .maybeSingle();
      if (existing?.id) {
        targetId = existing.id;
      } else {
        const { data: created, error: cErr } = await supabase
          .from("categories")
          .insert({
            owner_id: userId,
            name,
            description: `Split category created by Elinity AI`,
            visibility: "private",
          })
          .select("id")
          .single();
        if (cErr) throw cErr;
        targetId = created.id;
      }
      targetIdsByName.set(name.toLowerCase(), targetId);
    }

    const { data: exists } = await supabase
      .from("category_sources")
      .select("rss_id")
      .eq("category_id", targetId)
      .eq("rss_id", item.rssId)
      .maybeSingle();
    if (!exists) {
      await supabase.from("category_sources").insert({ category_id: targetId, rss_id: item.rssId });
    }
    const { data: uExists } = await supabase
      .from("user_category_sources")
      .select("rss_id")
      .eq("user_id", userId)
      .eq("category_id", targetId)
      .eq("rss_id", item.rssId)
      .maybeSingle();
    if (!uExists) {
      await supabase
        .from("user_category_sources")
        .insert({ user_id: userId, category_id: targetId, rss_id: item.rssId });
    }
    await supabase.from("rss").update({ category: name, category_id: targetId }).eq("id", item.rssId);
  }

  // Clean up source category if all feeds were moved into new target categories
  if (![...targetIdsByName.values()].includes(sourceCategoryId)) {
    await supabase.from("user_category_sources").delete().eq("user_id", userId).eq("category_id", sourceCategoryId);
    await supabase.from("category_sources").delete().eq("category_id", sourceCategoryId);
    await supabase.from("categories").delete().eq("id", sourceCategoryId).eq("owner_id", userId);
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("elinity:rss-updated", { detail: { split: true } }));
  }
}

export async function deduplicateCategories({ userId }) {
  if (!userId) return;
  const { data: cats } = await supabase
    .from("categories")
    .select("id, name, created_at")
    .eq("owner_id", userId)
    .eq("visibility", "private")
    .order("created_at", { ascending: true });

  const norm = (s) => String(s || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const byNorm = new Map();
  for (const c of cats || []) {
    const key = norm(c.name);
    if (!key) continue;
    const list = byNorm.get(key) || [];
    list.push(c);
    byNorm.set(key, list);
  }

  for (const group of byNorm.values()) {
    if (group.length > 1) {
      await mergeCategories({
        userId,
        sourceCategoryIds: group.map((g) => g.id),
        targetCategoryName: group[0].name,
      });
    }
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("elinity:rss-updated", { detail: { deduplicated: true } }));
  }
}

export async function askElinityChatbot({ messages, userId = null, rssSession = null }) {
  let clientContext = {};
  if (userId) {
    try {
      const prof = await loadUserInterestProfile(userId);
      const pos = prof ? getTopUserInterests(prof, 10) : [];
      const [srcRes, catRes] = await Promise.allSettled([
        supabase.from("user_sources").select("rss(rss_url)").eq("user_id", userId),
        supabase
          .from("categories")
          .select("id, name")
          .eq("owner_id", userId)
          .eq("visibility", "private"),
      ]);
      const rawCats = catRes.status === "fulfilled" ? catRes.value?.data || [] : [];
      let privateCategories = rawCats.map((c) => ({ id: c.id, name: c.name, feeds: [] }));
      if (rawCats.length > 0) {
        const { data: catLinks } = await supabase
          .from("category_sources")
          .select("category_id, rss(id, name, rss_url)")
          .in(
            "category_id",
            rawCats.map((c) => c.id)
          );
        const byCat = new Map();
        for (const l of catLinks || []) {
          if (!l?.rss) continue;
          const arr = byCat.get(l.category_id) || [];
          arr.push(l.rss);
          byCat.set(l.category_id, arr);
        }
        privateCategories = rawCats.map((c) => ({
          id: c.id,
          name: c.name,
          feeds: byCat.get(c.id) || [],
        }));
      }
      clientContext = {
        userInterests: pos,
        subscribedUrls:
          srcRes.status === "fulfilled"
            ? (srcRes.value?.data || []).map((r) => r?.rss?.rss_url).filter(Boolean)
            : [],
        existingCategories: rawCats.map((c) => c.name).filter(Boolean),
        privateCategories,
      };
    } catch {
      // non-fatal
    }
  }

  const uiContext =
    typeof window !== "undefined"
      ? {
          path: `${window.location.pathname}${window.location.search}`,
          visibleControls: collectVisibleUiControls(),
        }
      : {};

  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, userId, rssSession, clientContext, uiContext }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Chat request failed (${res.status})`);
  }

  // Execute natural-language approvals/rejections returned by the orchestrator
  if (Array.isArray(data.clientActions)) {
    for (const act of data.clientActions) {
      if (act?.type === "approve_rss_sources") {
        await approveRssSources({
          userId,
          categoryName: act.categoryName,
          sources: act.sources,
        });
      } else if (act?.type === "reject_rss_sources") {
        await rejectRssSources({
          userId,
          sources: act.sources,
          reason: act.reason,
        });
      } else if (act?.type === "merge_categories") {
        await mergeCategories({
          userId,
          sourceCategoryIds: act.sourceCategoryIds,
          targetCategoryName: act.targetCategoryName,
        });
      } else if (act?.type === "split_category") {
        await splitCategory({
          userId,
          sourceCategoryId: act.sourceCategoryId,
          assignments: act.assignments,
        });
      } else if (act?.type === "deduplicate_categories") {
        await deduplicateCategories({ userId });
      }
    }
  }

  return data;
}
