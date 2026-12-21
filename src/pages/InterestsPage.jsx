import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Clock,
  ExternalLink,
  History,
  Minus,
  Network,
  Plus,
  RotateCcw,
  ThumbsDown,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import {
  buildUnifiedUserVector,
  clearNotInterestedProfile,
  getNegativeProfile,
  loadUserInterestProfile,
  removeNotInterestedTag,
  removeUserInterestTag,
} from "../lib/interestRecommender";
import { ElinityNavbar, ElinityBottomDock } from "../components/ElinityNavbar";
import NewsChatbot from "../components/NewsChatbot";
import { formatSourceLabel } from "../utils/sourceLabel";
import "../styles/Dashboard.css";
import "../styles/DashboardNav.css";
import "../styles/InterestsPage.css";

const EVENT_LABELS = {
  read_5s: "Read",
  read_30s: "Deep Read",
  save: "Saved",
  like: "Liked",
  share: "Shared",
};

function formatEventTime(iso) {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startDate = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const diffDays = Math.round((startToday - startDate) / 86400000);
  const timeStr = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (diffDays === 0) return `Today, ${timeStr}`;
  if (diffDays === 1) return `Yesterday, ${timeStr}`;
  return `${dt.toLocaleDateString([], { month: "short", day: "numeric" })}, ${timeStr}`;
}

function buildEntityGraph({ centerLabel, categories, tags, eventsList, limit }) {
  const cx = 420;
  const cy = 240;
  const nodes = [
    {
      id: "user:you",
      label: centerLabel,
      type: "user",
      weight: 1,
      x: cx,
      y: cy,
      r: 26,
    },
  ];
  const edges = [];

  const catEntries = Object.entries(categories || {})
    .filter(([cat, w]) => cat && w > 0.02)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7);

  const entityEntries = Object.entries(tags || {})
    .filter(([tag, w]) => tag && tag.length >= 3 && w > 0.02)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);

  const entityCatCounts = new Map();
  const entitySeenCounts = new Map();
  const catSeenCounts = new Map();
  const coOccur = new Map();
  const entitySet = new Set(entityEntries.map(([t]) => t.toLowerCase()));

  for (const ev of eventsList || []) {
    const cat = String(ev.category || "general").trim().toLowerCase();
    catSeenCounts.set(cat, (catSeenCounts.get(cat) || 0) + 1);
    const rawTokens = Array.isArray(ev.topic_tokens)
      ? ev.topic_tokens
      : Array.isArray(ev.tags)
      ? ev.tags
      : [];
    const tokens = rawTokens
      .map((t) => String(t).toLowerCase())
      .filter((t) => entitySet.has(t));
    for (const t of new Set(tokens)) {
      entitySeenCounts.set(t, (entitySeenCounts.get(t) || 0) + 1);
      if (!entityCatCounts.has(t)) entityCatCounts.set(t, new Map());
      const m = entityCatCounts.get(t);
      m.set(cat, (m.get(cat) || 0) + 1);
    }
    for (let i = 0; i < tokens.length; i++) {
      for (let j = i + 1; j < tokens.length; j++) {
        const a = tokens[i];
        const b = tokens[j];
        if (a === b) continue;
        const pairKey = a < b ? `${a}|${b}` : `${b}|${a}`;
        coOccur.set(pairKey, (coOccur.get(pairKey) || 0) + 1);
      }
    }
  }

  const catMap = new Map();
  const catRadius = 108;
  catEntries.forEach(([cat, w], idx) => {
    const angle = (idx / Math.max(1, catEntries.length)) * Math.PI * 2 - Math.PI / 2;
    const id = `cat:${cat}`;
    nodes.push({
      id,
      label: cat.toUpperCase(),
      rawKey: cat,
      type: "category",
      weight: Number(w.toFixed(2)),
      seenCount: catSeenCounts.get(cat.toLowerCase()) || 0,
      x: cx + Math.cos(angle) * catRadius,
      y: cy + Math.sin(angle) * catRadius,
      r: Math.min(22, Math.max(14, 13 + w * 4)),
    });
    catMap.set(cat.toLowerCase(), id);
    edges.push({
      id: `e:user-${id}`,
      source: "user:you",
      target: id,
      weight: w,
      kind: "user-cat",
    });
  });

  const outerRadius = 195;
  const entityNodeIds = new Set();
  entityEntries.forEach(([tag, w], idx) => {
    const lower = tag.toLowerCase();
    const angle = (idx / Math.max(1, entityEntries.length)) * Math.PI * 2 - Math.PI / 2;
    const jitter = idx % 2 === 0 ? 0 : 18;
    const id = `ent:${lower}`;
    entityNodeIds.add(id);

    nodes.push({
      id,
      label: tag,
      rawKey: lower,
      type: "entity",
      weight: Number(w.toFixed(2)),
      seenCount: entitySeenCounts.get(lower) || 0,
      x: cx + Math.cos(angle) * (outerRadius + jitter),
      y: cy + Math.sin(angle) * (outerRadius - jitter * 0.4),
      r: Math.min(18, Math.max(10, 9 + w * 4)),
    });

    let targetCatId = null;
    const catCounts = entityCatCounts.get(lower);
    if (catCounts && catCounts.size > 0) {
      const bestCat = [...catCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];
      if (catMap.has(bestCat)) targetCatId = catMap.get(bestCat);
    }
    if (!targetCatId && catEntries.length > 0) {
      targetCatId = `cat:${catEntries[0][0]}`;
    }
    edges.push({
      id: `e:${targetCatId || "user:you"}-${id}`,
      source: targetCatId || "user:you",
      target: id,
      weight: w,
      kind: "cat-entity",
    });
  });

  const topCoEdges = [...coOccur.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18);
  for (const [pairKey, count] of topCoEdges) {
    const [a, b] = pairKey.split("|");
    const src = `ent:${a}`;
    const tgt = `ent:${b}`;
    if (entityNodeIds.has(src) && entityNodeIds.has(tgt)) {
      edges.push({
        id: `e:co-${pairKey}`,
        source: src,
        target: tgt,
        weight: count,
        kind: "entity-entity",
      });
    }
  }

  return { nodes, edges, entitySeenCounts, catSeenCounts };
}

export default function InterestsPage() {
  const [userId, setUserId] = useState(null);
  const [userEmail, setUserEmail] = useState("");
  const [profile, setProfile] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [entityLimit, setEntityLimit] = useState(18);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [eventFilter, setEventFilter] = useState("all");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const gestureRef = useRef({
    pinchDist: 0,
    pinchZoom: 1,
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const clampZoom = (z) => Math.min(3.2, Math.max(0.85, Number(z.toFixed(2))));

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      gestureRef.current.pinchDist = Math.hypot(dx, dy);
      gestureRef.current.pinchZoom = zoom;
      gestureRef.current.dragging = false;
    } else if (e.touches.length === 1) {
      gestureRef.current.dragging = true;
      gestureRef.current.startX = e.touches[0].clientX;
      gestureRef.current.startY = e.touches[0].clientY;
      gestureRef.current.origX = pan.x;
      gestureRef.current.origY = pan.y;
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 2 && gestureRef.current.pinchDist > 0) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const nextZoom = clampZoom(gestureRef.current.pinchZoom * (dist / gestureRef.current.pinchDist));
      setZoom(nextZoom);
    } else if (e.touches.length === 1 && gestureRef.current.dragging && zoom > 1) {
      const dx = e.touches[0].clientX - gestureRef.current.startX;
      const dy = e.touches[0].clientY - gestureRef.current.startY;
      setPan({ x: gestureRef.current.origX + dx, y: gestureRef.current.origY + dy });
    }
  };

  const handleTouchEnd = () => {
    gestureRef.current.pinchDist = 0;
    gestureRef.current.dragging = false;
  };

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
      setUserEmail(user.email || "");

      const [prof, evRes] = await Promise.all([
        loadUserInterestProfile(user.id),
        supabase
          .from("user_read_events")
          .select("id, article_link, article_title, category, source, topic_tokens, event_type, dwell_seconds, weight, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

      if (!mounted) return;
      setProfile(prof);
      setEvents(Array.isArray(evRes?.data) ? evRes.data : []);
      setLoading(false);
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const unified = useMemo(() => buildUnifiedUserVector(profile), [profile]);
  const negProfile = useMemo(() => getNegativeProfile(profile), [profile]);

  // Build positive graph & negative (Not Interested) graph
  const graph = useMemo(
    () =>
      buildEntityGraph({
        centerLabel: userEmail ? userEmail.split("@")[0] : "You",
        categories: unified?.categories,
        tags: unified?.tags,
        eventsList: events,
        limit: entityLimit,
      }),
    [unified, events, entityLimit, userEmail]
  );

  const negGraph = useMemo(
    () =>
      buildEntityGraph({
        centerLabel: "Not Interested",
        categories: negProfile.categories,
        tags: negProfile.tags,
        eventsList: negProfile.events,
        limit: entityLimit,
      }),
    [negProfile, entityLimit]
  );

  const negNodeById = useMemo(
    () => new Map(negGraph.nodes.map((n) => [n.id, n])),
    [negGraph.nodes]
  );

  const activeFocusId = hoveredNodeId || selectedNodeId;
  const nodeById = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes]);

  const connectedToFocus = useMemo(() => {
    if (!activeFocusId) return null;
    const set = new Set([activeFocusId]);
    for (const e of graph.edges) {
      if (e.source === activeFocusId) set.add(e.target);
      if (e.target === activeFocusId) set.add(e.source);
    }
    return set;
  }, [activeFocusId, graph.edges]);

  const selectedNode = selectedNodeId ? nodeById.get(selectedNodeId) : null;

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (eventFilter !== "all" && ev.event_type !== eventFilter) return false;
      if (!selectedNode || selectedNode.type === "user") return true;
      if (selectedNode.type === "category") {
        return String(ev.category || "").toLowerCase() === selectedNode.rawKey;
      }
      if (selectedNode.type === "entity") {
        const tokens = Array.isArray(ev.topic_tokens)
          ? ev.topic_tokens.map((t) => String(t).toLowerCase())
          : [];
        const title = String(ev.article_title || "").toLowerCase();
        return tokens.includes(selectedNode.rawKey) || title.includes(selectedNode.rawKey);
      }
      return true;
    });
  }, [events, eventFilter, selectedNode]);

  async function handleRemoveKeyword(tagToRemove) {
    if (!userId || !profile) return;
    const updated = await removeUserInterestTag(userId, profile, tagToRemove);
    setProfile(updated);
    if (selectedNodeId === `ent:${tagToRemove.toLowerCase()}`) {
      setSelectedNodeId(null);
    }
  }

  const topCategoriesCount = Object.keys(unified?.categories || {}).length;
  const totalEntitiesCount = Object.keys(unified?.tags || {}).length;
  const shortSessionCount = (profile?.short_term_events || []).length;

  return (
    <div className="news-dashboard interests-page">
      <ElinityNavbar userId={userId} userEmail={userEmail} />

      <div className="interests-container">
        <div className="interests-title-wrap">
          <h1>
            <Network size={18} color="#ef4444" /> Your Interests &amp; Reading Graph
          </h1>
          <p>Live entity-relationship map and reading history stored in your Elinity profile</p>
        </div>
        <div className="interests-stats-grid">
          <div className="interests-stat-card">
            <div className="interests-stat-label">Total Tracked Reads</div>
            <div className="interests-stat-value accent">{profile?.total_reads || events.length}</div>
          </div>
          <div className="interests-stat-card">
            <div className="interests-stat-label">Active Entities</div>
            <div className="interests-stat-value">{totalEntitiesCount}</div>
          </div>
          <div className="interests-stat-card">
            <div className="interests-stat-label">Categories Followed</div>
            <div className="interests-stat-value">{topCategoriesCount}</div>
          </div>
          <div className="interests-stat-card">
            <div className="interests-stat-label">Short-Term Session Reads</div>
            <div className="interests-stat-value">{shortSessionCount}</div>
          </div>
        </div>

        <div className="interests-main-grid">
          <section className="interests-panel">
            <div className="interests-panel-header">
              <h2>
                <Network size={16} color="#ef4444" /> Entities &amp; Edges Graph
              </h2>
              <div className="interests-pill-group">
                {[12, 18, 28, 36].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`interests-pill-btn${entityLimit === n ? " active" : ""}`}
                    onClick={() => setEntityLimit(n)}
                  >
                    Top {n}
                  </button>
                ))}
                {selectedNodeId && (
                  <button
                    type="button"
                    className="interests-pill-btn"
                    onClick={() => setSelectedNodeId(null)}
                  >
                    <RotateCcw size={12} /> Reset
                  </button>
                )}
              </div>
            </div>

            <div
              className="interests-graph-wrap"
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onWheel={(e) => {
                if (e.ctrlKey || e.metaKey) {
                  e.preventDefault();
                  setZoom((z) => clampZoom(z + (e.deltaY < 0 ? 0.2 : -0.2)));
                }
              }}
            >
              {loading ? (
                <div className="interests-empty">Building your interest graph...</div>
              ) : graph.nodes.length <= 1 ? (
                <div className="interests-empty">
                  No interest entities recorded yet. Read an article for 5+ seconds or save a story to grow your graph.
                </div>
              ) : (
                <>
                <div className="interests-zoom-controls" aria-label="Graph zoom controls">
                  <button
                    type="button"
                    className="interests-zoom-btn"
                    aria-label="Zoom out"
                    onClick={() => setZoom((z) => clampZoom(z - 0.35))}
                  >
                    <Minus size={14} />
                  </button>
                  <span className="interests-zoom-level">{Math.round(zoom * 100)}%</span>
                  <button
                    type="button"
                    className="interests-zoom-btn"
                    aria-label="Zoom in"
                    onClick={() => setZoom((z) => clampZoom(z + 0.35))}
                  >
                    <Plus size={14} />
                  </button>
                  {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
                    <button
                      type="button"
                      className="interests-zoom-btn"
                      aria-label="Reset zoom"
                      onClick={handleResetView}
                    >
                      <RotateCcw size={13} />
                    </button>
                  )}
                </div>
                <svg viewBox="0 0 840 480" className="interests-graph-svg" role="img" aria-label="User interest entity graph">
                  <g
                    transform={`translate(${420 + pan.x} ${240 + pan.y}) scale(${zoom}) translate(-420 -240)`}
                  >
                  {graph.edges.map((edge) => {
                    const src = nodeById.get(edge.source);
                    const tgt = nodeById.get(edge.target);
                    if (!src || !tgt) return null;
                    const isHighlighted =
                      !activeFocusId ||
                      edge.source === activeFocusId ||
                      edge.target === activeFocusId;
                    const strokeColor =
                      edge.kind === "user-cat"
                        ? "#ef4444"
                        : edge.kind === "entity-entity"
                        ? "#52525b"
                        : "#ffffff";
                    return (
                      <line
                        key={edge.id}
                        x1={src.x}
                        y1={src.y}
                        x2={tgt.x}
                        y2={tgt.y}
                        stroke={strokeColor}
                        strokeOpacity={isHighlighted ? (edge.kind === "entity-entity" ? 0.55 : 0.45) : 0.08}
                        strokeWidth={edge.kind === "user-cat" ? 2 : 1.2}
                        strokeDasharray={edge.kind === "entity-entity" ? "4 4" : undefined}
                      />
                    );
                  })}

                  {graph.nodes.map((node) => {
                    const dimmed = connectedToFocus && !connectedToFocus.has(node.id);
                    const isSelected = selectedNodeId === node.id;
                    const fill =
                      node.type === "user"
                        ? "#dc2626"
                        : node.type === "category"
                        ? "#18181b"
                        : "#09090b";
                    const stroke =
                      node.type === "user"
                        ? "#ffffff"
                        : node.type === "category"
                        ? "#ef4444"
                        : isSelected
                        ? "#ef4444"
                        : "#71717a";
                    return (
                      <g
                        key={node.id}
                        style={{ cursor: "pointer", opacity: dimmed ? 0.2 : 1, transition: "opacity 0.15s" }}
                        onMouseEnter={() => setHoveredNodeId(node.id)}
                        onMouseLeave={() => setHoveredNodeId(null)}
                        onClick={() =>
                          setSelectedNodeId((prev) => (prev === node.id ? null : node.id))
                        }
                      >
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={node.r}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isSelected || node.type === "user" ? 2.5 : 1.5}
                        />
                        <text
                          x={node.x}
                          y={node.y + node.r + 13}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize={node.type === "category" ? "11" : "10.5"}
                          fontWeight={node.type === "entity" ? "500" : "700"}
                        >
                          {node.label}
                        </text>
                      </g>
                    );
                  })}
                  </g>
                </svg>
                </>
              )}
            </div>

            <div className="interests-graph-legend">
              <div className="interests-legend-items">
                <span>
                  <i className="interests-legend-dot" style={{ background: "#dc2626" }} /> You
                </span>
                <span>
                  <i className="interests-legend-dot" style={{ background: "#18181b", border: "1.5px solid #ef4444" }} /> Categories
                </span>
                <span>
                  <i className="interests-legend-dot" style={{ background: "#09090b", border: "1.5px solid #71717a" }} /> Entities
                </span>
                <span>--- Co-occurring entities</span>
              </div>
              <span>Click any node to filter your reading history</span>
            </div>
          </section>

          <aside className="interests-panel">
            <div className="interests-panel-header">
              <h2>Node Inspector &amp; Keywords</h2>
              {selectedNode && (
                <button
                  type="button"
                  className="interests-pill-btn"
                  onClick={() => setSelectedNodeId(null)}
                >
                  <X size={12} /> Clear
                </button>
              )}
            </div>

            <div className="interests-inspector-body">
              {selectedNode ? (
                <>
                  <span className="interests-selected-badge">
                    {selectedNode.type} • Weight {selectedNode.weight}
                    {typeof selectedNode.seenCount === "number" ? ` • Seen ${selectedNode.seenCount}×` : ""}
                  </span>
                  <div>
                    <strong style={{ fontSize: 16 }}>{selectedNode.label}</strong>
                    <p style={{ margin: "4px 0 0", fontSize: 12, color: "#a1a1aa" }}>
                      Showing {filteredEvents.length} matching activity record(s) in your history.
                    </p>
                  </div>
                </>
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: "#a1a1aa" }}>
                  Select a category or entity node in the graph (or a keyword below) to inspect its edges and matching articles.
                </p>
              )}

              <div>
                <div className="interests-stat-label" style={{ marginBottom: 8 }}>
                  Learned Keywords ({Object.keys(unified?.tags || {}).length})
                </div>
                <div className="interests-chips-wrap">
                  {Object.entries(unified?.tags || {})
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, entityLimit)
                    .map(([tag]) => {
                      const nid = `ent:${tag.toLowerCase()}`;
                      const seen = graph.entitySeenCounts.get(tag.toLowerCase()) || 0;
                      return (
                        <span
                          key={tag}
                          className={`interests-chip${selectedNodeId === nid ? " active" : ""}`}
                          onClick={() => setSelectedNodeId((prev) => (prev === nid ? null : nid))}
                        >
                          <span>{tag}{seen > 0 ? ` (${seen})` : ""}</span>
                          <button
                            type="button"
                            className="interests-chip-del"
                            aria-label={`Remove ${tag}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveKeyword(tag);
                            }}
                          >
                            <Trash2 size={11} />
                          </button>
                        </span>
                      );
                    })}
                </div>
              </div>
            </div>
          </aside>
        </div>

        <section className="interests-panel">
          <div className="interests-panel-header">
            <h2>
              <ThumbsDown size={16} color="#ef4444" /> Not Interested / Disinterest Graph ({Object.keys(negProfile.tags || {}).length})
            </h2>
            {negGraph.nodes.length > 1 && (
              <button
                type="button"
                className="interests-pill-btn"
                onClick={async () => {
                  const updated = await clearNotInterestedProfile(userId, profile);
                  setProfile(updated);
                }}
              >
                <RotateCcw size={12} /> Clear Disinterests
              </button>
            )}
          </div>

          <div className="interests-main-grid" style={{ padding: 16 }}>
            <div className="interests-graph-wrap" style={{ borderRadius: 12, border: "1px solid #1f1f23" }}>
              {negGraph.nodes.length <= 1 ? (
                <div className="interests-empty">
                  No &ldquo;Not Interested&rdquo; topics yet. Click the thumbs-down button on any article in your Dashboard to down-rank similar topics.
                </div>
              ) : (
                <svg viewBox="0 0 840 480" className="interests-graph-svg" role="img" aria-label="Not interested disinterest entity graph">
                  {negGraph.edges.map((edge) => {
                    const src = negNodeById.get(edge.source);
                    const tgt = negNodeById.get(edge.target);
                    if (!src || !tgt) return null;
                    return (
                      <line
                        key={edge.id}
                        x1={src.x}
                        y1={src.y}
                        x2={tgt.x}
                        y2={tgt.y}
                        stroke={edge.kind === "user-cat" ? "#ef4444" : "#52525b"}
                        strokeOpacity={0.5}
                        strokeWidth={edge.kind === "user-cat" ? 2 : 1.2}
                        strokeDasharray={edge.kind === "entity-entity" ? "4 4" : undefined}
                      />
                    );
                  })}
                  {negGraph.nodes.map((node) => (
                    <g key={node.id}>
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={node.r}
                        fill={node.type === "user" ? "#dc2626" : "#09090b"}
                        stroke={node.type === "entity" ? "#ef4444" : "#ffffff"}
                        strokeWidth={1.8}
                      />
                      <text
                        x={node.x}
                        y={node.y + node.r + 13}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize={node.type === "category" ? "11" : "10.5"}
                        fontWeight={node.type === "entity" ? "500" : "700"}
                      >
                        {node.label}
                      </text>
                    </g>
                  ))}
                </svg>
              )}
            </div>

            <div className="interests-inspector-body" style={{ padding: "4px 6px" }}>
              <div className="interests-stat-label">
                Disinterested Keywords (weighted -5 vs +3 interest)
              </div>
              <p style={{ margin: 0, fontSize: 12, color: "#a1a1aa" }}>
                Articles matching these keywords receive a stronger negative penalty so pure disinterests are hidden, while mixed articles (with strong positive interests) still appear lower in your feed.
              </p>
              <div className="interests-chips-wrap">
                {Object.entries(negProfile.tags || {})
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, entityLimit)
                  .map(([tag]) => (
                    <span key={tag} className="interests-chip">
                      <span>{tag}</span>
                      <button
                        type="button"
                        className="interests-chip-del"
                        aria-label={`Remove ${tag} from disinterests`}
                        onClick={async () => {
                          const updated = await removeNotInterestedTag(userId, profile, tag);
                          setProfile(updated);
                        }}
                      >
                        <Trash2 size={11} />
                      </button>
                    </span>
                  ))}
              </div>
            </div>
          </div>
        </section>

        <section className="interests-panel">
          <div className="interests-panel-header">
            <h2>
              <History size={16} color="#ef4444" /> Reading &amp; Interaction History ({filteredEvents.length})
            </h2>
            <div className="interests-pill-group">
              {[
                { key: "all", label: "All" },
                { key: "read_5s", label: "Reads" },
                { key: "read_30s", label: "Deep Reads" },
                { key: "save", label: "Saved" },
                { key: "like", label: "Liked" },
                { key: "share", label: "Shared" },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`interests-pill-btn${eventFilter === f.key ? " active" : ""}`}
                  onClick={() => setEventFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="interests-empty">Loading history...</div>
          ) : filteredEvents.length === 0 ? (
            <div className="interests-empty">
              No reading events match this filter yet.
            </div>
          ) : (
            <div className="interests-history-list">
              {filteredEvents.map((ev) => (
                <div key={ev.id} className="interests-history-item">
                  <div>
                    {ev.article_link ? (
                      <a
                        href={ev.article_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="interests-history-title"
                      >
                        <span>{ev.article_title || "Untitled Article"}</span>
                        <ExternalLink size={13} />
                      </a>
                    ) : (
                      <div className="interests-history-title">
                        {ev.article_title || "Untitled Article"}
                      </div>
                    )}
                    <div className="interests-history-meta">
                      <span className="interests-event-tag red">
                        {EVENT_LABELS[ev.event_type] || ev.event_type}
                      </span>
                      {ev.category && <span className="interests-event-tag">{ev.category}</span>}
                      {ev.source && <span>{formatSourceLabel(ev.source)}</span>}
                      {ev.dwell_seconds ? (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <Clock size={12} /> {ev.dwell_seconds}s
                        </span>
                      ) : null}
                      <span>{formatEventTime(ev.created_at)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <ElinityBottomDock userId={userId} />
      <NewsChatbot userId={userId} />
    </div>
  );
}
