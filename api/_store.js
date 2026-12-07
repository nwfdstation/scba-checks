// Shared state loader for the SCBA app API routes.
// Storage: Vercel Blob (public store "scba-checks-data"), see api/data.js.
// DATA_FILE (local dev only) uses a local JSON file instead of Blob.
// Load via the Blob list API, not a guessed public URL: put() returns a
// URL that can include a random suffix / store prefix, so the only
// reliable way back to the current scba-data.json is to list blobs
// with that pathname and fetch the returned URL.
const fs = require("fs");

const DEFAULT_BLOB_URL =
  "https://store_HP1vUR2Cvkfoa7dx.public.blob.vercel-storage.com/scba-data.json";

function emptyState() {
  return { checks: [], packDetails: {}, cylinders: {} };
}

function normalize(data) {
  return {
    checks: Array.isArray(data.checks) ? data.checks : [],
    packDetails: data.packDetails || {},
    cylinders: data.cylinders || {},
  };
}

async function loadState() {
  if (process.env.DATA_FILE) {
    try {
      return JSON.parse(fs.readFileSync(process.env.DATA_FILE, "utf8"));
    } catch {
      return emptyState();
    }
  }
  const urls = [];
  // 1) List blobs with this pathname via the official SDK - this is
  // the authoritative location, whatever suffix the upload used.
  try {
    const { list } = require("@vercel/blob");
    const { blobs } = await list({ prefix: "scba-data.json" });
    for (const b of blobs || []) {
      if (b.pathname === "scba-data.json" && b.url) urls.push(b.url);
    }
  } catch (e) {
    // Fall through to the deterministic URL below.
  }
  // 2) Deterministic store URL, and an explicit override if set.
  if (process.env.BLOB_DATA_URL) urls.unshift(process.env.BLOB_DATA_URL);
  urls.push(DEFAULT_BLOB_URL);
  for (const url of urls) {
    try {
      // Cache-bust: the Blob CDN can serve a stale copy for minutes
      // after a put(), which made sequential writes clobber each other.
      const bust = url + (url.includes("?") ? "&" : "?") + "t=" + Date.now();
      const res = await fetch(bust, { cache: "no-store" });
      if (!res.ok) continue;
      const data = await res.json();
      return normalize(data);
    } catch {
      continue;
    }
  }
  return emptyState();
}

module.exports = { loadState, emptyState };
