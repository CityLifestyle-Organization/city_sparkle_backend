const express = require("express");
const router = express.Router();

const SparkleEntry = require("../models/sparkleEntry.model");
const { protect } = require("../middlewares/auth");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { listByStatus } = require("./entryList");

router.use(protect);

// Sparkle Inquiry = only entries still waiting for a decision (status "pending").
// "fit" entries live in Contact Book; "unfit" entries are never shown.
router.get("/", asyncHandler(listByStatus("pending")));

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
