import test from "node:test";
import assert from "node:assert/strict";
import { searchStacItems, DEFAULT_STAC_ENDPOINT, CANDIDATE_STAC_ENDPOINT } from "../src/providers/stac-search.mjs";

const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get() { return null; } },
  async json() { return body; }
});

test("uses the configured HTTPS STAC endpoint and POST search body", async () => {
  let captured;
  const result = await searchStacItems({
    query: { collections: ["sentinel-2-l2a"], bbox: [29, -2, 36, 5], limit: 10 },
    fetchImpl: async (url, options) => {
      captured = { url, options };
      return response({ type: "FeatureCollection", features: [{ id: "scene-1" }], links: [] });
    }
  });
  assert.equal(captured.url, new URL("search", DEFAULT_STAC_ENDPOINT).href);
  assert.equal(captured.options.method, "POST");
  assert.deepEqual(JSON.parse(captured.options.body).collections, ["sentinel-2-l2a"]);
  assert.equal(result.items.length, 1);
  assert.equal(result.truncated, false);
});

test("resolves relative pagination links against the configured candidate endpoint", async () => {
  const urls = [];
  const result = await searchStacItems({
    endpoint: CANDIDATE_STAC_ENDPOINT,
    query: { collections: ["sentinel-2-l2a"] },
    fetchImpl: async (url) => {
      urls.push(url);
      if (urls.length === 1) return response({
        features: [{ id: "one" }],
        links: [{ rel: "next", href: "?page=2", method: "GET" }]
      });
      return response({ features: [{ id: "two" }], links: [] });
    }
  });
  assert.equal(urls.length, 2);
  assert.equal(new URL(urls[0]).origin, new URL(CANDIDATE_STAC_ENDPOINT).origin);
  assert.equal(new URL(urls[1]).origin, new URL(CANDIDATE_STAC_ENDPOINT).origin);
  assert.equal(new URL(urls[1]).searchParams.get("page"), "2");
  assert.deepEqual(result.items.map((item) => item.id), ["one", "two"]);
  assert.equal(result.sourceEndpoint, CANDIDATE_STAC_ENDPOINT);
});

test("follows same-origin absolute STAC next links within the page limit", async () => {
  let calls = 0;
  const result = await searchStacItems({
    query: { collections: ["sample"] },
    fetchImpl: async () => {
      calls += 1;
      if (calls === 1) return response({
        features: [{ id: "one" }],
        links: [{ rel: "next", href: "https://stac.dataspace.copernicus.eu/v1/search?token=page2", method: "GET" }]
      });
      return response({ features: [{ id: "two" }], links: [] });
    }
  });
  assert.equal(calls, 2);
  assert.deepEqual(result.items.map((item) => item.id), ["one", "two"]);
  assert.equal(result.pagesFetched, 2);
  assert.equal(result.truncated, false);
});

test("bounds pagination and reports truncation", async () => {
  const result = await searchStacItems({
    query: { collections: ["sample"] },
    maxPages: 1,
    fetchImpl: async () => response({
      features: [{ id: "one" }],
      links: [{ rel: "next", href: "https://stac.dataspace.copernicus.eu/v1/search?page=2" }]
    })
  });
  assert.equal(result.pagesFetched, 1);
  assert.equal(result.truncated, true);
});

test("rejects cross-origin pagination links", async () => {
  await assert.rejects(() => searchStacItems({
    query: { collections: ["sample"] },
    fetchImpl: async () => response({
      features: [],
      links: [{ rel: "next", href: "https://example.invalid/search?page=2" }]
    })
  }), /cross-origin/);
});

test("rejects insecure endpoints and invalid query geometry", async () => {
  await assert.rejects(() => searchStacItems({
    endpoint: "http://example.com/stac/",
    query: { collections: ["sample"] },
    fetchImpl: async () => response({ features: [], links: [] })
  }), /HTTPS/);
  await assert.rejects(() => searchStacItems({
    query: { collections: ["sample"], bbox: [10, 5, 1, 8] },
    fetchImpl: async () => response({ features: [], links: [] })
  }), /minimum coordinates/);
  await assert.rejects(() => searchStacItems({
    query: { collections: ["sample"], bbox: [181, -5, 190, 5] },
    fetchImpl: async () => response({ features: [], links: [] })
  }), /WGS84/);
});

test("rejects malformed responses and HTTP failures", async () => {
  await assert.rejects(() => searchStacItems({
    query: { collections: ["sample"] },
    fetchImpl: async () => response({ features: [] })
  }), /features and links arrays/);
  await assert.rejects(() => searchStacItems({
    query: { collections: ["sample"] },
    fetchImpl: async () => response({}, 503)
  }), /HTTP status 503/);
});
