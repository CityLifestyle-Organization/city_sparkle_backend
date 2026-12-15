// Shared list/paging/search logic used by Sparkle Inquiry (pending) and Contact Book (fit).
const SparkleEntry = require("../models/sparkleEntry.model");
const { escapeRegex } = require("../utils/validators");

const SORTABLE = ["fullName", "whatsappNumber", "companyCategory", "area", "createdAt", "decidedAt"];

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

  const sortBy = SORTABLE.includes(req.query.sortBy) ? req.query.sortBy : status === "fit" ? "decidedAt" : "createdAt";
  const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;

  const [data, total] = await Promise.all([
    SparkleEntry.find(query).sort({ [sortBy]: sortOrder, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    SparkleEntry.countDocuments(query),
  ]);

  res.json({
    success: true,
    data,
    pagination: { total, page, limit, totalPages: Math.max(Math.ceil(total / limit), 1) },
  });
};

// GET /export  -> Excel file of everything matching the search (or only ?ids=a,b,c)
const exportByStatus = (status, sheetName, fileBase) => async (req, res) => {
  const ExcelJS = require("exceljs");
  const rows = await SparkleEntry.find(buildQuery(status, req.query))
    .sort({ [status === "fit" ? "decidedAt" : "createdAt"]: -1, _id: -1 })
    .limit(50000)
    .lean();

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheetName);
  ws.columns = [
    { header: "Sr No", key: "sr", width: 7 },
    { header: "Full Name", key: "fullName", width: 26 },
    { header: "WhatsApp Number", key: "whatsappNumber", width: 18 },
    { header: "Company", key: "companyName", width: 26 },
    { header: "Designation", key: "designation", width: 20 },
    { header: "Category", key: "companyCategory", width: 22 },
    { header: "Area", key: "area", width: 18 },
    { header: "Address", key: "address", width: 34 },
    { header: "Email", key: "email", width: 28 },
    { header: "Instagram", key: "instagramId", width: 22 },
    { header: "References", key: "references", width: 28 },
    { header: status === "fit" ? "Added On" : "Submitted On", key: "date", width: 20 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];

  const fmt = (d) =>
    d ? new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: true }) : "";
  rows.forEach((r, i) => {
    ws.addRow({
      sr: i + 1,
      fullName: r.fullName,
      // keep as text so Excel never turns 99xxxx into 9.9E+09
      whatsappNumber: String(r.whatsappNumber || ""),
      companyName: r.companyName,
      designation: r.designation,
      companyCategory: r.companyCategory,
      area: r.area,
      address: r.address,
      email: r.email,
      instagramId: r.instagramId,
      references: (r.references || []).join(", "),
      date: fmt(status === "fit" ? r.decidedAt : r.createdAt),
    });
  });
  ws.getColumn("whatsappNumber").numFmt = "@";

  const stamp = new Date().toISOString().slice(0, 10);
  res.set({
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="${fileBase}-${stamp}.xlsx"`,
    "Cache-Control": "no-store",
  });
  await wb.xlsx.write(res);
  res.end();
};

module.exports = { listByStatus, exportByStatus };
