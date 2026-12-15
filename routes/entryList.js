// Shared list/paging/search logic used by Sparkle Inquiry (pending) and Contact Book (fit).
const SparkleEntry = require("../models/sparkleEntry.model");
const { escapeRegex } = require("../utils/validators");

const SORTABLE = ["fullName", "whatsappNumber", "companyCategory", "area", "createdAt", "decidedAt"];

const listByStatus = (status) => async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limitRaw = parseInt(req.query.limit, 10);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 1000) : 10;

  const query = { status, isDeleted: { $ne: true } };
  const search = String(req.query.search || "").trim();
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

module.exports = { listByStatus };
