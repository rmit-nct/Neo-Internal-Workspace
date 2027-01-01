const EMAIL = /^s\d{7}@rmit\.edu\.vn$/;
const DEPARTMENTS = ["tech", "hr", "marcom"];
const HEADER = "full_name,email,department";
export const MAX_ROWS = 500;

// Reads comma-separated text, including "quoted, fields" and doubled quotes.
function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  const source = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { rows.push([...row, cell]); row = []; cell = ""; }
    else cell += c;
  }
  if (quoted) return null;
  if (cell || row.length) rows.push([...row, cell]);
  return rows.map((r) => r.map((v) => v.trim()));
}

/** Returns { error } for an unreadable file, or { rows } where each row has its own `error` or null. */
export function readRosterCsv(text) {
  const parsed = parseCsv(typeof text === "string" ? text : "");
  if (!parsed) return { error: "The CSV has an unclosed quote." };
  const [header, ...body] = parsed;
  if (!header || header.join(",").toLowerCase() !== HEADER) return { error: "Use the header " + HEADER + "." };
  const seen = new Set();
  const rows = [];
  body.forEach((cells, i) => {
    if (cells.every((v) => v === "")) return;
    const [fullName = "", rawEmail = "", rawDept = ""] = cells;
    const email = rawEmail.toLowerCase(), dept = rawDept.toLowerCase();
    let error = null;
    if (cells.length !== 3) error = "columns";
    else if (!fullName || fullName.length > 160) error = "name";
    else if (!EMAIL.test(email)) error = "email";
    else if (!DEPARTMENTS.includes(dept)) error = "department";
    else if (seen.has(email)) error = "duplicate";
    seen.add(email);
    rows.push({ row: i + 2, fullName, email, dept, error });
  });
  if (!rows.length) return { error: "The CSV has no members." };
  if (rows.length > MAX_ROWS) return { error: "Import at most " + MAX_ROWS + " members at a time." };
  return { rows };
}
