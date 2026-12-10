// GET /api/export — downloads the whole SCBA log as one spreadsheet file
// (.xlsx) with three tabs: Checks, Packs, Cylinders. Opens directly in Google Sheets.
// No dependencies: builds a minimal Office Open XML workbook with Node's built-in zlib.
const zlib = require("zlib");
const { loadState } = require("./_store");

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtDate(v) {
  if (!v) return "";
  const m = /^(\d{4})-(\d{2})$/.exec(String(v));
  if (m) return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][Number(m[2]) - 1] + " " + m[1];
  return String(v);
}

function fmtStatus(v) {
  if (v === "ok") return "OK";
  if (v === "issue") return "Issue";
  if (v === "na") return "N/A";
  return v ? String(v) : "";
}

// Build one sheet's XML. Rows are arrays of values (string/number/null).
// All values go through shared strings so text is safe.
function buildSheet(rows, strings, stringIndex) {
  const xmlRows = rows
    .map((row, r) => {
      const cells = row
        .map((val, c) => {
          const ref = colLetter(c) + (r + 1);
          if (val === null || val === undefined || val === "") return `<c r="${ref}"/>`;
          if (typeof val === "number") return `<c r="${ref}" t="n"><v>${val}</v></c>`;
          const s = String(val);
          if (!stringIndex.has(s)) {
            stringIndex.set(s, strings.length);
            strings.push(s);
          }
          return `<c r="${ref}" t="s"><v>${stringIndex.get(s)}</v></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${xmlRows}</sheetData></worksheet>`;
}

function colLetter(i) {
  let s = "";
  i += 1;
  while (i > 0) {
    const m = (i - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    i = Math.floor((i - 1) / 26);
  }
  return s;
}

function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// Minimal ZIP writer (stored + deflated entries, no data descriptors).
function zip(files) {
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, "utf8");
    const raw = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data, "utf8");
    const deflated = zlib.deflateRawSync(raw);
    const crc = crc32(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 filenames
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(deflated.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    chunks.push(local, name, deflated);
    const cent = Buffer.alloc(46);
    cent.writeUInt32LE(0x02014b50, 0);
    cent.writeUInt16LE(20, 4);
    cent.writeUInt16LE(20, 6);
    cent.writeUInt16LE(0x0800, 8);
    cent.writeUInt16LE(8, 10);
    cent.writeUInt16LE(0, 12);
    cent.writeUInt16LE(0, 14);
    cent.writeUInt32LE(crc, 16);
    cent.writeUInt32LE(deflated.length, 20);
    cent.writeUInt32LE(raw.length, 24);
    cent.writeUInt16LE(name.length, 28);
    cent.writeUInt16LE(0, 30);
    cent.writeUInt16LE(0, 32);
    cent.writeUInt16LE(0, 34);
    cent.writeUInt16LE(0, 36);
    cent.writeUInt32LE(0, 38);
    cent.writeUInt32LE(offset, 42);
    central.push(cent, name);
    offset += local.length + name.length + deflated.length;
  }
  const centralSize = central.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...chunks, ...central, end]);
}

function buildXlsx(sheets) {
  const strings = [];
  const stringIndex = new Map();
  const sheetFiles = sheets.map((sheet, i) => ({
    name: `xl/worksheets/sheet${i + 1}.xml`,
    data: buildSheet(sheet.rows, strings, stringIndex),
  }));
  const sharedStrings =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${strings.length}" uniqueCount="${strings.length}">` +
    strings.map((s) => `<si><t xml:space="preserve">${esc(s)}</t></si>`).join("") +
    `</sst>`;
  const workbook =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>` +
    sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("") +
    `</sheets></workbook>`;
  const rels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("") +
    `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`;
  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("") +
    `<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>`;
  const rootRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  return zip([
    { name: "[Content_Types].xml", data: contentTypes },
    { name: "_rels/.rels", data: rootRels },
    { name: "xl/workbook.xml", data: workbook },
    { name: "xl/_rels/workbook.xml.rels", data: rels },
    { name: "xl/sharedStrings.xml", data: sharedStrings },
    ...sheetFiles,
  ]);
}

module.exports = async (req, res) => {
  if ((req.method || "GET") !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  try {
    const state = await loadState();
    const checks = [...state.checks].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const PACK_IDS = ["4-1","4-2","4-3","4-4","4-5","5-1","5-2","5-3","5-4","5-5","6-1","6-2","6-3","6-4","6-5","C-1","C-2","C-3","TR-1","TR-2","TR-3","TR-4","TR-5"];
    const packs = Object.values(state.packDetails).sort((a, b) => {
      const pa = String(a.packNumber).split("-").map(Number);
      const pb = String(b.packNumber).split("-").map(Number);
      return pa[0] - pb[0] || pa[1] - pb[1];
    });
    const cylinders = Object.values(state.cylinders).sort((a, b) =>
      a.cylinderNumber.localeCompare(b.cylinderNumber, undefined, { numeric: true }),
    );
    const latestByPack = new Map();
    for (const c of checks) {
      if (c.packNumber !== null && c.packNumber !== undefined && !latestByPack.has(c.packNumber))
        latestByPack.set(c.packNumber, c);
    }

    const checksRows = [
      ["ID", "Member name", "Date", "Equipment", "Pack", "Cylinder number", "Pressure (psi)", "Hydro date", "Flow check due date",
       "Regulator & air flow", "PASS device", "Straps & harness", "Cylinder & valve", "Gauges / HUD", "Batteries",
       "Deep scratches or markings",
       "Pass/Fail", "Notes"],
      ...checks.map((c) => [
        c.id, c.memberName, fmtDate(c.checkDate), c.equipmentId,
        c.packNumber === null || c.packNumber === undefined ? "" : c.packNumber,
        c.cylinderNumber || "",
        c.cylinderPressurePsi === null || c.cylinderPressurePsi === undefined ? "" : c.cylinderPressurePsi,
        fmtDate(c.hydroDate),
        fmtDate(c.flowCheckDate),
        fmtStatus(c.regulatorStatus), fmtStatus(c.passDeviceStatus), fmtStatus(c.strapsStatus),
        fmtStatus(c.cylinderValveStatus), fmtStatus(c.gaugesStatus), fmtStatus(c.batteriesStatus),
        fmtStatus(c.scratchesStatus),
        c.result === "pass" ? "Pass" : "Fail", c.notes || "",
      ]),
    ];

    const packRows = [
      ["Pack number", "Serial number", "Flow check due date", "Last check result", "Last checked by", "Last check date"],
      ...PACK_IDS.map((id) => {
        const d = packs.find((p) => String(p.packNumber) === id);
        const last = latestByPack.get(id);
        return [
          id,
          d ? d.serialNumber || "" : "",
          d && d.lastFlowCheckDate ? fmtDate(d.lastFlowCheckDate) : "",
          last ? (last.result === "pass" ? "Pass" : "Fail") : "",
          last ? last.memberName : "",
          last ? fmtDate(last.checkDate) : "",
        ];
      }),

    ];

    const cylRows = [
      ["Cylinder number", "Serial number", "Pressure (psi)", "Hydro date"],
      ...cylinders.map((c) => [
        c.cylinderNumber,
        c.serialNumber || "",
        c.pressurePsi === null || c.pressurePsi === undefined ? "" : c.pressurePsi,
        fmtDate(c.hydroDate),
      ]),
    ];

    const xlsx = buildXlsx([
      { name: "Checks", rows: checksRows },
      { name: "Packs", rows: packRows },
      { name: "Cylinders", rows: cylRows },
    ]);
    const today = new Date().toISOString().slice(0, 10);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="scba-checks-export-${today}.xlsx"`,
    );
    res.status(200).send(xlsx);
  } catch (err) {
    res.status(500).json({ error: err && err.message ? err.message : "Export failed" });
  }
};
