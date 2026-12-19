// Shared list/paging/search logic used by Sparkle Inquiry (pending) and Contact Book (fit).
const SparkleEntry = require("../models/sparkleEntry.model");
const { escapeRegex } = require("../utils/validators");

const SORTABLE = ["fullName", "whatsappNumber", "companyCategory", "area", "createdAt", "decidedAt"];

// Alphabet order that ignores capital / small letters.
const COLLATION = { locale: "en", strength: 2 };

const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
const toCsv = (header, rows) => "\uFEFF" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");

// Same order for the list and the CSV. Contact Book (status "fit") = Full Name A -> Z by default;
// Sparkle Inquiry keeps newest first. A clicked column heading always wins.
const sortSpec = (status, q = {}) => {
  const byName = status === "fit";
  const sortBy = SORTABLE.includes(q.sortBy) ? q.sortBy : byName ? "fullName" : "createdAt";
  const textual = ["fullName", "whatsappNumber", "companyCategory", "area"].includes(sortBy);
  const asked = String(q.sortOrder || "").toLowerCase();
  const dir = asked === "asc" ? 1 : asked === "desc" ? -1 : textual ? 1 : -1;
  const sort = { [sortBy]: dir };
  if (sortBy !== "fullName") sort.fullName = 1;
  sort.whatsappNumber = 1;
  return sort;
};

const splitMulti = (v) => String(v || "").split("||").map((x) => x.trim()).filter(Boolean);

// status + search box (+ optional comma separated ids = only the selected rows)
const buildQuery = (status, q = {}) => {
  const query = { status, isDeleted: { $ne: true } };
  const search = String(q.search || "").trim();
  if (search) {
    const re = new RegExp(escapeRegex(search), "i");
    query.$or = [
      { fullName: re },
      { whatsappNumber: re },
      { companyName: re },
      { area: re },
      { email: re },
      { references: re },
    ];
  }
  // Company Category / Reference filters: several values at once, joined with "||" (any of them matches).
  const cats = splitMulti(q.category);
  if (cats.length) query.companyCategory = { $in: cats };
  const refs = splitMulti(q.reference);
  if (refs.length) query.references = { $in: refs };
  const ids = String(q.ids || "")
    .split(",")
    .map((x) => x.trim())
    .filter((x) => /^[a-f\d]{24}$/i.test(x));
  if (ids.length) query._id = { $in: ids };
  return query;
};

const listByStatus = (status) => async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limitRaw = parseInt(req.query.limit, 10);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 1000) : 10;

  const query = buildQuery(status, req.query);

  const [data, total] = await Promise.all([
    SparkleEntry.find(query).sort(sortSpec(status, req.query)).collation(COLLATION).skip((page - 1) * limit).limit(limit).lean(),
    SparkleEntry.countDocuments(query),
  ]);

  res.json({
    success: true,
    data,
    pagination: { total, page, limit, totalPages: Math.max(Math.ceil(total / limit), 1) },
  });
};

// GET /export  -> CSV of everything matching the search (or only ?ids=a,b,c), same order as the screen
const exportByStatus = (status, sheetName, fileBase) => async (req, res) => {
  const rows = await SparkleEntry.find(buildQuery(status, req.query))
    .sort(sortSpec(status, req.query))
    .collation(COLLATION)
    .limit(50000)
    .lean();

  const fmt = (d) =>
    d ? new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: true }) : "";
  const header = [
    "Sr No", "Full Name", "WhatsApp Number", "Company", "Designation", "Category",
    "Area", "Address", "Email", "Instagram", "References", status === "fit" ? "Added On" : "Submitted On",
  ];
  const body = rows.map((r, i) => [
    i + 1,
    r.fullName,
    r.whatsappNumber,
    r.companyName,
    r.designation,
    r.companyCategory,
    r.area,
    r.address,
    r.email,
    r.instagramId,
    (r.references || []).join(" & "),
    fmt(status === "fit" ? r.decidedAt : r.createdAt),
  ]);

  const stamp = new Date().toISOString().slice(0, 10);
  res.set({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${fileBase}-${stamp}.csv"`,
    "Cache-Control": "no-store",
  });
  res.send(toCsv(header, body));
};

// Values for the "All Company Categories" / "All References" filters of one inquiry tab.
const filterOptionsByStatus = (status) => async (req, res) => {
  const base = { status, isDeleted: { $ne: true } };
  const [categories, references] = await Promise.all([
    SparkleEntry.distinct("companyCategory", { ...base, companyCategory: { $ne: "" } }),
    SparkleEntry.distinct("references", { ...base, references: { $ne: "" } }),
  ]);
  const sort = (a) =>
    a.map((x) => String(x || "").trim()).filter(Boolean).sort((x, y) => x.localeCompare(y, "en", { sensitivity: "base" }));
  res.json({ success: true, data: { categories: sort(categories), references: sort(references) } });
};

module.exports = { listByStatus, exportByStatus, filterOptionsByStatus };
