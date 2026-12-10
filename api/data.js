// SCBA and Equipment Checks — data API.
// Storage: Vercel Blob (public store "scba-checks-data").
//  - BLOB_READ_WRITE_TOKEN is auto-injected when the Blob store is linked to the Vercel project.
//  - Saves and loads go through the official @vercel/blob SDK. The
//    earlier hand-rolled PUT (api version 7, guessed public URL) appeared
//    to succeed but the log never came back on the next read, so the
//    loader now finds the blob via list() instead of a guessed URL.
//  - DATA_FILE (local dev only) uses a local JSON file instead of Blob.
// State shape: { checks: [], packDetails: { "7": {packNumber, serialNumber, lastFlowCheckDate} },
//                cylinders: { "BTL 10": {cylinderNumber, pressurePsi, hydroDate, serialNumber} } }
const fs = require("fs");
const { loadState } = require("./_store");

const BLOB_PATH = "scba-data.json";
// Scott packs loaded from Shawn's photo list, Dec 9, 2026 — 15 packs,
// plus C-1, C-2 (no serials yet), C-3 (serial 11552134006147), and
// TR-1–TR-5 added Dec 9, 2026 with no serials yet.
// No placeholder slots yet; more packs will be added when Shawn sends them.
const PACK_IDS = ["4-1","4-2","4-3","4-4","4-5","5-1","5-2","5-3","5-4","5-5","6-1","6-2","6-3","6-4","6-5","C-1","C-2","C-3","TR-1","TR-2","TR-3","TR-4","TR-5"];
function sortPacks(a, b) {
  // Numeric packs (4-1 … 6-5) first in numeric order, then C-1, C-2,
  // then TR-1 … TR-5. Plain Number() on "C-1"/"TR-1" is NaN, so rank by prefix.
  const rank = (id) => {
    const s = String(id);
    if (/^\d/.test(s)) return [0, ...s.split("-").map(Number)];
    if (/^C-\d/.test(s)) return [1, Number(s.slice(2)) || 0];
    if (/^TR-\d/.test(s)) return [2, Number(s.slice(3)) || 0];
    return [3, 0];
  };
  const ra = rank(a.packNumber), rb = rank(b.packNumber);
  for (let i = 0; i < Math.max(ra.length, rb.length); i++) {
    const d = (ra[i] || 0) - (rb[i] || 0);
    if (d) return d;
  }
  return String(a.packNumber).localeCompare(String(b.packNumber));
}

async function saveState(state) {
  const body = JSON.stringify(state);
  if (process.env.DATA_FILE) {
    fs.writeFileSync(process.env.DATA_FILE, body);
    return;
  }
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error("BLOB_READ_WRITE_TOKEN is not configured");
  const { put } = require("@vercel/blob");
  await put(BLOB_PATH, body, {
    access: "public",
    addRandomSuffix: false,
    contentType: "application/json",
    cacheControlMaxAge: 0,
    token,
  });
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
          packs: Object.values(state.packDetails).sort(sortPacks),
          cylinders: Object.values(state.cylinders).sort((a, b) =>
            a.cylinderNumber.localeCompare(b.cylinderNumber, undefined, {
              numeric: true,
            }),
          ),
        });
      }
      if (action === "listPackDetails") {
        return res.status(200).json({
          packs: Object.values(state.packDetails).sort(sortPacks),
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
      const packItems = ["regulatorStatus", "passDeviceStatus", "strapsStatus", "cylinderValveStatus", "gaugesStatus", "batteriesStatus"];
      // Cylinder checks use only cylinder & valve + deep scratches/markings;
      // pack checks use all six pack items.
      const items = body.equipmentType === "cylinder"
        ? ["cylinderValveStatus", "scratchesStatus"]
        : packItems;
      if (!body.memberName || !String(body.memberName).trim()) return bad(res, 400, "Enter your name.");
      if (!body.checkDate) return bad(res, 400, "Enter the date of the check.");
      if (body.equipmentType === "scba" && !PACK_IDS.includes(String(body.packNumber)))
        return bad(res, 400, "Pick a pack.");
      if (body.equipmentType !== "scba" && body.equipmentType !== "cylinder" && !String(body.equipmentId || "").trim())
        return bad(res, 400, "Enter what equipment was checked.");
      if ((body.equipmentType === "scba" || body.equipmentType === "cylinder") && !String(body.cylinderNumber || "").trim())
        return bad(res, 400, "Enter the cylinder number.");
      const pressure = body.cylinderPressurePsi;
      if ((body.equipmentType === "scba" || body.equipmentType === "cylinder") && (pressure === null || pressure === undefined))
        return bad(res, 400, "Enter the cylinder pressure in psi.");
      if (pressure !== null && pressure !== undefined && (!Number.isInteger(pressure) || pressure < 0 || pressure > 10000))
        return bad(res, 400, "Enter the pressure as a whole number of psi.");
      if (items.some((k) => !body[k])) return bad(res, 400, "Mark every checklist item OK, Issue, or N/A.");
      if (!body.result) return bad(res, 400, "Mark PASS or FAIL.");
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
            : body.equipmentType === "cylinder"
              ? `Cylinder ${String(body.cylinderNumber).trim()}`
              : String(body.equipmentId).trim(),
        cylinderPressurePsi: pressure === undefined ? null : pressure,
        cylinderNumber: String(body.cylinderNumber || "").trim(),
        hydroDate: body.hydroDate || null,
        flowCheckDate: body.flowCheckDate || null,
        regulatorStatus: body.regulatorStatus || "na",
        passDeviceStatus: body.passDeviceStatus || "na",
        strapsStatus: body.strapsStatus || "na",
        cylinderValveStatus: body.cylinderValveStatus,
        gaugesStatus: body.gaugesStatus || "na",
        batteriesStatus: body.batteriesStatus || "na",
        scratchesStatus: body.scratchesStatus || "na",
        result: body.result,
        notes: String(body.notes || "").trim(),
        createdAt: Date.now(),
      };
      state.checks.push(check);
      // A pack check with a flow check date updates that pack's
      // Flow check due date (serial preserved, never cleared).
      if (check.equipmentType === "scba" && check.flowCheckDate) {
        const pk = String(check.packNumber);
        const existingPack = state.packDetails[pk] || {
          packNumber: check.packNumber,
          serialNumber: "",
          lastFlowCheckDate: null,
        };
        existingPack.lastFlowCheckDate = check.flowCheckDate;
        state.packDetails[pk] = existingPack;
      }
      // Logging a check creates/updates that cylinder's pressure (and hydro date, if given).
      // Existing cylinder records — number, serial, hydro date — are preserved, never cleared.
      if (check.cylinderNumber && check.cylinderPressurePsi !== null) {
        const key = check.cylinderNumber;
        const existing = state.cylinders[key] || {
          cylinderNumber: key,
          pressurePsi: null,
          hydroDate: null,
          serialNumber: null,
        };
        existing.pressurePsi = check.cylinderPressurePsi;
        if (check.hydroDate) existing.hydroDate = check.hydroDate;
        state.cylinders[key] = existing;
      } else if (check.cylinderNumber && check.hydroDate) {
        const key = check.cylinderNumber;
        const existing = state.cylinders[key] || {
          cylinderNumber: key,
          pressurePsi: null,
          hydroDate: null,
          serialNumber: null,
        };
        existing.hydroDate = check.hydroDate;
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
      const id = String(body.packNumber || "").trim();
      if (!PACK_IDS.includes(id)) return bad(res, 400, "Pick a pack.");
      state.packDetails[id] = {
        packNumber: id,
        serialNumber: String(body.serialNumber || "").trim(),
        lastFlowCheckDate: body.lastFlowCheckDate || null,
      };
      await saveState(state);
      return res.status(200).json({ pack: state.packDetails[id] });
    }

    if (action === "replacepacks") {
      // Load/replace the whole pack list in one save (avoids the Blob
      // last-writer-wins race of 15 back-to-back updates). Each entry is
      // {packNumber, serialNumber, lastFlowCheckDate}. An existing
      // flow-check date for a matching pack is preserved when the caller
      // leaves it blank. Old numeric packs (0-24) are dropped.
      if (!Array.isArray(body.packs)) return bad(res, 400, "Send a packs list.");
      const next = {};
      for (const entry of body.packs) {
        const id = String(entry.packNumber || "").trim();
        if (!PACK_IDS.includes(id)) return bad(res, 400, `Unknown pack: ${id}.`);
        const existing = state.packDetails[id] || {};
        next[id] = {
          packNumber: id,
          serialNumber: String(entry.serialNumber || "").trim(),
          lastFlowCheckDate: entry.lastFlowCheckDate || existing.lastFlowCheckDate || null,
        };
      }
      state.packDetails = next;
      await saveState(state);
      return res.status(200).json({ packs: Object.values(state.packDetails).sort(sortPacks) });
    }

    if (action === "upsertcylinder") {
      if (!String(body.cylinderNumber || "").trim()) return bad(res, 400, "Enter the cylinder number.");
      const key = String(body.cylinderNumber).trim();
      // Preserve existing values when a field is left blank — an edit must
      // never wipe a cylinder's serial number, pressure, or hydro date.
      const existing = state.cylinders[key] || {};
      const serial = String(body.serialNumber || "").trim();
      state.cylinders[key] = {
        cylinderNumber: key,
        pressurePsi: body.pressurePsi === undefined || body.pressurePsi === null
          ? (existing.pressurePsi === undefined ? null : existing.pressurePsi)
          : body.pressurePsi,
        hydroDate: body.hydroDate || existing.hydroDate || null,
        serialNumber: serial || existing.serialNumber || null,
      };
      await saveState(state);
      return res.status(200).json({ cylinder: state.cylinders[key] });
    }

    if (action === "clearcylinderfields") {
      // One-off cleanup: clear only the pressure and hydro date left on a
      // cylinder by a deleted test check. Serial number and cylinder number
      // are preserved, never cleared. The upsertcylinder action deliberately
      // cannot clear these fields (a blank edit preserves them), so this
      // explicit action is the only way to reset them to "not recorded".
      if (!String(body.cylinderNumber || "").trim()) return bad(res, 400, "Enter the cylinder number.");
      const key = String(body.cylinderNumber).trim();
      const existing = state.cylinders[key];
      if (!existing) return bad(res, 404, "Cylinder not found.");
      state.cylinders[key] = {
        cylinderNumber: key,
        pressurePsi: null,
        hydroDate: null,
        serialNumber: existing.serialNumber || null,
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
