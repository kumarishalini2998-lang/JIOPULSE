/**
 * Helper to safely parse the returnTo URL parameter.
 */
export function safeReturnTo() {
  const params = new URLSearchParams(window.location.search);
  const returnTo = params.get("returnTo") || params.get("from_url") || "/";
  // Only allow same-origin HTTP(S) URLs. A custom scheme can have a matching
  // opaque origin ("null") in some contexts but must never become a redirect.
  try {
    const url = new URL(returnTo, window.location.origin);
    if (["http:", "https:"].includes(url.protocol) && url.origin === window.location.origin &&
        !/^\/\//.test(returnTo) && !/^[\s\p{Cc}]*\\/u.test(returnTo)) {
      return url.pathname + url.search;
    }
  } catch {
    // Invalid URL, fall back to default
  }
  return "/";
}

export function currentUrl() {
  return window.location.href;
}
