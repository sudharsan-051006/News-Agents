import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ExternalLink,
  Globe,
  Maximize2,
  MessageSquare,
  Minimize2,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { askElinityChatbot } from "../services/chatService";
import "./NewsChatbot.css";

const createWelcomeMessage = () => [
  {
    role: "assistant",
    content:
      "Ask me anything about Elinity, our articles, trending stories, or live web news.",
    sources: [],
  },
];

const getChatStorageKey = (userId) => `elinity_chat_${userId || "guest"}`;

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
  const [open, setOpen] = useState(false);
  const [includeWebSearch, setIncludeWebSearch] = useState(true);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState(() => loadUserChat(userId));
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

  // Isolate chat history strictly per user (switch/reset when userId changes)
  useEffect(() => {
    setMessages(loadUserChat(userId));
    setInput("");
    setLoading(false);
  }, [userId]);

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
    setInput("");
    setLoading(true);

    try {
      const apiMessages = nextMessages
        .filter((m) => m.role === "user" || m.role === "assistant")
        .slice(-8)
        .map(({ role, content }) => ({ role, content }));

      const data = await askElinityChatbot({
        messages: apiMessages,
        includeWebSearch,
        pageContext,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply,
          sources: Array.isArray(data.sources) ? data.sources : [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err?.message || "Could not reach Elinity AI right now.",
          sources: [],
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
        <span className="elinity-chat-dot" />
        <MessageSquare size={16} />
        <span>Ask Elinity AI</span>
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
            className={`elinity-web-toggle${includeWebSearch ? " active" : ""}`}
            onClick={() => setIncludeWebSearch((v) => !v)}
            title="Toggle live DuckDuckGo web search"
          >
            <Globe size={12} />
            <span>{includeWebSearch ? "Web On" : "Articles Only"}</span>
          </button>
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
              try {
                localStorage.removeItem(getChatStorageKey(userId));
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
            <div>{msg.content}</div>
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
            {["Summarize today's top news", "What is trending right now?", "Any breaking tech updates?"].map((prompt) => (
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
            Thinking...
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
