const express = require("express");
const router = express.Router();

const SparkleEntry = require("../models/sparkleEntry.model");
const { protect } = require("../middlewares/auth.middleware");
const authorize = require("../middlewares/authorize.middleware");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { listByStatus, exportByStatus } = require("./entryList");

router.use(protect, authorize("admin"));

// Sparkle Contact Book = everyone marked "fit".
router.get("/", asyncHandler(listByStatus("fit")));

// Excel report (current search, or only ?ids=a,b,c)
router.get("/export", asyncHandler(exportByStatus("fit", "Contact Book", "sparkle-contact-book")));

// Marked Fit by mistake? Send it back to Sparkle Inquiry.
router.patch(
  "/:id/move-back",
  asyncHandler(async (req, res) => {
    const doc = await SparkleEntry.findOneAndUpdate(
      { _id: req.params.id, status: "fit", isDeleted: { $ne: true } },
      { status: "pending", decidedAt: null, decidedBy: null },
      { new: true }
    );
    if (!doc) throw new AppError("Contact not found.", 404);
    res.json({ success: true, message: "Moved back to Sparkle Inquiry.", data: doc });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const doc = await SparkleEntry.findOneAndUpdate(
      { _id: req.params.id, status: "fit", isDeleted: { $ne: true } },
      { isDeleted: true, deletedAt: new Date() },
      { new: true }
    );
    if (!doc) throw new AppError("Contact not found.", 404);
    res.json({ success: true, message: "Contact deleted." });
  })
);

module.exports = router;
