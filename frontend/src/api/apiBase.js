/** Browser requests use the current origin; Vite/reverse proxies forward /api. */
const configured = import.meta.env.VITE_API_URL?.trim();
// An override is useful when the API is hosted separately. It must include /api/v1.
// Speed probes still call same-origin /api/net, so production must proxy those too.
export const API_BASE = configured ? configured.replace(/\/+$/, "") : "/api/v1";
