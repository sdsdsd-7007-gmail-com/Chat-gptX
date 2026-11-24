const DEFAULT_STAC_ENDPOINT = "https://stac.dataspace.copernicus.eu/v1/";
const CANDIDATE_STAC_ENDPOINT = "https://stac.opensearch.dataspace.copernicus.eu/v1/";

function assertHttpsEndpoint(endpoint) {
  let parsed;
  try { parsed = new URL(endpoint); } catch { throw new TypeError("endpoint must be a valid URL"); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    throw new TypeError("endpoint must use HTTPS and must not contain embedded credentials");
  }
  return parsed;
}

function validateQuery(query) {
  if (!query || typeof query !== "object" || Array.isArray(query)) throw new TypeError("query must be an object");
  if (!Array.isArray(query.collections) || query.collections.length === 0 ||
      !query.collections.every((value) => typeof value === "string" && value.trim().length > 0)) {
    throw new TypeError("query.collections must contain at least one non-empty collection");
  }
  if (query.bbox !== undefined) {
    if (!Array.isArray(query.bbox) || query.bbox.length !== 4 ||
        !query.bbox.every((value) => typeof value === "number" && Number.isFinite(value))) {
      throw new TypeError("query.bbox must contain four finite numbers");
    }
    if (query.bbox[0] > query.bbox[2] || query.bbox[1] > query.bbox[3]) {
      throw new RangeError("query.bbox minimum coordinates must not exceed maximum coordinates");
    }
    if (query.bbox[0] < -180 || query.bbox[2] > 180 || query.bbox[1] < -90 || query.bbox[3] > 90) {
      throw new RangeError("query.bbox coordinates must be within WGS84 longitude/latitude bounds");
    }
  }
  if (query.datetime !== undefined && (typeof query.datetime !== "string" || query.datetime.trim() === "")) {
    throw new TypeError("query.datetime must be a non-empty STAC datetime interval");
  }
  if (query.limit !== undefined && (!Number.isInteger(query.limit) || query.limit < 1 || query.limit > 1000)) {
    throw new RangeError("query.limit must be an integer between 1 and 1000");
  }
}

// Resolve relative pagination links against the page that emitted them.
function validateNextLink(link, currentUrl) {
  if (!link || typeof link.href !== "string") throw new TypeError("STAC next link must contain href");
  const current = new URL(currentUrl);
  const url = new URL(link.href, current);
  if (url.protocol !== "https:" || url.origin !== current.origin || url.username || url.password) {
    throw new Error("refusing unsafe or cross-origin STAC pagination link");
  }
  const method = String(link.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "POST") throw new Error("unsupported STAC pagination method");
  return { url, method, body: method === "POST" ? (link.body ?? null) : null };
}

/**
 * Read-only STAC discovery adapter. It never downloads imagery or stores credentials.
 * Pagination is bounded and restricted to the configured endpoint origin.
 * Distributed rate limiting must be enforced by the caller's shared scheduler.
 */
export async function searchStacItems({
  endpoint = DEFAULT_STAC_ENDPOINT,
  query,
  fetchImpl = globalThis.fetch,
  maxPages = 5
} = {}) {
  const base = assertHttpsEndpoint(endpoint);
  validateQuery(query);
  if (typeof fetchImpl !== "function") throw new TypeError("fetchImpl must be a function");
  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 100) {
    throw new RangeError("maxPages must be an integer between 1 and 100");
  }

  const searchUrl = new URL("search", base);
  let request = { url: searchUrl, method: "POST", body: query };
  const visited = new Set();
  const items = [];
  let pagesFetched = 0;
  let hasMore = false;

  while (request && pagesFetched < maxPages) {
    const key = request.method + ":" + request.url.href;
    if (visited.has(key)) throw new Error("STAC pagination cycle detected");
    visited.add(key);

    const response = await fetchImpl(request.url.href, {
      method: request.method,
      headers: { Accept: "application/geo+json, application/json", ...(request.method === "POST" ? { "Content-Type": "application/json" } : {}) },
      ...(request.method === "POST" ? { body: JSON.stringify(request.body ?? query) } : {})
    });
    if (!response || response.ok !== true) {
      const status = response && Number.isInteger(response.status) ? response.status : "unknown";
      const retryAfter = response?.headers?.get?.("retry-after");
      throw new Error("STAC search request failed with HTTP status " + status +
        (retryAfter ? " (Retry-After: " + retryAfter + ")" : ""));
    }

    const page = await response.json();
    if (!page || !Array.isArray(page.features) || !Array.isArray(page.links)) {
      throw new TypeError("STAC response must contain features and links arrays");
    }
    items.push(...page.features);
    pagesFetched += 1;

    const next = page.links.find((link) => link && link.rel === "next");
    if (!next) {
      request = null;
      hasMore = false;
    } else {
      hasMore = true;
      const safeNext = validateNextLink(next, request.url.href);
      request = { url: safeNext.url, method: safeNext.method, body: safeNext.body ?? query };
    }
  }

  return {
    items,
    pagesFetched,
    truncated: hasMore && request !== null,
    sourceEndpoint: base.href,
    retrievedAtUtc: new Date().toISOString()
  };
}

export { DEFAULT_STAC_ENDPOINT, CANDIDATE_STAC_ENDPOINT };
