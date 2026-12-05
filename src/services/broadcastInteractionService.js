/**
 * Broadcast Interaction Service
 * Handles persistence for:
 * - Likes (stored with username / user ID)
 * - Comments (add, retrieve with username, and EDIT comments)
 * - Share count tracking
 * - Save broadcast video to Supabase table `saved_stories` with video_name in storage
 * - Retrieval of saved broadcast videos
 */

import { supabase } from "../supabaseClient";

const API_BASE = import.meta.env.VITE_BROADCAST_API_URL || "http://localhost:8002";
const CDN_BASE = "https://atonkzxonfemlctmtdvo.supabase.co/storage/v1/object/public/news_videos";

// LocalStorage keys for instant offline-resilient caching
const LS_LIKES_PREFIX = "elinity_likes_";
const LS_SHARES_PREFIX = "elinity_shares_";
const LS_VIEWS_PREFIX = "elinity_views_";
const LS_SAVED_KEY = "elinity_saved_broadcasts";
const LS_COMMENTS_PREFIX = "elinity_comments_";

/**
 * Fetch interactions (likes count, liked status, comments, shares)
 */
export async function getBroadcastInteractions(videoId, videoName, user) {
  const userId = user?.id || "guest";
  const username =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Broadcast Viewer";

  // 1. Try Backend API first
  try {
    const res = await fetch(
      `${API_BASE}/api/broadcast/interactions?video_id=${encodeURIComponent(
        videoId
      )}&video_name=${encodeURIComponent(videoName || `${videoId}.mp4`)}&user_id=${encodeURIComponent(
        userId
      )}&username=${encodeURIComponent(username)}`,
      { signal: AbortSignal.timeout(3000) }
    );
    if (res.ok) {
      const data = await res.json();
      return data;
    }
  } catch (err) {
    // Backend API offline or slow, proceed to Supabase CDN fallback
  }

  // 2. Fallback to Supabase Storage public CDN
  try {
    const cdnKey = (videoName || videoId).replace(".mp4", "");
    const res = await fetch(`${CDN_BASE}/interactions/${cdnKey}_interactions.json?t=${Date.now()}`);
    if (res.ok) {
      const data = await res.json();
      const localLiked = localStorage.getItem(`${LS_LIKES_PREFIX}${videoId}`) === "true";
      return {
        ...data,
        has_liked: data.has_liked || localLiked,
      };
    }
  } catch (e) {
    // fallback to local defaults
  }

  // 3. Fallback to local cache
  const localComments = JSON.parse(localStorage.getItem(`${LS_COMMENTS_PREFIX}${videoId}`) || "[]");
  const localLiked = localStorage.getItem(`${LS_LIKES_PREFIX}${videoId}`) === "true";
  const localShares = parseInt(localStorage.getItem(`${LS_SHARES_PREFIX}${videoId}`) || "0", 10) || 0;
  const localViews = parseInt(localStorage.getItem(`${LS_VIEWS_PREFIX}${videoId}`) || "0", 10) || 0;

  return {
    video_id: videoId,
    video_name: videoName || `${videoId}.mp4`,
    likes_count: localLiked ? 1 : 0,
    has_liked: localLiked,
    has_disliked: false,
    shares_count: localShares,
    views_count: localViews,
    comments: localComments,
  };
}

/**
 * Toggle Like for a broadcast video (persisted with username / user ID)
 */
export async function toggleBroadcastLike(videoId, videoName, user, isLiked) {
  const userId = user?.id || "guest";
  const username =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Broadcast Viewer";

  // Optimistic local storage update
  localStorage.setItem(`${LS_LIKES_PREFIX}${videoId}`, String(isLiked));

  // Sync to backend API
  try {
    const res = await fetch(`${API_BASE}/api/broadcast/like`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        video_id: videoId,
        video_name: videoName || `${videoId}.mp4`,
        user_id: userId,
        username,
        like: isLiked,
      }),
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) return await res.json();
  } catch (err) {
    console.debug("Backend API offline, like stored locally:", err);
  }

  return { success: true, has_liked: isLiked };
}

/**
 * Add a new comment with username
 */
export async function postBroadcastComment(videoId, videoName, user, content) {
  const userId = user?.id || "guest";
  const username =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Broadcast Viewer";
  const handle = `@${username.toLowerCase().replace(/\s+/g, "_")}`;

  const tempComment = {
    id: `c_${Date.now()}`,
    user_id: userId,
    author: username,
    handle,
    content: content.trim(),
    timeAgo: "Just now",
    created_at: new Date().toISOString(),
    is_edited: false,
    likes: 0,
    liked_users: [],
  };

  // 1. Try Backend API
  try {
    const res = await fetch(`${API_BASE}/api/broadcast/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        video_id: videoId,
        video_name: videoName || `${videoId}.mp4`,
        user_id: userId,
        username,
        handle,
        content: content.trim(),
      }),
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const data = await res.json();
      return data.comment || tempComment;
    }
  } catch (err) {
    console.debug("Backend API offline, saving comment locally:", err);
  }

  // 2. Cache in localStorage fallback
  const existing = JSON.parse(localStorage.getItem(`${LS_COMMENTS_PREFIX}${videoId}`) || "[]");
  localStorage.setItem(`${LS_COMMENTS_PREFIX}${videoId}`, JSON.stringify([tempComment, ...existing]));

  return tempComment;
}

/**
 * Edit an existing comment (persisted in backend & Supabase)
 */
export async function editBroadcastComment(videoId, videoName, user, commentId, newContent) {
  const userId = user?.id || "guest";
  const username =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Broadcast Viewer";

  // 1. Try Backend API
  try {
    const res = await fetch(`${API_BASE}/api/broadcast/comment`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        video_id: videoId,
        video_name: videoName || `${videoId}.mp4`,
        comment_id: commentId,
        user_id: userId,
        username,
        content: newContent.trim(),
      }),
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) return await res.json();
  } catch (err) {
    console.debug("Backend API offline for edit comment:", err);
  }

  // 2. Local fallback update
  const existing = JSON.parse(localStorage.getItem(`${LS_COMMENTS_PREFIX}${videoId}`) || "[]");
  const updated = existing.map((c) =>
    c.id === commentId ? { ...c, content: newContent.trim(), is_edited: true, updated_at: new Date().toISOString() } : c
  );
  localStorage.setItem(`${LS_COMMENTS_PREFIX}${videoId}`, JSON.stringify(updated));

  return { success: true };
}

/**
 * Record a Share
 */
export async function recordBroadcastShare(videoId, videoName, user) {
  const nextLocalShares =
    (parseInt(localStorage.getItem(`${LS_SHARES_PREFIX}${videoId}`) || "0", 10) || 0) + 1;
  localStorage.setItem(`${LS_SHARES_PREFIX}${videoId}`, String(nextLocalShares));

  try {
    const res = await fetch(`${API_BASE}/api/broadcast/share`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        video_id: videoId,
        video_name: videoName || `${videoId}.mp4`,
        user_id: user?.id || "guest",
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) return await res.json();
  } catch (err) {
    // silently ignore offline share count
  }

  return { success: true, shares_count: nextLocalShares };
}

/**
 * Record a Video View
 */
export async function recordBroadcastView(videoId, videoName, user) {
  const nextLocalViews =
    (parseInt(localStorage.getItem(`${LS_VIEWS_PREFIX}${videoId}`) || "0", 10) || 0) + 1;
  localStorage.setItem(`${LS_VIEWS_PREFIX}${videoId}`, String(nextLocalViews));

  try {
    const res = await fetch(`${API_BASE}/api/broadcast/view`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        video_id: videoId,
        video_name: videoName || `${videoId}.mp4`,
        user_id: user?.id || "guest",
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) return await res.json();
  } catch (err) {
    // silently ignore offline view count
  }

  return { success: true, views_count: nextLocalViews };
}

/**
 * Save broadcast video to Supabase table `saved_stories` with video_name in storage
 */
export async function saveBroadcastToSupabase(video, user) {
  const videoName = video.video_name || `${video.id}.mp4`;
  const storyId = `broadcast_${video.id}`;
  const storyData = {
    id: storyId,
    video_id: video.id,
    video_name: videoName, // exact video name in Supabase storage
    title: video.title,
    subtitle: video.subtitle || "",
    type: "broadcast",
    videoUrl: video.videoUrl,
    thumbnailUrl: video.thumbnailUrl,
    duration: video.duration || "10:14",
    badge: video.badge || "BROADCAST",
    summary: video.summary || "",
    coverageBadge: video.coverageBadge || "",
    saved_at: new Date().toISOString(),
  };

  // Save to Supabase table `saved_stories` if authenticated
  if (user?.id) {
    try {
      const { error } = await supabase.from("saved_stories").upsert(
        {
          user_id: user.id,
          story_id: storyId,
          story_data: storyData,
        },
        { onConflict: "user_id,story_id" }
      );
      if (error) console.warn("Supabase saved_stories upsert warning:", error);
    } catch (e) {
      console.warn("Could not save to Supabase saved_stories:", e);
    }
  }

  // Also notify backend API
  try {
    await fetch(`${API_BASE}/api/broadcast/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: user?.id || "guest_user",
        video_id: video.id,
        video_name: videoName,
        title: video.title,
        videoUrl: video.videoUrl,
        thumbnailUrl: video.thumbnailUrl,
        duration: video.duration,
        summary: video.summary,
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch (err) {
    // ignore
  }

  // Update local cache
  const localSaved = JSON.parse(localStorage.getItem(LS_SAVED_KEY) || "[]");
  if (!localSaved.some((s) => s.video_id === video.id || s.id === storyId)) {
    localStorage.setItem(LS_SAVED_KEY, JSON.stringify([storyData, ...localSaved]));
  }

  return storyData;
}

/**
 * Remove saved broadcast video from Supabase table `saved_stories`
 */
export async function removeBroadcastFromSupabase(videoId, user) {
  const storyId = `broadcast_${videoId}`;

  if (user?.id) {
    try {
      const { error } = await supabase
        .from("saved_stories")
        .delete()
        .eq("user_id", user.id)
        .eq("story_id", storyId);
      if (error) console.warn("Supabase saved_stories delete warning:", error);
    } catch (e) {
      console.warn("Could not delete from Supabase saved_stories:", e);
    }
  }

  // Notify backend API
  try {
    await fetch(`${API_BASE}/api/broadcast/save`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: user?.id || "guest_user",
        video_id: videoId,
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch (err) {
    // ignore
  }

  // Update local cache
  const localSaved = JSON.parse(localStorage.getItem(LS_SAVED_KEY) || "[]");
  const filtered = localSaved.filter((s) => s.video_id !== videoId && s.id !== storyId);
  localStorage.setItem(LS_SAVED_KEY, JSON.stringify(filtered));

  return true;
}

/**
 * Retrieve saved broadcast videos from Supabase table `saved_stories`
 */
export async function getSavedBroadcasts(user) {
  let savedBroadcasts = [];

  // 1. Fetch from Supabase table `saved_stories`
  if (user?.id) {
    try {
      const { data, error } = await supabase
        .from("saved_stories")
        .select("story_id, story_data, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (!error && Array.isArray(data)) {
        savedBroadcasts = data
          .map((row) => row.story_data)
          .filter((sd) => sd && (sd.type === "broadcast" || sd.video_name));
      }
    } catch (err) {
      console.warn("Error loading saved broadcasts from Supabase:", err);
    }
  }

  // 2. If nothing from Supabase or guest, merge with local cache
  if (savedBroadcasts.length === 0) {
    try {
      savedBroadcasts = JSON.parse(localStorage.getItem(LS_SAVED_KEY) || "[]");
    } catch (e) {
      savedBroadcasts = [];
    }
  }

  return savedBroadcasts;
}
