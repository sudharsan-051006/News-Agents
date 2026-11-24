/**
 * API Client for Elinity News Trends & Fiction Engine.
 * Connects securely to the FastAPI backend with Supabase auth token propagation.
 */

import { supabase } from "../supabaseClient";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

async function getHeaders() {
  const headers = {
    "Content-Type": "application/json",
  };
  try {
    const { data } = await supabase.auth.getSession();
    if (data?.session?.access_token) {
      headers["Authorization"] = `Bearer ${data.session.access_token}`;
    }
  } catch (err) {
    console.debug("No active Supabase session or running in unauthenticated mode:", err);
  }
  return headers;
}

async function request(endpoint, options = {}) {
  const headers = await getHeaders();
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      ...headers,
      ...options.headers,
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    let detail = errText;
    try {
      const parsed = JSON.parse(errText);
      detail = parsed.detail || errText;
    } catch {
      // Keep raw text
    }
    throw new Error(detail || `Request failed with status ${res.status}`);
  }

  return res.json();
}

// =====================================================================
// Trends Proxy
// =====================================================================

export async function getTrends(limit = 60) {
  return request(`/trends?limit=${limit}`);
}

export async function refreshTrends() {
  return request("/trends/refresh", {
    method: "POST",
  });
}

// =====================================================================
// Events
// =====================================================================

export async function getEvents(limit = 50, offset = 0) {
  return request(`/fiction/events?limit=${limit}&offset=${offset}`);
}

export async function getEventById(eventId) {
  return request(`/fiction/events/${eventId}`);
}

// =====================================================================
// Clusters
// =====================================================================

export async function getClusters(limit = 20, offset = 0) {
  return request(`/fiction/clusters?limit=${limit}&offset=${offset}`);
}

export async function getClusterById(clusterId) {
  return request(`/fiction/clusters/${clusterId}`);
}

// =====================================================================
// Pipeline Generation & Job Tracking
// =====================================================================

export async function triggerGeneration(payload = { days: 7, max_clusters: 2, auto_architect_story: true }) {
  return request("/fiction/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getJobStatus(jobId) {
  return request(`/fiction/jobs/${jobId}`);
}

// =====================================================================
// Scenarios
// =====================================================================

export async function getScenarios(clusterId = null, status = null, limit = 50) {
  const params = new URLSearchParams({ limit });
  if (clusterId) params.append("cluster_id", clusterId);
  if (status) params.append("status", status);
  return request(`/fiction/scenarios?${params.toString()}`);
}

export async function getScenarioById(scenarioId) {
  return request(`/fiction/scenarios/${scenarioId}`);
}

export async function selectScenario(scenarioId) {
  return request(`/fiction/scenarios/${scenarioId}/select`, {
    method: "POST",
  });
}

// =====================================================================
// Stories & Chapters
// =====================================================================

export async function getStories(limit = 50, offset = 0) {
  return request(`/fiction/stories?limit=${limit}&offset=${offset}`);
}

export async function getStoryById(storyId) {
  return request(`/fiction/stories/${storyId}`);
}

export async function generateChapter(storyId, chapterNumber) {
  return request(`/fiction/stories/${storyId}/chapters/generate`, {
    method: "POST",
    body: JSON.stringify({ chapter_number: chapterNumber }),
  });
}

export async function regenerateChapter(chapterId) {
  return request(`/fiction/chapters/${chapterId}/regenerate`, {
    method: "POST",
  });
}

export async function getStoryContinuity(storyId) {
  return request(`/fiction/stories/${storyId}/continuity`);
}

// =====================================================================
// Evaluation & QA Framework APIs
// =====================================================================

export async function getEvaluationDatasets() {
  return request("/fiction/evaluation/datasets");
}

export async function createEvaluationDataset(data) {
  return request("/fiction/evaluation/datasets", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function getEvaluationDatasetById(id) {
  return request(`/fiction/evaluation/datasets/${id}`);
}

export async function seedPilotEvaluationDataset(id) {
  return request(`/fiction/evaluation/datasets/${id}/seed-pilot`, {
    method: "POST",
  });
}

export async function exportEvaluationDataset(id) {
  return request(`/fiction/evaluation/datasets/${id}/export`);
}

export async function submitEvaluationAnnotation(datasetId, caseId, data) {
  return request(`/fiction/evaluation/datasets/${datasetId}/cases/${caseId}/annotations`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function triggerEvaluationRun(data = { run_type: "FULL" }) {
  return request("/fiction/evaluation/run", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function getEvaluationRuns(limit = 50) {
  return request(`/fiction/evaluation/runs?limit=${limit}`);
}

export async function getEvaluationRunById(id) {
  return request(`/fiction/evaluation/runs/${id}`);
}

export async function getEvaluationRunMetrics(id) {
  return request(`/fiction/evaluation/runs/${id}/metrics`);
}

export async function getEvaluationRunReports(id) {
  return request(`/fiction/evaluation/runs/${id}/reports`);
}

export async function runEvaluationBenchmark(runId, datasetId = null) {
  return request("/fiction/evaluation/benchmark", {
    method: "POST",
    body: JSON.stringify({ run_id: runId, dataset_id: datasetId }),
  });
}

export async function runEvaluationAblation(datasetId = null) {
  return request("/fiction/evaluation/ablation", {
    method: "POST",
    body: JSON.stringify({ dataset_id: datasetId }),
  });
}

export async function getEvaluationComparisons(runId = null) {
  const url = runId ? `/fiction/evaluation/comparisons?run_id=${runId}` : "/fiction/evaluation/comparisons";
  return request(url);
}

export async function submitEvaluationReview(data) {
  return request("/fiction/evaluation/reviews", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function getEvaluationReviews(runId = null) {
  const url = runId ? `/fiction/evaluation/reviews?run_id=${runId}` : "/fiction/evaluation/reviews";
  return request(url);
}
