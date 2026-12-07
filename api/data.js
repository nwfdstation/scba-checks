// SCBA and Equipment Checks — data API.
// Storage: Vercel Blob (public store "scba-checks-data").
//  - BLOB_READ_WRITE_TOKEN is auto-injected when the Blob store is linked to the Vercel project.
//  - BLOB_DATA_URL overrides the public blob URL (default is the deterministic public URL
//    for this store: https://store_HP1vUR2Cvkfoa7dx.public.blob.vercel-storage.com/scba-data.json)
//  - DATA_FILE (local dev only) uses a local JSON file instead of Blob.
// State shape: { checks: [], packDetails: { "7": {packNumber, serialNumber, lastFlowCheckDate} },
//                cylinders: { "CYL-1": {cylinderNumber, pressurePsi, hydroDate} } }
const fs = require("fs");
const path = require("path");

const BLOB_PATH = "scba-data.json";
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

async function saveState(state) {
  const body = JSON.stringify(state);
  if (process.env.DATA_FILE) {
    fs.writeFileSync(process.env.DATA_FILE, body);
    return;
  }
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error("BLOB_READ_WRITE_TOKEN is not configured");
  const res = await fetch(`https://blob.vercel-storage.com/${BLOB_PATH}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "x-api-version": "7",
      "x-add-random-suffix": "0",
      "x-content-type": "application/json",
    },
    body,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Blob save failed (${res.status}): ${text.slice(0, 200)}`);
  }
}

function bad(res, status, message) {
  res.status(status).json({ error: message });
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const state = await loadState();
    const method = req.method || "GET";

    if (method === "GET") {
      const action = req.query.action || "list";
      if (action === "list" || action === "listChecks") {
        const checks = [...state.checks].sort(
          (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
        );
        return res.status(200).json({
          checks,
          packs: Object.values(state.packDetails).sort(
            (a, b) => a.packNumber - b.packNumber,
          ),
          cylinders: Object.values(state.cylinders).sort((a, b) =>
            a.cylinderNumber.localeCompare(b.cylinderNumber, undefined, {
              numeric: true,
            }),
          ),
        });
      }
      if (action === "listPackDetails") {
        return res.status(200).json({
          packs: Object.values(state.packDetails).sort(
            (a, b) => a.packNumber - b.packNumber,
          ),
        });
      }
      if (action === "listCylinders") {
        return res.status(200).json({
          cylinders: Object.values(state.cylinders).sort((a, b) =>
            a.cylinderNumber.localeCompare(b.cylinderNumber, undefined, {
              numeric: true,
            }),
          ),
        });
      }
      return bad(res, 400, "Unknown action");
    }

    if (method !== "POST") return bad(res, 405, "Method not allowed");

    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const action = body.action;

    if (action === "createcheck") {
      const items = ["regulatorStatus", "passDeviceStatus", "strapsStatus", "cylinderValveStatus", "gaugesStatus"];
      if (!body.memberName || !String(body.memberName).trim()) return bad(res, 400, "Enter your name.");
      if (!body.checkDate) return bad(res, 400, "Enter the date of the check.");
      if (body.equipmentType === "scba" && (body.packNumber === null || body.packNumber === undefined))
        return bad(res, 400, "Pick a pack number from 0 to 24.");
      if (body.equipmentType !== "scba" && !String(body.equipmentId || "").trim())
        return bad(res, 400, "Enter what equipment was checked.");
      if (body.equipmentType === "scba" && !String(body.cylinderNumber || "").trim())
        return bad(res, 400, "Enter the cylinder number.");
      const pressure = body.cylinderPressurePsi;
      if (body.equipmentType === "scba" && (pressure === null || pressure === undefined))
        return bad(res, 400, "Enter the cylinder pressure in psi.");
      if (pressure !== null && pressure !== undefined && (!Number.isInteger(pressure) || pressure < 0 || pressure > 10000))
        return bad(res, 400, "Enter the pressure as a whole number of psi.");
      if (items.some((k) => !body[k])) return bad(res, 400, "Mark every checklist item OK, Issue, or N/A.");
      if (!body.result) return bad(res, 400, "Mark the pack PASS or FAIL.");
      const hasIssue = items.some((k) => body[k] === "issue");
      if ((body.result === "fail" || hasIssue) && !String(body.notes || "").trim())
        return bad(res, 400, "Describe the issue in the notes.");
      const id = state.checks.reduce((m, c) => Math.max(m, c.id || 0), 0) + 1;
      const check = {
        id,
        memberName: String(body.memberName).trim(),
        checkDate: body.checkDate,
        equipmentType: body.equipmentType || "scba",
        packNumber: body.equipmentType === "scba" ? body.packNumber : null,
        equipmentId:
          body.equipmentType === "scba"
            ? `Pack ${body.packNumber}`
            : String(body.equipmentId).trim(),
        cylinderPressurePsi: pressure === undefined ? null : pressure,
        cylinderNumber: String(body.cylinderNumber || "").trim(),
        regulatorStatus: body.regulatorStatus,
        passDeviceStatus: body.passDeviceStatus,
        strapsStatus: body.strapsStatus,
        cylinderValveStatus: body.cylinderValveStatus,
        gaugesStatus: body.gaugesStatus,
        result: body.result,
        notes: String(body.notes || "").trim(),
        createdAt: Date.now(),
      };
      state.checks.push(check);
      // Logging a pack check creates/updates that cylinder's pressure.
      if (check.cylinderNumber && check.cylinderPressurePsi !== null) {
        const key = check.cylinderNumber;
        const existing = state.cylinders[key] || {
          cylinderNumber: key,
          pressurePsi: null,
          hydroDate: null,
        };
        existing.pressurePsi = check.cylinderPressurePsi;
        state.cylinders[key] = existing;
      }
      await saveState(state);
      return res.status(200).json({ check });
    }

    if (action === "deletecheck") {
      state.checks = state.checks.filter((c) => c.id !== body.id);
      await saveState(state);
      return res.status(200).json({ ok: true });
    }

    if (action === "updatepackdetails") {
      const n = Number(body.packNumber);
      if (!Number.isInteger(n) || n < 0 || n > 24) return bad(res, 400, "Pack number must be 0 to 24.");
      state.packDetails[String(n)] = {
        packNumber: n,
        serialNumber: String(body.serialNumber || "").trim(),
        lastFlowCheckDate: body.lastFlowCheckDate || null,
      };
      await saveState(state);
      return res.status(200).json({ pack: state.packDetails[String(n)] });
    }

    if (action === "upsertcylinder") {
      if (!String(body.cylinderNumber || "").trim()) return bad(res, 400, "Enter the cylinder number.");
      const key = String(body.cylinderNumber).trim();
      state.cylinders[key] = {
        cylinderNumber: key,
        pressurePsi: body.pressurePsi === undefined ? null : body.pressurePsi,
        hydroDate: body.hydroDate || null,
      };
      await saveState(state);
      return res.status(200).json({ cylinder: state.cylinders[key] });
    }

    if (action === "deletecylinder") {
      delete state.cylinders[String(body.cylinderNumber)];
      await saveState(state);
      return res.status(200).json({ ok: true });
    }

    return bad(res, 400, "Unknown action");
  } catch (err) {
    return bad(res, 500, err && err.message ? err.message : "Server error");
  }
};
