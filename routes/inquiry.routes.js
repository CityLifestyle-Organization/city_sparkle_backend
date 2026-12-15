const express = require("express");
const router = express.Router();

const SparkleEntry = require("../models/sparkleEntry.model");
const { protect } = require("../middlewares/auth.middleware");
const authorize = require("../middlewares/authorize.middleware");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { listByStatus, exportByStatus } = require("./entryList");

router.use(protect, authorize("admin"));

// Sparkle Inquiry = only entries still waiting for a decision (status "pending").
// "fit" entries live in Contact Book; "unfit" entries are never shown.
router.get("/", asyncHandler(listByStatus("pending")));

// Excel report (current search, or only ?ids=a,b,c)
router.get("/export", asyncHandler(exportByStatus("pending", "Sparkle Inquiry", "sparkle-inquiry")));

// Many at once: { ids: [...], decision: "fit" | "unfit" }
router.patch(
  "/bulk-decision",
  asyncHandler(async (req, res) => {
    const decision = String(req.body?.decision || "");
    if (!["fit", "unfit"].includes(decision)) throw new AppError("Decision must be 'fit' or 'unfit'.", 400);
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x) => /^[a-f\d]{24}$/i.test(String(x))) : [];
    if (!ids.length) throw new AppError("Select at least one inquiry.", 400);
    if (ids.length > 1000) throw new AppError("Select at most 1000 inquiries at a time.", 400);

    const r = await SparkleEntry.updateMany(
      { _id: { $in: ids }, status: "pending", isDeleted: { $ne: true } },
      { status: decision, decidedAt: new Date(), decidedBy: req.admin._id }
    );
    const n = r.modifiedCount || 0;
    if (!n) throw new AppError("These inquiries were already decided.", 404);
    res.json({
      success: true,
      message:
        decision === "fit"
          ? `${n} marked Fit - added to Contact Book.`
          : `${n} marked Unfit - removed from Inquiry.`,
      data: { updated: n },
    });
  })
);

// Fit  -> moves to Contact Book.   Unfit -> disappears from the panel.
router.patch(
  "/:id/decision",
  asyncHandler(async (req, res) => {
    const decision = String(req.body?.decision || "");
    if (!["fit", "unfit"].includes(decision)) throw new AppError("Decision must be 'fit' or 'unfit'.", 400);

    const doc = await SparkleEntry.findOneAndUpdate(
      { _id: req.params.id, status: "pending", isDeleted: { $ne: true } },
      { status: decision, decidedAt: new Date(), decidedBy: req.admin._id },
      { new: true }
    );
    if (!doc) throw new AppError("Inquiry not found or already decided.", 404);

    res.json({
      success: true,
      message: decision === "fit" ? "Marked Fit - added to Contact Book." : "Marked Unfit - removed from Inquiry.",
      data: doc,
    });
  })
);

module.exports = router;
