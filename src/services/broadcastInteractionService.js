/**
 * Broadcast Interaction Service
 * Handles direct, secure frontend-to-Supabase persistence (no backend server needed):
 * - Likes (`broadcast_likes` table, RLS-protected by auth.uid())
 * - Comments (`broadcast_comments` table, add & edit by owner)
 * - Shares (`broadcast_shares` table)
 * - Views (`broadcast_views` table)
 * - Saved Broadcasts (`saved_stories` table)
 */

import { supabase } from "../supabaseClient";

// LocalStorage keys for offline / guest fallback
const LS_LIKES_PREFIX = "elinity_likes_";
const LS_SHARES_PREFIX = "elinity_shares_";
const LS_VIEWS_PREFIX = "elinity_views_";
const LS_SAVED_KEY = "elinity_saved_broadcasts";
const LS_COMMENTS_PREFIX = "elinity_comments_";

const getUserDisplay = (user) => {
  const username =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Broadcast Viewer";
  const handle = `@${username.toLowerCase().replace(/\s+/g, "_")}`;
  return { username, handle };
};

const formatRelativeTime = (isoDate) => {
  if (!isoDate) return "Just now";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
};

const mapCommentRow = (row) => ({
  id: row.id,
  user_id: row.user_id,
  author: row.username || "Broadcast Viewer",
  handle: row.handle || "@viewer",
  content: row.content,
  timeAgo: formatRelativeTime(row.created_at),
  created_at: row.created_at,
  updated_at: row.updated_at,
  is_edited: Boolean(row.is_edited),
  likes: 0,
  liked_users: [],
});

/**
 * Fetch interactions (likes count, liked status, comments, shares, views) directly from Supabase
 */
export async function getBroadcastInteractions(videoId, videoName, user) {
  const resolvedName = videoName || `${videoId}.mp4`;

  try {
    const [likesRes, userLikeRes, commentsRes, sharesRes, viewsRes] = await Promise.all([
      supabase
        .from("broadcast_likes")
        .select("id", { count: "exact", head: true })
        .eq("video_name", resolvedName),
      user?.id
        ? supabase
            .from("broadcast_likes")
            .select("id")
            .eq("video_name", resolvedName)
            .eq("user_id", user.id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from("broadcast_comments")
        .select("id, user_id, username, handle, content, is_edited, created_at, updated_at")
        .eq("video_name", resolvedName)
        .order("created_at", { ascending: false }),
      supabase
        .from("broadcast_shares")
        .select("id", { count: "exact", head: true })
        .eq("video_name", resolvedName),
      supabase
        .from("broadcast_views")
        .select("id", { count: "exact", head: true })
        .eq("video_name", resolvedName),
    ]);

    if (
      !likesRes.error &&
      !commentsRes.error &&
      !sharesRes.error &&
      !viewsRes.error
    ) {
      return {
        video_id: videoId,
        video_name: resolvedName,
        likes_count: likesRes.count ?? 0,
        has_liked: Boolean(userLikeRes?.data),
        has_disliked: false,
        shares_count: sharesRes.count ?? 0,
        views_count: viewsRes.count ?? 0,
        comments: (commentsRes.data || []).map(mapCommentRow),
      };
    }
  } catch (err) {
    console.warn("Supabase interactions fetch fallback:", err);
  }

  // Offline / fallback cache
  const localComments = JSON.parse(localStorage.getItem(`${LS_COMMENTS_PREFIX}${videoId}`) || "[]");
  const localLiked = localStorage.getItem(`${LS_LIKES_PREFIX}${videoId}`) === "true";
  const localShares = parseInt(localStorage.getItem(`${LS_SHARES_PREFIX}${videoId}`) || "0", 10) || 0;
  const localViews = parseInt(localStorage.getItem(`${LS_VIEWS_PREFIX}${videoId}`) || "0", 10) || 0;

  return {
    video_id: videoId,
    video_name: resolvedName,
    likes_count: localLiked ? 1 : 0,
    has_liked: localLiked,
    has_disliked: false,
    shares_count: localShares,
    views_count: localViews,
    comments: localComments,
  };
}

/**
 * Toggle Like for a broadcast video directly in Supabase `broadcast_likes`
 */
export async function toggleBroadcastLike(videoId, videoName, user, isLiked) {
  const resolvedName = videoName || `${videoId}.mp4`;
  const { username } = getUserDisplay(user);

  localStorage.setItem(`${LS_LIKES_PREFIX}${videoId}`, String(isLiked));

  if (user?.id) {
    try {
      if (isLiked) {
        const { error } = await supabase.from("broadcast_likes").upsert(
          {
            video_id: videoId,
            video_name: resolvedName,
            user_id: user.id,
            username,
          },
          { onConflict: "video_name,user_id" }
        );
        if (error) console.warn("Supabase broadcast_likes upsert warning:", error);
      } else {
        const { error } = await supabase
          .from("broadcast_likes")
          .delete()
          .eq("video_name", resolvedName)
          .eq("user_id", user.id);
        if (error) console.warn("Supabase broadcast_likes delete warning:", error);
      }

      const { count } = await supabase
        .from("broadcast_likes")
        .select("id", { count: "exact", head: true })
        .eq("video_name", resolvedName);

      return { success: true, has_liked: isLiked, likes_count: count ?? 0 };
    } catch (err) {
      console.warn("Supabase like toggle failed:", err);
    }
  }

  return { success: true, has_liked: isLiked };
}

/**
 * Add a new comment directly in Supabase `broadcast_comments`
 */
export async function postBroadcastComment(videoId, videoName, user, content) {
  const resolvedName = videoName || `${videoId}.mp4`;
  const trimmed = content.trim();
  const { username, handle } = getUserDisplay(user);

  if (user?.id && trimmed) {
    try {
      const { data, error } = await supabase
        .from("broadcast_comments")
        .insert({
          video_id: videoId,
          video_name: resolvedName,
          user_id: user.id,
          username,
          handle,
          content: trimmed,
        })
        .select("id, user_id, username, handle, content, is_edited, created_at, updated_at")
        .single();

      if (!error && data) {
        return mapCommentRow(data);
      }
      if (error) console.warn("Supabase broadcast_comments insert warning:", error);
    } catch (err) {
      console.warn("Supabase comment insert failed:", err);
    }
  }

  const tempComment = {
    id: `c_${Date.now()}`,
    user_id: user?.id || "guest",
    author: username,
    handle,
    content: trimmed,
    timeAgo: "Just now",
    created_at: new Date().toISOString(),
    is_edited: false,
    likes: 0,
    liked_users: [],
  };

  const existing = JSON.parse(localStorage.getItem(`${LS_COMMENTS_PREFIX}${videoId}`) || "[]");
  localStorage.setItem(`${LS_COMMENTS_PREFIX}${videoId}`, JSON.stringify([tempComment, ...existing]));
  return tempComment;
}

/**
 * Edit an existing comment directly in Supabase `broadcast_comments`
 */
export async function editBroadcastComment(videoId, videoName, user, commentId, newContent) {
  const trimmed = newContent.trim();

  if (user?.id && trimmed) {
    try {
      const { error } = await supabase
        .from("broadcast_comments")
        .update({
          content: trimmed,
          is_edited: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", commentId)
        .eq("user_id", user.id);

      if (!error) return { success: true };
      console.warn("Supabase broadcast_comments update warning:", error);
    } catch (err) {
      console.warn("Supabase comment edit failed:", err);
    }
  }

  const existing = JSON.parse(localStorage.getItem(`${LS_COMMENTS_PREFIX}${videoId}`) || "[]");
  const updated = existing.map((c) =>
    c.id === commentId
      ? { ...c, content: trimmed, is_edited: true, updated_at: new Date().toISOString() }
      : c
  );
  localStorage.setItem(`${LS_COMMENTS_PREFIX}${videoId}`, JSON.stringify(updated));

  return { success: true };
}

/**
 * Record a Share directly in Supabase `broadcast_shares`
 */
export async function recordBroadcastShare(videoId, videoName, user) {
  const resolvedName = videoName || `${videoId}.mp4`;
  const nextLocalShares =
    (parseInt(localStorage.getItem(`${LS_SHARES_PREFIX}${videoId}`) || "0", 10) || 0) + 1;
  localStorage.setItem(`${LS_SHARES_PREFIX}${videoId}`, String(nextLocalShares));

  try {
    const { error } = await supabase.from("broadcast_shares").insert({
      video_id: videoId,
      video_name: resolvedName,
      user_id: user?.id || null,
    });

    if (!error) {
      const { count } = await supabase
        .from("broadcast_shares")
        .select("id", { count: "exact", head: true })
        .eq("video_name", resolvedName);
      return { success: true, shares_count: count ?? nextLocalShares };
    }
  } catch (err) {
    console.warn("Supabase share insert failed:", err);
  }

  return { success: true, shares_count: nextLocalShares };
}

/**
 * Record a Video View directly in Supabase `broadcast_views`
 */
export async function recordBroadcastView(videoId, videoName, user) {
  const resolvedName = videoName || `${videoId}.mp4`;
  const nextLocalViews =
    (parseInt(localStorage.getItem(`${LS_VIEWS_PREFIX}${videoId}`) || "0", 10) || 0) + 1;
  localStorage.setItem(`${LS_VIEWS_PREFIX}${videoId}`, String(nextLocalViews));

  try {
    const { error } = await supabase.from("broadcast_views").insert({
      video_id: videoId,
      video_name: resolvedName,
      user_id: user?.id || null,
    });

    if (!error) {
      const { count } = await supabase
        .from("broadcast_views")
        .select("id", { count: "exact", head: true })
        .eq("video_name", resolvedName);
      return { success: true, views_count: count ?? nextLocalViews };
    }
  } catch (err) {
    console.warn("Supabase view insert failed:", err);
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
    video_name: videoName,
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

  if (savedBroadcasts.length === 0) {
    try {
      savedBroadcasts = JSON.parse(localStorage.getItem(LS_SAVED_KEY) || "[]");
    } catch (e) {
      savedBroadcasts = [];
    }
  }

  return savedBroadcasts;
}
