import React, { useState, useRef, useEffect } from "react";
import {
  Play,
  Radio,
  Flame,
  Sparkles,
  Clock,
  Layers,
  ExternalLink,
  Tv,
  FileText,
  ThumbsUp,
  ThumbsDown,
  Share2,
  Bookmark,
  Search,
  Bell,
  Sun,
  Moon,
  Zap,
  ChevronDown,
  Pencil,
  Home,
  Check,
  ArrowLeft,
} from "lucide-react";
import "./NewsBulletinPlayer.css";
import { BROADCAST_CDN_BASE, fetchBroadcastManifest } from "../lib/broadcastManifest";
import {
  getBroadcastInteractions,
  toggleBroadcastLike,
  postBroadcastComment,
  editBroadcastComment,
  recordBroadcastShare,
  recordBroadcastView,
  saveBroadcastToSupabase,
  removeBroadcastFromSupabase,
  getSavedBroadcasts,
} from "../services/broadcastInteractionService";
import { supabase } from "../supabaseClient";
import { readResume, writeResume, useResumeState, useResumeScroll } from "../utils/resumeState";

const CDN_BASE = BROADCAST_CDN_BASE;

const formatTime = (seconds) => {
  if (isNaN(seconds) || seconds == null) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
};

function VideoDurationBadge({ videoUrl, initialDuration }) {
  const [durationStr, setDurationStr] = useState(initialDuration || "");

  useEffect(() => {
    if (initialDuration && initialDuration !== "10:00") {
      setDurationStr(initialDuration);
      return;
    }
    if (!videoUrl) return;

    let isMounted = true;
    const probeVid = document.createElement("video");
    probeVid.preload = "metadata";
    probeVid.src = videoUrl;

    const handleLoadedMetadata = () => {
      if (isMounted && probeVid.duration && !isNaN(probeVid.duration) && isFinite(probeVid.duration)) {
        setDurationStr(formatTime(probeVid.duration));
      }
    };

    probeVid.addEventListener("loadedmetadata", handleLoadedMetadata);
    return () => {
      isMounted = false;
      probeVid.removeEventListener("loadedmetadata", handleLoadedMetadata);
      probeVid.src = "";
    };
  }, [videoUrl, initialDuration]);

  return <div className="yt-thumb-duration-pill">{durationStr || initialDuration || "05:00"}</div>;
}

const THUMB_BASE = `${CDN_BASE}/thumbnails`;
const THUMB_EXTENSIONS = ["jpg", "png", "jpeg", "webp"];

// "folder/My%20Video.mp4?t=1" -> "My Video"
const toBaseName = (value) => {
  if (!value) return "";
  let name = value.split("?")[0].split("/").pop();
  try {
    name = decodeURIComponent(name);
  } catch {
    // keep the raw name if it is not valid URL encoding
  }
  return name.replace(/\.(mp4|webm|mov|m4v|mkv)$/i, "");
};

const getThumbnailCandidates = (video) => {
  if (!video) return [];

  // Prefer Google Drive thumbnail directly when video is Drive-hosted
  if (video.thumbnailUrl && video.thumbnailUrl.includes("drive.google.com")) {
    return [video.thumbnailUrl];
  }

  // The real video file name comes first, the manifest id is the last guess
  const names = [video.videoUrl, video.filename, video.video_name, video.id]
    .map(toBaseName)
    .filter(Boolean);

  const urls = [...new Set(names)].flatMap((name) =>
    THUMB_EXTENSIONS.map((ext) => `${THUMB_BASE}/${encodeURIComponent(name)}.${ext}`)
  );

  if (video.thumbnailUrl) urls.push(video.thumbnailUrl);
  return urls;
};

// Returns the first thumbnail URL that actually loads, or null
function useThumbnail(video) {
  const key = getThumbnailCandidates(video).join("\n");
  const [result, setResult] = useState({ key: "", src: null });

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const urls = key.split("\n");

    const tryUrl = (i) => {
      if (cancelled) return;
      if (i >= urls.length) {
        console.warn("No thumbnail found. Tried:", urls);
        return;
      }
      const img = new Image();
      img.onload = () => !cancelled && setResult({ key, src: urls[i] });
      img.onerror = () => tryUrl(i + 1);
      img.src = urls[i];
    };

    tryUrl(0);
    return () => {
      cancelled = true;
    };
  }, [key]);

  // Never show the previous video's thumbnail while the new one is loading
  return result.key === key ? result.src : null;
}

function VideoThumbnail({ video, className, iconSize = 32 }) {
  const src = useThumbnail(video);

  if (!src) {
    return (
      <div className="yt-thumb-fallback-bg">
        <Tv size={iconSize} strokeWidth={1.5} color="rgba(255,255,255,0.3)" />
      </div>
    );
  }

  return <img src={src} alt={video.title} className={className} />;
}

export default function NewsBulletinPlayer({ initialVideoId = null }) {
  // ZERO HARDCODED VIDEOS: Dynamically discovered from Supabase Storage
  const [videos, setVideos] = useState([]);
  const [isLoadingVideos, setIsLoadingVideos] = useState(true);

  // View state: "home" shows available videos grid first, "watch" plays video as YouTube
  const [activeView, setActiveView] = useResumeState("player:view", "home");
  const [activeVideo, setActiveVideo] = useState(null);

  // Navigation & filters
  const [activeSidebarNav, setActiveSidebarNav] = useResumeState("player:nav", "all");
  const [activeFilterChip, setActiveFilterChip] = useResumeState("player:filter", "all");
  const [isSidebarOpen, setIsSidebarOpen] = useResumeState("player:sidebar", false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useResumeState("player:search", "");

  const handleSidebarItemClick = (navKey) => {
    setActiveSidebarNav(navKey);
    setActiveFilterChip(navKey);
    setActiveView("home");
    if (typeof window !== "undefined" && window.innerWidth <= 768) {
      setIsSidebarOpen(false);
    }
  };

  // Timeline chapters
  const [timeline, setTimeline] = useState([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);
  const [currentPlayTime, setCurrentPlayTime] = useState(0);
  const [activeChapterIndex, setActiveChapterIndex] = useState(null);

  // Authenticated user
  const [currentUser, setCurrentUser] = useState(null);

  // Likes, shares, views, and saved state
  const [likesCount, setLikesCount] = useState(0);
  const [sharesCount, setSharesCount] = useState(0);
  const [viewsCount, setViewsCount] = useState(0);
  const [hasLiked, setHasLiked] = useState(false);
  const [hasDisliked, setHasDisliked] = useState(false);
  const [savedBroadcasts, setSavedBroadcasts] = useState([]);
  const [toastMessage, setToastMessage] = useState("");
  const lastViewedVideoIdRef = useRef(null);

  // Comments & Comment Editing
  const [comments, setComments] = useState([]);
  const [newCommentText, setNewCommentText] = useResumeState("player:comment", "");
  const [isCommenting, setIsCommenting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState("");

  const activePoster = useThumbnail(activeVideo);

  const videoRef = useRef(null);
  const theaterStageRef = useRef(null);

  // Track auth state
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) setCurrentUser(data.user);
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setCurrentUser(session?.user || null);
    });
    return () => {
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  const currentUsername =
    currentUser?.user_metadata?.full_name ||
    currentUser?.user_metadata?.name ||
    currentUser?.email?.split("@")[0] ||
    "You";

  // Refresh saved broadcasts from Supabase table `saved_stories`
  const refreshSavedList = async () => {
    try {
      const list = await getSavedBroadcasts(currentUser);
      setSavedBroadcasts(list || []);
    } catch (e) {
      console.warn("Failed to load saved broadcasts:", e);
    }
  };

  useEffect(() => {
    refreshSavedList();
  }, [currentUser]);

  // Reopen the video from ?video= query param or last time, otherwise fall back to the first one
  const openLastVideo = (list) => {
    if (list.length === 0) return;
    const urlVideoParam =
      initialVideoId ||
      (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("video") : null);
    if (urlVideoParam) {
      const matched = list.find(
        (v) =>
          v.video_name === urlVideoParam ||
          v.filename === urlVideoParam ||
          v.driveFileId === urlVideoParam ||
          v.stem === urlVideoParam ||
          String(v.id) === String(urlVideoParam)
      );
      if (matched) {
        setActiveVideo(matched);
        setActiveView("watch");
        return;
      }
    }
    const savedId = readResume("player:video", null);
    const saved = list.find((v) => v.id === savedId);
    if (!saved) setActiveView("home");
    setActiveVideo(saved || list[0]);
  };

  useEffect(() => {
    if (activeVideo?.id) writeResume("player:video", activeVideo.id);
  }, [activeVideo?.id]);

  // Remember the scroll position of the video list and of each watch page
  useResumeScroll(
    activeView === "watch" ? `player:watch:${activeVideo?.id}` : "player:home",
    !isLoadingVideos && (activeView === "home" || Boolean(activeVideo))
  );

  // Playback position is stored per video and per published edition
  const playbackKey = activeVideo ? `time:${activeVideo.id}:${activeVideo.publishedAt || ""}` : "";

  // DYNAMICALLY FETCH ALL VIDEOS COMPLETELY FROM SUPABASE STORAGE
  useEffect(() => {
    let isMounted = true;
    setIsLoadingVideos(true);

    fetchBroadcastManifest()
      .then((loaded) => {
        if (isMounted) {
          setVideos(loaded);
          if (initialVideoId) {
            const match = loaded.find((v) => v.id === initialVideoId);
            if (match) {
              setActiveVideo(match);
              setActiveView("watch");
              return;
            }
          }
          openLastVideo(loaded);
        }
      })
      .catch((e) => console.error("Could not load Supabase storage video manifest:", e))
      .finally(() => {
        if (isMounted) setIsLoadingVideos(false);
      });

    return () => {
      isMounted = false;
    };
  }, [initialVideoId]);

  const currentVideoName = activeVideo
    ? activeVideo.video_name || activeVideo.filename || `${activeVideo.id}.mp4`
    : "";

  const isCurrentVideoSaved = activeVideo
    ? savedBroadcasts.some(
        (b) =>
          b.video_id === String(activeVideo.id) ||
          b.id === `broadcast_${activeVideo.id}` ||
          (currentVideoName && b.video_name === currentVideoName)
      )
    : false;

  // Load interactions for active video
  useEffect(() => {
    if (!activeVideo) return;
    let isMounted = true;

    getBroadcastInteractions(activeVideo.id, currentVideoName, currentUser)
      .then((data) => {
        if (isMounted && data) {
          setLikesCount(data.likes_count ?? 0);
          setSharesCount(data.shares_count ?? 0);
          setViewsCount(data.views_count ?? 0);
          setHasLiked(Boolean(data.has_liked));
          setHasDisliked(Boolean(data.has_disliked));
          setComments(Array.isArray(data.comments) ? data.comments : []);
        }
      })
      .catch(() => {
        if (isMounted) {
          setLikesCount(0);
          setSharesCount(0);
          setViewsCount(0);
          setHasLiked(false);
          setHasDisliked(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [activeVideo?.id, currentVideoName, currentUser]);

  // Record a view once per user/video
  useEffect(() => {
    if (activeView !== "watch" || !activeVideo?.id) return;
    const viewSessionKey = `${activeVideo.id}_${currentUser?.id || "guest"}`;
    if (lastViewedVideoIdRef.current === viewSessionKey) return;
    lastViewedVideoIdRef.current = viewSessionKey;

    recordBroadcastView(activeVideo.id, currentVideoName, currentUser).then((res) => {
      if (res && typeof res.views_count === "number") {
        setViewsCount(res.views_count);
      }
    });
  }, [activeView, activeVideo?.id, currentVideoName, currentUser]);

  // Load timeline chapters for active video
  useEffect(() => {
    if (!activeVideo) {
      setTimeline([]);
      return;
    }
    let isMounted = true;

    if (activeVideo.timelineUrl) {
      setLoadingTimeline(true);
      fetch(activeVideo.timelineUrl)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => {
          if (isMounted) {
            setTimeline(Array.isArray(data) ? data : []);
            setLoadingTimeline(false);
          }
        })
        .catch((err) => {
          console.warn("Timeline JSON unavailable:", err);
          if (isMounted) {
            setTimeline([]);
            setLoadingTimeline(false);
          }
        });
    } else {
      setTimeline([]);
      setLoadingTimeline(false);
    }

    return () => {
      isMounted = false;
    };
  }, [activeVideo?.timelineUrl, activeVideo?.id]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  // Click handler to open and play a video as YouTube
  const handlePlayVideo = (video) => {
    setActiveVideo(video);
    setActiveView("watch");
    setCurrentPlayTime(0);
    setActiveChapterIndex(null);
    setEditingCommentId(null);

    // Auto-scroll to top and auto-play
    setTimeout(() => {
      if (theaterStageRef.current) {
        theaterStageRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (videoRef.current) {
        videoRef.current.load();
        videoRef.current.play().catch(() => {});
      }
    }, 100);
  };

  // Like Toggle
  const handleLikeToggle = async () => {
    if (!activeVideo) return;
    const newLiked = !hasLiked;
    setHasLiked(newLiked);
    setLikesCount((prev) => (newLiked ? prev + 1 : Math.max(0, prev - 1)));
    if (hasDisliked && newLiked) setHasDisliked(false);

    await toggleBroadcastLike(
      activeVideo.id,
      currentVideoName,
      currentUser,
      newLiked
    );
  };

  const handleDislikeToggle = () => {
    if (hasDisliked) {
      setHasDisliked(false);
    } else {
      setHasDisliked(true);
      if (hasLiked) {
        setHasLiked(false);
        setLikesCount((prev) => Math.max(0, prev - 1));
        if (activeVideo) {
          toggleBroadcastLike(activeVideo.id, currentVideoName, currentUser, false);
        }
      }
    }
  };

  // Share (copies full Elinity broadcast watch URL, counts once per user/video)
  const handleShare = async () => {
    if (!activeVideo) return;
    const shareKey = activeVideo.video_name || activeVideo.driveFileId || activeVideo.id;
    const origin =
      typeof window !== "undefined" && window.location.origin
        ? window.location.origin
        : "https://www.elinity.in";
    const shareUrl = `${origin}/dashboard?view=broadcast&video=${encodeURIComponent(shareKey)}`;

    recordBroadcastShare(activeVideo.id, currentVideoName, currentUser).then((res) => {
      if (res && typeof res.shares_count === "number") {
        setSharesCount(res.shares_count);
      }
    });

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: activeVideo.title || "Elinity Broadcast",
          url: shareUrl,
        });
        showToast("Broadcast link shared!");
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl).catch(() => {});
      showToast("Broadcast link copied to clipboard!");
    } else {
      showToast("Broadcast link ready to share!");
    }
  };

  // Save to Supabase Table `saved_stories`
  const handleSaveToggle = async () => {
    if (!activeVideo) return;
    try {
      if (isCurrentVideoSaved) {
        setSavedBroadcasts((prev) =>
          prev.filter(
            (b) =>
              b.video_id !== String(activeVideo.id) &&
              b.id !== `broadcast_${activeVideo.id}` &&
              (!currentVideoName || b.video_name !== currentVideoName)
          )
        );
        await removeBroadcastFromSupabase(activeVideo.id, currentUser, currentVideoName);
        await refreshSavedList();
        window.dispatchEvent(new Event("elinity:saved-updated"));
        showToast("Removed from Saved Broadcasts");
      } else {
        const saved = await saveBroadcastToSupabase(activeVideo, currentUser);
        setSavedBroadcasts((prev) => [
          saved,
          ...prev.filter((b) => b.id !== saved.id),
        ]);
        await refreshSavedList();
        window.dispatchEvent(new Event("elinity:saved-updated"));
        showToast("Saved to your library!");
      }
    } catch (err) {
      console.warn("Failed to toggle saved broadcast:", err);
      await refreshSavedList();
      showToast("Could not update saved video. Please sign in and try again.");
    }
  };

  const handleSeek = (startTime) => {
    if (videoRef.current && startTime != null) {
      videoRef.current.currentTime = startTime;
      videoRef.current.play().catch(() => {});
      if (theaterStageRef.current) {
        theaterStageRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const time = videoRef.current.currentTime;
    setCurrentPlayTime(time);
    // Skip the reset to 0 that happens while a video is (re)loading
    if (videoRef.current.readyState >= 1 && time > 1) {
      writeResume(playbackKey, Math.floor(time));
    }

    if (timeline && timeline.length > 0) {
      const idx = timeline.findIndex(
        (item) => time >= (item.start_time || 0) && time < (item.end_time || 999999)
      );
      if (idx !== -1 && idx !== activeChapterIndex) {
        setActiveChapterIndex(idx);
      }
    }
  };

  // Add Comment
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newCommentText.trim() || !activeVideo) return;

    const added = await postBroadcastComment(
      activeVideo.id,
      currentVideoName,
      currentUser,
      newCommentText.trim()
    );

    setComments([added, ...comments]);
    setNewCommentText("");
    setIsCommenting(false);
    showToast("Comment posted!");
  };

  // Comment Editing
  const handleStartEdit = (comment) => {
    setEditingCommentId(comment.id);
    setEditingCommentText(comment.content);
  };

  const handleSaveEdit = async (commentId) => {
    if (!editingCommentText.trim() || !activeVideo) return;
    const textToSave = editingCommentText.trim();

    setComments((prev) =>
      prev.map((c) =>
        c.id === commentId
          ? {
              ...c,
              content: textToSave,
              is_edited: true,
              updated_at: new Date().toISOString(),
            }
          : c
      )
    );

    setEditingCommentId(null);
    setEditingCommentText("");

    await editBroadcastComment(
      activeVideo.id,
      currentVideoName,
      currentUser,
      commentId,
      textToSave
    );
    showToast("Comment updated successfully!");
  };

  const handleCancelEdit = () => {
    setEditingCommentId(null);
    setEditingCommentText("");
  };

  const toggleCommentLike = (commentId) => {
    setComments((prev) =>
      prev.map((c) => {
        if (c.id === commentId) {
          const isLikedNow = !c.isLiked;
          return {
            ...c,
            isLiked: isLikedNow,
            likes: isLikedNow ? (c.likes || 0) + 1 : Math.max(0, (c.likes || 1) - 1),
          };
        }
        return c;
      })
    );
  };

  // Filter videos from Supabase Storage dynamically
  const effectiveCategory = activeSidebarNav !== "all" ? activeSidebarNav : activeFilterChip;

  const filteredVideos = videos.filter((v) => {
    if (effectiveCategory === "saved") {
      return savedBroadcasts.some((b) => b.video_id === v.id || b.id === `broadcast_${v.id}`);
    }

    let matchesCategory = true;
    if (effectiveCategory === "top25") {
      matchesCategory = v.categoryKey === "top25";
    } else if (effectiveCategory === "trending") {
      matchesCategory = v.categoryKey === "trending";
    } else if (effectiveCategory === "shorts") {
      matchesCategory = v.categoryKey === "shorts";
    } else if (effectiveCategory === "latest") {
      matchesCategory =
        (v.video_name || v.filename || v.id || "").includes("latest") ||
        v.publishedAgo?.includes("Today");
    }

    let matchesSearch = true;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      matchesSearch =
        v.title.toLowerCase().includes(q) ||
        (v.subtitle && v.subtitle.toLowerCase().includes(q)) ||
        (v.summary && v.summary.toLowerCase().includes(q));
    }

    return matchesCategory && matchesSearch;
  });

  const storiesOnly = timeline.filter((item) => item.segment && !item.segment.includes("OUTRO"));

  return (
    <div className={`yt-root-app ${isSidebarOpen ? "sidebar-expanded" : "sidebar-collapsed"}`}>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="yt-toast-notification" role="status">
          <Check size={16} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ============================================================== */}
      {/* 1. TOP NAVBAR (CLEAN ELINITY BRAND MARK - NO YOUTUBE LOGO)     */}
      {/* ============================================================== */}
      <header className="yt-navbar">
        <div className="yt-nav-left">
          {/* Brand lockup: the E symbol toggles the sidebar, "linity" goes home */}
          <div className="elinity-brand-header-lockup">
            <span className="brand-name">
              <button
                type="button"
                className="special-e elinity-menu-toggle"
                onClick={() => setIsSidebarOpen((prev) => !prev)}
                aria-label="Toggle sidebar"
                aria-expanded={isSidebarOpen}
                title="Toggle sidebar"
              >
                <span></span>
                <span></span>
                <span></span>
              </button>
              <button
                type="button"
                className="elinity-home-link"
                onClick={() => {
                  setActiveView("home");
                  setActiveSidebarNav("all");
                  setActiveFilterChip("all");
                }}
                aria-label="Elinity Broadcast Home"
                title="Elinity Broadcast Home"
              >
                
              </button>
            </span>
          </div>
        </div>

        {/* Center Search Bar */}
        <div className="yt-nav-center">
          <div className="yt-search-box">
            <input
              type="text"
              placeholder="Search broadcast videos, topics, headlines..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="yt-search-input"
            />
            <button type="button" className="yt-search-btn" title="Search">
              <Search size={18} />
            </button>
          </div>
        </div>

        {/* Right Navigation */}
        <div className="yt-nav-right">
          {/* Mobile Search Toggle Button */}
          <button
            type="button"
            className="yt-icon-btn yt-mobile-search-toggle"
            onClick={() => setIsMobileSearchOpen((prev) => !prev)}
            aria-label="Search"
            title="Search broadcast videos"
          >
            <Search size={18} />
          </button>

          {activeView === "watch" && (
            <button
              type="button"
              className="yt-back-browse-pill"
              onClick={() => setActiveView("home")}
              title="Return to available videos feed"
            >
              <ArrowLeft size={15} />
              <span>All Videos</span>
            </button>
          )}
        </div>

        {/* Mobile Search Overlay Bar */}
        {isMobileSearchOpen && (
          <div className="yt-mobile-search-overlay">
            <input
              type="text"
              placeholder="Search broadcast videos, topics..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
            <button
              type="button"
              className="yt-mob-search-close-btn"
              onClick={() => setIsMobileSearchOpen(false)}
              aria-label="Close search"
            >
              ✕
            </button>
          </div>
        )}
      </header>

      {/* ============================================================== */}
      {/* 2. BODY LAYOUT: SIDEBAR + MAIN VIEW                            */}
      {/* ============================================================== */}
      <div className="yt-body-layout">
        {/* Mobile Drawer Backdrop */}
        {isSidebarOpen && (
          <div
            className="yt-mobile-backdrop"
            onClick={() => setIsSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Left Sidebar */}
        <aside className={`yt-sidebar ${isSidebarOpen ? "open" : "collapsed"}`}>
          <div className="yt-sidebar-inner">
            <div className="yt-sidebar-group">
              <button
                type="button"
                className={`yt-side-item ${activeSidebarNav === "all" && activeView === "home" ? "active" : ""}`}
                onClick={() => handleSidebarItemClick("all")}
              >
                <Home size={19} />
                <span className="yt-side-label">Available Videos</span>
                <span className="yt-side-count">{videos.length}</span>
              </button>

              <button
                type="button"
                className={`yt-side-item ${activeSidebarNav === "top25" ? "active" : ""}`}
                onClick={() => handleSidebarItemClick("top25")}
              >
                <Radio size={19} />
                <span className="yt-side-label">Top 25 Headlines</span>
                <span className="yt-side-tag-pill">25</span>
              </button>

              <button
                type="button"
                className={`yt-side-item ${activeSidebarNav === "trending" ? "active" : ""}`}
                onClick={() => handleSidebarItemClick("trending")}
              >
                <Flame size={19} />
                <span className="yt-side-label">Trending Stories</span>
                <span className="yt-side-tag-pill trend">Live</span>
              </button>

              <button
                type="button"
                className={`yt-side-item ${activeSidebarNav === "shorts" ? "active" : ""}`}
                onClick={() => handleSidebarItemClick("shorts")}
              >
                <Sparkles size={19} />
                <span className="yt-side-label">60-Sec Shorts</span>
                <span className="yt-side-tag-pill shorts">60s</span>
              </button>

              <button
                type="button"
                className={`yt-side-item ${activeSidebarNav === "saved" ? "active" : ""}`}
                onClick={() => handleSidebarItemClick("saved")}
              >
                <Bookmark size={19} />
                <span className="yt-side-label">Saved</span>
                <span className="yt-side-tag-pill saved">{savedBroadcasts.length}</span>
              </button>
            </div>

            <div className="yt-side-divider" />

            {/* Quick Editions Switcher */}
            <div className="yt-sidebar-group">
              <h4 className="yt-side-group-heading">Storage Editions</h4>
              {videos.slice(0, 5).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className={`yt-side-item ${activeVideo?.id === v.id && activeView === "watch" ? "active" : ""}`}
                  onClick={() => handlePlayVideo(v)}
                >
                  <Zap size={17} />
                  <span className="yt-side-label">{v.title}</span>
                </button>
              ))}
            </div>

            <div className="yt-side-divider" />
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="yt-main-content">
          {/* ============================================================== */}
          {/* VIEW A: YOUTUBE WATCH VIEW (WHEN A VIDEO IS CLICKED TO PLAY)   */}
          {/* ============================================================== */}
          {activeView === "watch" && activeVideo && (
            <div className="yt-watch-layout">
              {/* Left Column: Player, Metadata, Actions, Chapters, Comments */}
              <div className="yt-watch-primary-col">
                <section className="yt-theater-stage" ref={theaterStageRef} aria-label="Broadcast Player">
                  <div className="yt-player-aspect">
                    {/drive\.google\.com\/file\/d\/.*\/preview/i.test(activeVideo.videoUrl || "") ? (
                      <iframe
                        key={activeVideo.videoUrl}
                        src={activeVideo.videoUrl}
                        title={activeVideo.title || "Broadcast Video"}
                        className="yt-main-video"
                        style={{ border: 0, width: "100%", height: "100%" }}
                        allow="autoplay; encrypted-media; fullscreen"
                        allowFullScreen
                      />
                    ) : (
                      <video
                        ref={videoRef}
                        key={activeVideo.videoUrl}
                        className="yt-main-video"
                        controls
                        autoPlay
                        playsInline
                        preload="metadata"
                        poster={activePoster || undefined}
                        onTimeUpdate={handleTimeUpdate}
                        onEnded={() => writeResume(playbackKey, 0)}
                        onLoadedMetadata={(e) => {
                          const dur = e.target.duration;
                          if (dur && !isNaN(dur) && isFinite(dur)) {
                            // Continue from last time, unless it was almost finished
                            const resumeAt = readResume(playbackKey, 0);
                            if (resumeAt > 1 && resumeAt < dur - 5) e.target.currentTime = resumeAt;
                            const formatted = formatTime(dur);
                            setActiveVideo((prev) => (prev ? { ...prev, duration: formatted, duration_seconds: dur } : prev));
                          }
                        }}
                      >
                        <source src={activeVideo.videoUrl} type="video/mp4" />
                        Your browser does not support high-definition video playback.
                      </video>
                    )}
                  </div>

                  {/* Video Details Header */}
                  <div className="yt-video-meta-box">
                    <div className="yt-video-tags-row">
                      <span className="yt-tag-pill">{activeVideo.badge || "BROADCAST"}</span>
                    </div>

                    <h2 className="yt-video-title-heading">{activeVideo.title}</h2>

                    {/* Action Bar: Likes, Dislike, Share, Save */}
                    <div className="yt-channel-action-bar clean-no-channels">
                      <div className="yt-channel-left-col">
                        <div className="yt-channel-text-group">
                          <span className="yt-edition-bold-tag">
                            {activeVideo.edition || "AI News Broadcast"}
                          </span>
                          <span className="yt-published-subtext">
                            {activeVideo.publishedAgo || activeVideo.publishedAt}
                          </span>
                        </div>
                      </div>

                      <div className="yt-actions-right-col">
                        {/* Like & Dislike */}
                        <div className="yt-like-dislike-pill">
                          <button
                            type="button"
                            className={`yt-like-btn ${hasLiked ? "active" : ""}`}
                            onClick={handleLikeToggle}
                            title={`Like as ${currentUsername}`}
                          >
                            <ThumbsUp size={16} fill={hasLiked ? "currentColor" : "none"} />
                            <span>{likesCount.toLocaleString()}</span>
                          </button>
                          <div className="yt-btn-divider" />
                          <button
                            type="button"
                            className={`yt-dislike-btn ${hasDisliked ? "active" : ""}`}
                            onClick={handleDislikeToggle}
                            title="Dislike"
                          >
                            <ThumbsDown size={16} fill={hasDisliked ? "currentColor" : "none"} />
                          </button>
                        </div>

                        {/* Share */}
                        <button
                          type="button"
                          className="yt-action-pill-btn"
                          onClick={handleShare}
                          title="Copy Supabase video link"
                        >
                          <Share2 size={16} />
                          <span>Share</span>
                          <span>{sharesCount.toLocaleString()}</span>
                        </button>

                        {/* Save to Supabase `saved_stories` */}
                        <button
                          type="button"
                          className={`yt-action-pill-btn ${isCurrentVideoSaved ? "active" : ""}`}
                          onClick={handleSaveToggle}
                          title={isCurrentVideoSaved ? "Remove from Supabase Saved Stories" : "Save to Supabase Saved Stories"}
                        >
                          <Bookmark size={16} fill={isCurrentVideoSaved ? "currentColor" : "none"} />
                          <span>{isCurrentVideoSaved ? "Saved" : "Save"}</span>
                        </button>

                        {activeVideo.reportUrl && (
                          <a
                            href={activeVideo.reportUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="yt-action-pill-btn dossier"
                            title="Open dossier report"
                          >
                            <FileText size={15} />
                            <span>Dossier</span>
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Description Box */}
                    <div className="yt-description-box">
                      <div className="yt-desc-header">
                        <strong>
                          {viewsCount.toLocaleString()} {viewsCount === 1 ? "view" : "views"}
                        </strong>
                        <span className="yt-dot-sep">•</span>
                        <strong>{activeVideo.views || "25 Verified Headlines"}</strong>
                        <span className="yt-dot-sep">•</span>
                        <strong>{activeVideo.publishedAgo || activeVideo.publishedAt}</strong>
                        <span className="yt-dot-sep">•</span>
                      </div>
                      <p className="yt-desc-content">{activeVideo.summary}</p>
                      <div className="yt-desc-footer">
                        <span>Engine: {activeVideo.audioEngine || "Neural Voice Narration (en-IN)"}</span>
                        <span className="yt-dot-sep">•</span>
                        <span>Object: {currentVideoName}</span>
                      </div>
                    </div>
                  </div>

                  {/* Chapters */}                  {/* Comments Section */}
                  <div className="yt-comments-section">
                    <div className="yt-comments-header">
                      <h3>{comments.length} Comments</h3>
                      <div className="yt-comments-sort">
                        <button type="button" className="yt-sort-btn">
                          <span>Sort by: Top comments</span>
                          <ChevronDown size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Add Comment Input Form */}
                    <form className="yt-add-comment-box" onSubmit={handleAddComment}>
                      <div className="yt-comment-avatar current">
                        <span>{currentUsername.charAt(0).toUpperCase()}</span>
                      </div>
                      <div className="yt-comment-input-wrap">
                        <input
                          type="text"
                          placeholder={`Comment as ${currentUsername}...`}
                          value={newCommentText}
                          onChange={(e) => {
                            setNewCommentText(e.target.value);
                            setIsCommenting(true);
                          }}
                          onFocus={() => setIsCommenting(true)}
                          className="yt-comment-input"
                        />
                        {isCommenting && (
                          <div className="yt-comment-actions-row">
                            <button
                              type="button"
                              className="yt-comment-cancel-btn"
                              onClick={() => {
                                setNewCommentText("");
                                setIsCommenting(false);
                              }}
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={!newCommentText.trim()}
                              className="yt-comment-submit-btn"
                            >
                              Comment
                            </button>
                          </div>
                        )}
                      </div>
                    </form>

                    {/* Comments List */}
                    <div className="yt-comments-list">
                      {comments.length === 0 ? (
                        <div className="yt-empty-comments">
                          <span>No comments yet. Start the conversation as {currentUsername}!</span>
                        </div>
                      ) : (
                        comments.map((c) => {
                          const isEditing = editingCommentId === c.id;
                          const isOwner =
                            c.user_id === currentUser?.id ||
                            c.author === currentUsername ||
                            currentUsername === "You";

                          return (
                            <div key={c.id} className="yt-comment-item">
                              <div
                                className="yt-comment-avatar"
                                style={{ background: c.avatarBg || "#e50914" }}
                              >
                                <span>{c.avatarText || (c.author ? c.author[0].toUpperCase() : "U")}</span>
                              </div>

                              <div className="yt-comment-body">
                                <div className="yt-comment-author-row">
                                  <span className="yt-comment-author-name">{c.author || "Viewer"}</span>
                                  <span className="yt-comment-handle">{c.handle || "@viewer"}</span>
                                  <span className="yt-comment-time">{c.timeAgo || "Recently"}</span>
                                  {c.is_edited && <span className="yt-comment-edited-badge">(edited)</span>}
                                </div>

                                {isEditing ? (
                                  <div className="yt-comment-edit-box">
                                    <textarea
                                      value={editingCommentText}
                                      onChange={(e) => setEditingCommentText(e.target.value)}
                                      className="yt-comment-edit-textarea"
                                      rows={2}
                                    />
                                    <div className="yt-comment-edit-actions">
                                      <button
                                        type="button"
                                        className="yt-comment-cancel-btn"
                                        onClick={handleCancelEdit}
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        className="yt-comment-submit-btn"
                                        onClick={() => handleSaveEdit(c.id)}
                                        disabled={!editingCommentText.trim()}
                                      >
                                        Save Edit
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="yt-comment-text">{c.content}</p>
                                )}

                                <div className="yt-comment-interact-row">
                                  <button
                                    type="button"
                                    className={`yt-comment-like-btn ${c.isLiked ? "liked" : ""}`}
                                    onClick={() => toggleCommentLike(c.id)}
                                  >
                                    <ThumbsUp size={13} fill={c.isLiked ? "currentColor" : "none"} />
                                    <span>{c.likes > 0 ? c.likes : ""}</span>
                                  </button>
                                  <button type="button" className="yt-comment-dislike-btn">
                                    <ThumbsDown size={13} />
                                  </button>

                                  {isOwner && !isEditing && (
                                    <button
                                      type="button"
                                      className="yt-comment-action-link"
                                      onClick={() => handleStartEdit(c)}
                                    >
                                      <Pencil size={12} />
                                      <span>Edit</span>
                                    </button>
                                  )}

                                  <button type="button" className="yt-comment-reply-btn">
                                    Reply
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </section>
              </div>

              {/* Right/Secondary Column: Up Next Broadcasts Queue (Desktop right, Mobile stacked) */}
              <aside className="yt-watch-secondary-col" aria-label="Up Next Broadcasts">
                <div className="yt-upnext-header">
                  <div className="yt-upnext-title-row">
                    <Tv size={16} color="#e50914" />
                    <h4>Up Next Broadcasts</h4>
                  </div>
                  <span className="yt-upnext-badge">{videos.filter((v) => v.id !== activeVideo.id).length} Available</span>
                </div>

                <div className="yt-upnext-list">
                  {videos
                    .filter((v) => v.id !== activeVideo.id)
                    .map((item) => (
                      <div
                        key={item.id}
                        className="yt-upnext-card"
                        onClick={() => handlePlayVideo(item)}
                        role="button"
                        tabIndex={0}
                        title={`Play ${item.title}`}
                      >
                        <div className="yt-upnext-thumb-wrap">
                          <VideoThumbnail video={item} className="yt-upnext-thumb" iconSize={20} />
                          <VideoDurationBadge videoUrl={item.videoUrl} initialDuration={item.duration} />
                        </div>
                        <div className="yt-upnext-meta">
                          <h5 className="yt-upnext-title" title={item.title}>
                            {item.title}
                          </h5>
                          <span className="yt-upnext-badge-pill">{item.badge || "BROADCAST"}</span>
                          <span className="yt-upnext-time">{item.publishedAgo || item.publishedAt}</span>
                        </div>
                      </div>
                    ))}
                </div>
              </aside>

            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW B: HOME VIEW (AVAILABLE VIDEOS GRID FROM SUPABASE STORAGE) */}
          {/* ============================================================== */}
          {activeView === "home" && (
            <section className="yt-video-feed-section" aria-label="Available Videos">
              {isLoadingVideos ? (
                <div className="yt-empty-feed-state">
                  <div className="yt-loader-spinner" style={{ width: 28, height: 28 }} />
                  <h4>Loading videos from Supabase Storage...</h4>
                  <p>Streaming broadcast manifest from public CDN bucket.</p>
                </div>
              ) : filteredVideos.length === 0 ? (
                <div className="yt-empty-feed-state">
                  <Bookmark size={36} color="#666" />
                  <h4>No broadcasts found for this category</h4>
                  <p>All videos are fetched live from Supabase Storage. Try selecting "All Videos".</p>
                  <button
                    type="button"
                    className="yt-reset-filter-btn"
                    onClick={() => {
                      setActiveFilterChip("all");
                      setActiveSidebarNav("all");
                    }}
                  >
                    View All Videos
                  </button>
                </div>
              ) : (
                <div className="yt-cards-grid">
                  {filteredVideos.map((v, index) => {
                    const isFirst = index === 0 && effectiveCategory !== "saved";
                    const storageFilename = v.video_name || v.filename || `${v.id}.mp4`;

                    return (
                      <article
                        key={v.id}
                        className="yt-video-card-item"
                        onClick={() => handlePlayVideo(v)}
                        title={`Click to play ${v.title}`}
                      >
                        {/* 16:9 Thumbnail Area */}
                        <div className="yt-card-thumb-container">
                          <VideoThumbnail video={v} className="yt-thumb-photo" iconSize={32} />
                          {/* Duration Badge Bottom Right (Dynamically Resolved) */}
                          <VideoDurationBadge videoUrl={v.videoUrl} initialDuration={v.duration} />

                          {/* Hover Overlay with Red Play Button */}
                          <div className="yt-thumb-hover-overlay">
                            <div className="yt-hover-play-circle">
                              <Play size={22} fill="white" color="white" />
                            </div>
                          </div>
                        </div>

                        {/* Video Metadata (Clean: No channel clutter) */}
                        <div className="yt-card-info-row">
                          <div className="yt-card-text-col">
                            <h4 className="yt-card-headline" title={v.title}>
                              {v.title}
                            </h4>
                            <div className="yt-card-metrics-row">
                              <span>{v.views || v.coverageBadge || "Full HD"}</span>
                              <span className="yt-sep-bullet">•</span>
                              <span>{v.publishedAgo || v.publishedAt}</span>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* ============================================================== */}
      {/* 3. YOUTUBE MOBILE BOTTOM NAVIGATION BAR (<=768px ONLY)         */}
      {/* ============================================================== */}
      <nav className="yt-mobile-bottom-nav" aria-label="Mobile Navigation">
        <button
          type="button"
          className={`yt-mob-nav-btn ${activeView === "home" && activeSidebarNav === "all" ? "active" : ""}`}
          onClick={() => {
            setActiveView("home");
            setActiveSidebarNav("all");
            setActiveFilterChip("all");
            setIsSidebarOpen(false);
          }}
        >
          <Home size={20} />
          <span>Home</span>
        </button>

        <button
          type="button"
          className={`yt-mob-nav-btn ${activeSidebarNav === "top25" ? "active" : ""}`}
          onClick={() => {
            setActiveView("home");
            setActiveSidebarNav("top25");
            setActiveFilterChip("top25");
            setIsSidebarOpen(false);
          }}
        >
          <Radio size={20} />
          <span>Top 25</span>
        </button>

        <button
          type="button"
          className={`yt-mob-nav-btn ${activeSidebarNav === "trending" ? "active" : ""}`}
          onClick={() => {
            setActiveView("home");
            setActiveSidebarNav("trending");
            setActiveFilterChip("trending");
            setIsSidebarOpen(false);
          }}
        >
          <Flame size={20} />
          <span>Trending</span>
        </button>

        <button
          type="button"
          className={`yt-mob-nav-btn ${activeSidebarNav === "shorts" ? "active" : ""}`}
          onClick={() => {
            setActiveView("home");
            setActiveSidebarNav("shorts");
            setActiveFilterChip("shorts");
            setIsSidebarOpen(false);
          }}
        >
          <Sparkles size={20} />
          <span>Shorts</span>
        </button>

        <button
          type="button"
          className={`yt-mob-nav-btn ${activeSidebarNav === "saved" ? "active" : ""}`}
          onClick={() => {
            setActiveView("home");
            setActiveSidebarNav("saved");
            setActiveFilterChip("saved");
            setIsSidebarOpen(false);
          }}
        >
          <Bookmark size={20} />
          <span>Saved</span>
          {savedBroadcasts.length > 0 && <span className="yt-mob-badge-dot" />}
        </button>
      </nav>
    </div>
  );
}