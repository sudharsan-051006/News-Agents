import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Globe, MessageSquare, Send, Sparkles, Trash2, X } from "lucide-react";
import { askElinityChatbot } from "../services/chatService";
import "./NewsChatbot.css";

const STARTER_PROMPTS = [
  "Summarize today's top news",
  "What is trending right now?",
  "Any breaking geopolitics or tech updates?",
];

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

export default function NewsChatbot({ userId = null, pageContext = null }) {
  const [open, setOpen] = useState(false);
  const [includeWebSearch, setIncludeWebSearch] = useState(true);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState(() => loadUserChat(userId));

  const scrollRef = useRef(null);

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
        userId,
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

  return (
    <section className="elinity-chat-panel" aria-label="Elinity AI Chatbot">
      <div className="elinity-chat-header">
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

        {messages.length === 1 && (
          <div className="elinity-chat-starters">
            {STARTER_PROMPTS.map((prompt) => (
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
