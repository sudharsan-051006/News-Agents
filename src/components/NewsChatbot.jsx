import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import {
  Check,
  ExternalLink,
  Maximize2,
  Bot,
  Minimize2,
  Rss,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  askElinityChatbot,
  approveRssSources,
  rejectRssSources,
  loadChatHistoryFromNeon,
  saveChatMessageToNeon,
  clearChatHistoryInNeon,
} from "../services/chatService";
import "./NewsChatbot.css";

const createWelcomeMessage = () => [
  {
    role: "assistant",
    content:
      "Hi! I'm Elinity AI. Ask me anything about the Elinity website, or tell me what kind of news you want (e.g. 'Are there any news channels that cover viruses?') and I'll discover & verify RSS sources for you.",
    sources: [],
    recommendations: [],
  },
];

const getChatStorageKey = (userId) => `elinity_chat_${userId || "guest"}`;
const getRssSessionKey = (userId) => `elinity_rss_session_${userId || "guest"}`;

const loadUserChat = (userId) => {
  try {
    const raw = localStorage.getItem(getChatStorageKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage parse errors
  }
  return createWelcomeMessage();
};

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

export default function NewsChatbot({ userId = null, pageContext = null }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState(() => loadUserChat(userId));
  const [rssSession, setRssSession] = useState(() => {
    try {
      const raw = localStorage.getItem(getRssSessionKey(userId));
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [cardStatus, setCardStatus] = useState({});
  const [expanded, setExpanded] = useState(false);
  const [hasCustomHeight, setHasCustomHeight] = useState(
    () => Boolean(localStorage.getItem("elinity_chat_height"))
  );
  const [panelHeight, setPanelHeight] = useState(() => {
    const saved = parseInt(localStorage.getItem("elinity_chat_height") || "500", 10);
    return Number.isFinite(saved) ? clamp(saved, 300, 720) : 500;
  });
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const scrollRef = useRef(null);
  const panelRef = useRef(null);
  const dragStateRef = useRef(null);
  const resizeStateRef = useRef(null);

  // Isolate chat history strictly per user & sync with Neon DB
  useEffect(() => {
    let cancelled = false;
    setMessages(loadUserChat(userId));
    try {
      const raw = localStorage.getItem(getRssSessionKey(userId));
      setRssSession(raw ? JSON.parse(raw) : null);
    } catch {
      setRssSession(null);
    }
    setInput("");
    setLoading(false);

    if (userId) {
      loadChatHistoryFromNeon(userId).then((neonMsgs) => {
        if (!cancelled && Array.isArray(neonMsgs) && neonMsgs.length > 0) {
          setMessages(neonMsgs);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    try {
      localStorage.setItem(getRssSessionKey(userId), JSON.stringify(rssSession));
    } catch {
      // ignore
    }
  }, [rssSession, userId]);

  useEffect(() => {
    try {
      localStorage.setItem(getChatStorageKey(userId), JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore storage quota errors
    }
  }, [messages, userId]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  // Keep panel inside viewport on window resize
  useEffect(() => {
    const onResize = () => {
      const maxH = Math.max(320, window.innerHeight - 96);
      setPanelHeight((h) => clamp(h, 300, maxH));
      setOffset((prev) => {
        const panelW = panelRef.current?.offsetWidth || 400;
        const panelH = panelRef.current?.offsetHeight || 520;
        const minX = -(window.innerWidth - panelW - 24);
        const minY = -(window.innerHeight - panelH - 88);
        return {
          x: clamp(prev.x, Math.min(0, minX), 12),
          y: clamp(prev.y, Math.min(0, minY), 12),
        };
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Global pointer move/up handlers for dragging and resizing
  useEffect(() => {
    const onPointerMove = (e) => {
      if (dragStateRef.current) {
        const { startX, startY, origX, origY } = dragStateRef.current;
        const panelW = panelRef.current?.offsetWidth || 400;
        const panelH = panelRef.current?.offsetHeight || 520;
        const minX = -(window.innerWidth - panelW - 20);
        const minY = -(window.innerHeight - panelH - 86);
        setOffset({
          x: clamp(origX + (e.clientX - startX), Math.min(0, minX), 12),
          y: clamp(origY + (e.clientY - startY), Math.min(0, minY), 12),
        });
      } else if (resizeStateRef.current) {
        const { startY, origH } = resizeStateRef.current;
        const maxH = Math.max(340, window.innerHeight - 96);
        const nextH = clamp(origH + (startY - e.clientY), 300, maxH);
        setPanelHeight(nextH);
        setHasCustomHeight(true);
        setExpanded(false);
      }
    };

    const onPointerUp = () => {
      if (resizeStateRef.current) {
        try {
          localStorage.setItem("elinity_chat_height", String(panelHeight));
        } catch {
          // ignore
        }
      }
      dragStateRef.current = null;
      resizeStateRef.current = null;
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [panelHeight]);

  const startDrag = (e) => {
    if (e.target instanceof Element && e.target.closest("button, a, input")) return;
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const startResize = (e) => {
    e.stopPropagation();
    const currentH = panelRef.current?.offsetHeight || panelHeight;
    resizeStateRef.current = {
      startY: e.clientY,
      origH: currentH,
    };
  };

  const sendPrompt = async (text) => {
    const trimmed = String(text || "").trim();
    if (!trimmed || loading) return;

    const nextMessages = [...messages, { role: "user", content: trimmed }];
    setMessages(nextMessages);
    if (userId) saveChatMessageToNeon(userId, { role: "user", content: trimmed });
    setInput("");
    setLoading(true);

    try {
      const apiMessages = nextMessages
        .filter(
          (m) =>
            (m.role === "user" || m.role === "assistant") &&
            !m.isError &&
            !/aborted due to timeout|could not reach elinity ai/i.test(m.content || "")
        )
        .slice(-8)
        .map(({ role, content }) => ({ role, content }));

      const data = await askElinityChatbot({
        messages: apiMessages,
        userId,
        rssSession,
      });

      if (data.rssSession !== undefined) {
        setRssSession(data.rssSession);
      }

      const assistantMsg = {
        role: "assistant",
        content: data.reply,
        sources: Array.isArray(data.sources) ? data.sources : [],
        recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
        proposedCategory: data.proposedCategory || "",
        agentSteps: Array.isArray(data.agentSteps) ? data.agentSteps : [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
      if (userId) saveChatMessageToNeon(userId, assistantMsg);

      // Execute UI navigation / DOM button click / logout actions requested by the user
      if (Array.isArray(data.clientActions)) {
        for (const act of data.clientActions) {
          if (act?.type === "logout") {
            await supabase.auth.signOut();
            window.location.assign("/");
            return;
          } else if (act?.type === "navigate" && act.to) {
            navigate(act.to);
          } else if (act?.type === "click_element" && act.label) {
            const targetLow = String(act.label).trim().toLowerCase();
            if (/\b(log\s*in|sign\s*in|sign\s*up|password)\b/i.test(targetLow)) continue;
            const els = Array.from(
              document.querySelectorAll("button, a, [role='button'], [role='menuitem']")
            ).filter((el) => !el.closest(".elinity-chat-panel") && !el.closest(".elinity-chat-launcher"));
            const getTxt = (el) =>
              (el.innerText || el.getAttribute("aria-label") || el.getAttribute("title") || "")
                .replace(/\s+/g, " ")
                .trim()
                .toLowerCase();
            const match =
              els.find((el) => getTxt(el) === targetLow) ||
              els.find((el) => getTxt(el).includes(targetLow) || (getTxt(el) && targetLow.includes(getTxt(el))));
            if (match) {
              match.scrollIntoView({ behavior: "smooth", block: "center" });
              match.click();
            }
          } else if (act?.type === "chat_ui") {
            if (act.action === "clear") {
              setMessages(createWelcomeMessage());
              setRssSession(null);
              if (userId) clearChatHistoryInNeon(userId);
              localStorage.removeItem(getChatStorageKey(userId));
              localStorage.removeItem(getRssSessionKey(userId));
            } else if (act.action === "expand") {
              setExpanded(true);
            } else if (act.action === "close") {
              setOpen(false);
            }
          }
        }
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err?.message || "Could not reach Elinity AI right now.",
          sources: [],
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        className="elinity-chat-launcher"
        onClick={() => setOpen(true)}
        aria-label="Open Elinity AI Chatbot"
      >
        {/* <span className="elinity-chat-dot" /> */}
        <Bot size={16} />
        <span></span>
      </button>
    );
  }

  const isMobileViewport =
    typeof window !== "undefined" && window.innerWidth <= 768;
  const computedHeight = expanded
    ? "calc(100dvh - 104px)"
    : isMobileViewport && !hasCustomHeight
    ? "min(420px, 58dvh)"
    : `${clamp(
        panelHeight,
        300,
        typeof window !== "undefined" ? Math.max(300, window.innerHeight - 100) : 640
      )}px`;

  return (
    <section
      ref={panelRef}
      className={`elinity-chat-panel${expanded ? " expanded" : ""}`}
      aria-label="Elinity AI Chatbot"
      style={{
        height: computedHeight,
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
    >
      {/* Top Drag-to-Resize Handle */}
      <div
        className="elinity-chat-resize-top"
        onPointerDown={startResize}
        title="Drag up or down to adjust height"
        aria-label="Resize chatbot height"
      >
        <span className="elinity-chat-resize-bar" />
      </div>

      {/* Movable Header */}
      <div
        className="elinity-chat-header"
        onPointerDown={startDrag}
        title="Drag to move"
      >
        <div className="elinity-chat-title">
          <Sparkles size={15} color="#e11d2e" />
          <span>Elinity AI</span>
        </div>
        <div className="elinity-chat-controls">
          <button
            type="button"
            className="elinity-chat-icon-btn"
            onClick={() => {
              setExpanded((prev) => !prev);
              setOffset({ x: 0, y: 0 });
            }}
            title={expanded ? "Restore height" : "Expand height"}
            aria-label={expanded ? "Restore height" : "Expand height"}
          >
            {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
          <button
            type="button"
            className="elinity-chat-icon-btn"
            onClick={() => {
              const fresh = createWelcomeMessage();
              setMessages(fresh);
              setRssSession(null);
              setCardStatus({});
              if (userId) clearChatHistoryInNeon(userId);
              try {
                localStorage.removeItem(getChatStorageKey(userId));
                localStorage.removeItem(getRssSessionKey(userId));
              } catch {
                // ignore
              }
            }}
            title="Clear chat"
            aria-label="Clear chat"
          >
            <Trash2 size={14} />
          </button>
          <button
            type="button"
            className="elinity-chat-icon-btn"
            onClick={() => setOpen(false)}
            title="Close"
            aria-label="Close chatbot"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="elinity-chat-messages" ref={scrollRef}>
        {messages.map((msg, idx) => (
          <div key={idx} className={`elinity-msg ${msg.role}`}>
            {Array.isArray(msg.agentSteps) && msg.agentSteps.length > 0 && (
              <div className="elinity-agent-trace">
                <Sparkles size={11} />
                <span>{msg.agentSteps.join(" • ")}</span>
              </div>
            )}
            <div>{msg.content}</div>
            {Array.isArray(msg.recommendations) && msg.recommendations.length > 0 && (
              <div className="elinity-rss-cards">
                {msg.recommendations.map((rec, rIdx) => {
                  const key = `${idx}-${rec.rss_url}`;
                  const status = cardStatus[key];
                  return (
                    <div key={rec.rss_url} className="elinity-rss-card">
                      <div className="elinity-rss-card-top">
                        <strong>
                          {rIdx + 1}. {rec.source_name}
                        </strong>
                        <span className="elinity-rss-badge">
                          <Rss size={10} /> {rec.score}% match
                        </span>
                      </div>
                      <div className="elinity-rss-meta">
                        <a href={rec.website_url} target="_blank" rel="noopener noreferrer">
                          {rec.website_url}
                        </a>
                        {" • "}
                        {rec.verification_status}
                      </div>
                      <div className="elinity-rss-why">{rec.why_recommended}</div>
                      {Array.isArray(rec.recent_articles) && rec.recent_articles.length > 0 && (
                        <ul className="elinity-rss-samples">
                          {rec.recent_articles.slice(0, 2).map((a, aIdx) => (
                            <li key={aIdx}>{a.title}</li>
                          ))}
                        </ul>
                      )}
                      <div className="elinity-rss-actions">
                        <button
                          type="button"
                          className="elinity-rss-btn approve"
                          disabled={Boolean(status)}
                          onClick={async () => {
                            try {
                              setCardStatus((s) => ({ ...s, [key]: "saving" }));
                              await approveRssSources({
                                userId,
                                categoryName: msg.proposedCategory || "Custom News",
                                sources: [rec],
                              });
                              setCardStatus((s) => ({ ...s, [key]: "added" }));
                            } catch (e) {
                              setCardStatus((s) => ({ ...s, [key]: "" }));
                              setMessages((p) => [
                                ...p,
                                { role: "assistant", content: e?.message || "Could not add source.", isError: true },
                              ]);
                            }
                          }}
                        >
                          <Check size={11} />{" "}
                          {status === "added"
                            ? `Added to ${msg.proposedCategory || "Custom"}`
                            : status === "saving"
                            ? "Adding..."
                            : "Approve & Add"}
                        </button>
                        <button
                          type="button"
                          className="elinity-rss-btn reject"
                          disabled={Boolean(status)}
                          onClick={async () => {
                            setCardStatus((s) => ({ ...s, [key]: "rejected" }));
                            await rejectRssSources({ userId, sources: [rec] });
                          }}
                        >
                          {status === "rejected" ? "Rejected" : "Reject"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {Array.isArray(msg.sources) && msg.sources.length > 0 && (
              <div className="elinity-msg-sources">
                {msg.sources.slice(0, 5).map((src, sIdx) => {
                  const label = `[${sIdx + 1}] ${src.title}`;
                  if (src.url && src.url.startsWith("/article/")) {
                    return (
                      <Link key={sIdx} to={src.url} className="elinity-source-pill">
                        <span>{label}</span>
                      </Link>
                    );
                  }
                  if (src.url && src.url.startsWith("http")) {
                    return (
                      <a
                        key={sIdx}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="elinity-source-pill"
                      >
                        <span>{label}</span>
                        <ExternalLink size={10} />
                      </a>
                    );
                  }
                  return (
                    <span key={sIdx} className="elinity-source-pill">
                      {label}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        {messages.length <= 1 && (
          <div className="elinity-chat-starters">
            {[
              "Are there any news channels that cover viruses?",
              "Find sources that cover biological research",
              "How does trending work on Elinity?",
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="elinity-starter-chip"
                onClick={() => sendPrompt(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {loading && (
          <div className="elinity-msg assistant">
            Investigating &amp; thinking...
          </div>
        )}
      </div>

      <form
        className="elinity-chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
      >
        <input
          type="text"
          className="elinity-chat-input"
          placeholder="Ask about news, articles, or web..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
        />
        <button
          type="submit"
          className="elinity-chat-send"
          disabled={loading || !input.trim()}
          aria-label="Send message"
        >
          <Send size={15} />
        </button>
      </form>
    </section>
  );
}
