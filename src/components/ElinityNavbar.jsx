import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BookOpen,
  Bookmark,
  ChevronDown,
  FileText,
  FolderCog,
  Globe2,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Network,
  Newspaper,
  Plus,
  Radio,
  Sparkles,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import { clearResume } from "../utils/resumeState";

export const AUTH_NAV_ITEMS = [
  { key: "feed", label: "Dashboard", icon: LayoutDashboard },
  { key: "broadcast", label: "Broadcast", icon: Radio, isLive: true },
  { key: "articles", label: "Articles", icon: FileText },
  { key: "public", label: "Public", icon: Globe2 },
  { key: "manage", label: "Manage", icon: FolderCog },
];

export const GUEST_NAV_ITEMS = [
  { key: "articles", label: "Articles", icon: FileText },
];

export function ElinityNavbar({
  userId = null,
  userEmail = "",
  activeKey = null,
  onSelectView = null,
  savedCount = 0,
  onOpenAddMedia = null,
  onOpenChangePassword = null,
  onLogout = null,
  children = null,
}) {
  const navigate = useNavigate();
  const accountRef = useRef(null);
  const [accountOpen, setAccountOpen] = useState(false);

  const navItems = userId ? AUTH_NAV_ITEMS : GUEST_NAV_ITEMS;
  const displayName =
    userEmail === "Reader"
      ? "Your account"
      : userEmail?.split("@")[0] || "Your account";
  const initial = (userEmail?.[0] || "R").toUpperCase();

  useEffect(() => {
    const onDocClick = (e) => {
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleSelect = (key) => {
    setAccountOpen(false);
    if (onSelectView) {
      onSelectView(key);
    } else {
      navigate(`/dashboard?view=${key}`);
    }
  };

  const handleDefaultLogout = async () => {
    if (onLogout) {
      await onLogout();
      return;
    }
    await supabase.auth.signOut();
    clearResume();
    window.location.assign("/");
  };

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <button
          type="button"
          className="nav-brand"
          onClick={() => handleSelect(userId ? "feed" : "articles")}
          aria-label="Elinity home"
        >
          <span className="brand-name">
            <span className="special-e" aria-label="E">
              <span></span>
              <span></span>
              <span></span>
            </span>
            linity
          </span>
        </button>

        <nav className="nav-links" aria-label="Main navigation">
          {navItems.map(({ key, label, icon: Icon, isLive }) => (
            <button
              key={key}
              type="button"
              className={`nav-link${activeKey === key ? " active" : ""}`}
              aria-current={activeKey === key ? "page" : undefined}
              onClick={() => handleSelect(key)}
            >
              <Icon size={16} strokeWidth={1.8} />
              <span>{label}</span>
              {isLive && <span className="nav-live-dot" />}
            </button>
          ))}
        </nav>

        <div className="nav-spacer" />

        {userId ? (
          <>
            {onOpenAddMedia && (
              <button
                type="button"
                className="nav-add-button"
                onClick={onOpenAddMedia}
              >
                <Plus size={15} /> <span>Add source</span>
              </button>
            )}
            <button
              type="button"
              className={`nav-icon-button${activeKey === "saved" ? " active" : ""}`}
              onClick={() => handleSelect("saved")}
              aria-label={`Saved newsletters (${savedCount})`}
              title="Saved Newsletters"
            >
              <Bookmark size={18} />
              {savedCount > 0 && <span className="nav-badge">{savedCount}</span>}
            </button>
            <div className="account-menu" ref={accountRef}>
              <button
                type="button"
                className="account-trigger"
                onClick={() => setAccountOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                aria-label="Account menu"
              >
                <span className="avatar" aria-hidden="true">
                  {initial}
                </span>
                <ChevronDown size={14} className={accountOpen ? "flip" : ""} />
              </button>
              {accountOpen && (
                <div className="account-popover" role="menu">
                  <div className="account-head">
                    <span className="avatar" aria-hidden="true">
                      {initial}
                    </span>
                    <div>
                      <strong>{displayName}</strong>
                      <span>
                        {userEmail && userEmail !== "Reader"
                          ? userEmail
                          : "Personal news feed"}
                      </span>
                    </div>
                  </div>
                  <div className="account-divider" />
                  {onOpenAddMedia && (
                    <button
                      type="button"
                      role="menuitem"
                      className="account-item account-item-mobile"
                      onClick={() => {
                        setAccountOpen(false);
                        onOpenAddMedia();
                      }}
                    >
                      <Newspaper size={16} /> Add RSS Source
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    className="account-item"
                    onClick={() => handleSelect("journals")}
                  >
                    <BookOpen size={16} /> Journals
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="account-item"
                    onClick={() => handleSelect("saved")}
                  >
                    <Bookmark size={16} /> Saved Newsletters
                    {savedCount ? ` (${savedCount})` : ""}
                  </button>
                  <Link
                    to="/interests"
                    className="account-item"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                  >
                    <Network size={16} /> Your Interests &amp; History
                  </Link>
                  <Link
                    to="/newspaper"
                    className="account-item"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                  >
                    <Newspaper size={16} /> Daily 3-Page Newspaper
                  </Link>
                  <Link
                    to="/how-trending-works"
                    className="account-item"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                  >
                    <Sparkles size={16} /> How Trending Works
                  </Link>
                  {onOpenChangePassword && (
                    <button
                      type="button"
                      role="menuitem"
                      className="account-item"
                      onClick={() => {
                        setAccountOpen(false);
                        onOpenChangePassword();
                      }}
                    >
                      <LockKeyhole size={16} /> Change Password
                    </button>
                  )}
                  <div className="account-divider" />
                  <button
                    type="button"
                    role="menuitem"
                    className="account-item danger"
                    onClick={handleDefaultLogout}
                  >
                    <LogOut size={16} /> Log out
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <Link to="/login" className="nav-signin-button">
            <span>Sign in</span>
          </Link>
        )}
      </div>
      {children}
    </header>
  );
}

export function ElinityBottomDock({
  userId = null,
  activeKey = null,
  onSelectView = null,
}) {
  const navigate = useNavigate();
  const navItems = userId ? AUTH_NAV_ITEMS : GUEST_NAV_ITEMS;

  const handleSelect = (key) => {
    if (onSelectView) {
      onSelectView(key);
    } else {
      navigate(`/dashboard?view=${key}`);
    }
  };

  return (
    <nav className="bottom-dock" aria-label="Quick navigation">
      {navItems.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          type="button"
          className={`dock-item${activeKey === key ? " active" : ""}`}
          onClick={() => handleSelect(key)}
        >
          <Icon size={20} strokeWidth={1.8} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
