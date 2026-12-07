// Shared state loader for the SCBA app API routes.
// Storage: Vercel Blob (public store "scba-checks-data"), see api/data.js.
// DATA_FILE (local dev only) uses a local JSON file instead of Blob.
const fs = require("fs");

const DEFAULT_BLOB_URL =
  "https://store_HP1vUR2Cvkfoa7dx.public.blob.vercel-storage.com/scba-data.json";

function emptyState() {
  return { checks: [], packDetails: {}, cylinders: {} };
}

async function loadState() {
  if (process.env.DATA_FILE) {
    try {
      return JSON.parse(fs.readFileSync(process.env.DATA_FILE, "utf8"));
    } catch {
      return emptyState();
    }
  }
  const url = process.env.BLOB_DATA_URL || DEFAULT_BLOB_URL;
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return emptyState();
    const data = await res.json();
    return {
      checks: Array.isArray(data.checks) ? data.checks : [],
      packDetails: data.packDetails || {},
      cylinders: data.cylinders || {},
    };
  } catch {
    return emptyState();
  }
}

module.exports = { loadState, emptyState };
