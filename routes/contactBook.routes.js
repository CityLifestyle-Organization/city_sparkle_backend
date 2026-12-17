const express = require("express");
const router = express.Router();

const SparkleEntry = require("../models/sparkleEntry.model");
const ContactBookRow = require("../models/contactBookRow.model");
const contactBook = require("../services/contactBook.service");
const { protect } = require("../middlewares/auth.middleware");
const authorize = require("../middlewares/authorize.middleware");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

router.use(protect, authorize("admin"));

// Sparkle Contact Book = Sparkle (marked Fit) + Parv + City Lifestyle + Let's Run + Achieve.
// ?source=sparkle|cl|creator|lr|cafe  filters one app (a number in two apps shows under both).
router.get("/", asyncHandler(async (req, res) => {
  const result = await contactBook.list(req.query);
  res.json({ success: true, ...result });
}));

// Dropdown values for the Category / Reference filters
router.get("/filters", asyncHandler(async (req, res) => {
  const data = await contactBook.filterOptions();
  res.json({ success: true, data });
}));

// Excel report (current search / source, or only ?ids=a,b,c)
router.get("/export", asyncHandler(async (req, res) => {
  const wb = await contactBook.exportRows(req.query);
  const stamp = new Date().toISOString().slice(0, 10);
  res.set({
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="contact-book-${stamp}.xlsx"`,
    "Cache-Control": "no-store",
  });
  await wb.xlsx.write(res);
  res.end();
}));

// The row must be a Sparkle contact (tag "sparkle"); the other apps' contacts are read-only here.
const sparkleEntryOf = async (rowId) => {
  const row = await ContactBookRow.findById(rowId).lean();
  if (!row) throw new AppError("Contact not found.", 404);
  if (!(row.tags || []).includes("sparkle") || !row.sparkleEntryId) {
    throw new AppError("Only Sparkle contacts can be changed here. This contact belongs to another app.", 400);
  }
  return row.sparkleEntryId;
};

// Marked Fit by mistake? Send it back to Sparkle Inquiry.
router.patch("/:id/move-back", asyncHandler(async (req, res) => {
  const entryId = await sparkleEntryOf(req.params.id);
  const doc = await SparkleEntry.findOneAndUpdate(
    { _id: entryId, status: "fit", isDeleted: { $ne: true } },
    { status: "pending", decidedAt: null, decidedBy: null },
    { new: true }
  );
  if (!doc) throw new AppError("Contact not found.", 404);
  contactBook.invalidateOwn();
  await contactBook.syncOwn();
  res.json({ success: true, message: "Moved back to Sparkle Inquiry.", data: doc });
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const entryId = await sparkleEntryOf(req.params.id);
  const doc = await SparkleEntry.findOneAndUpdate(
    { _id: entryId, status: "fit", isDeleted: { $ne: true } },
    { isDeleted: true, deletedAt: new Date() },
    { new: true }
  );
  if (!doc) throw new AppError("Contact not found.", 404);
  contactBook.invalidateOwn();
  await contactBook.syncOwn();
  res.json({ success: true, message: "Contact deleted." });
}));

module.exports = router;
