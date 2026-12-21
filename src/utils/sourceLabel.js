/**
 * Never display raw http(s):// RSS or article URLs as visible source text in the UI.
 */
export function formatSourceLabel(rawSource) {
  const s = String(rawSource || "").trim();
  if (!s) return "Source";
  if (/^https?:\/\//i.test(s) || s.includes("://")) {
    return "Source";
  }
  return s;
}
