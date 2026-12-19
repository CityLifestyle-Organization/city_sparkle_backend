const express = require("express");
const router = express.Router();

const SparkleEntry = require("../models/sparkleEntry.model");
const { protect } = require("../middlewares/auth.middleware");
const authorize = require("../middlewares/authorize.middleware");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { listByStatus, exportByStatus, filterOptionsByStatus } = require("./entryList");
const contactBook = require("../services/contactBook.service");

router.use(protect, authorize("admin"));

// Sparkle Inquiry has two tabs: "pending" (default) and "unfit" (?status=unfit).
// "fit" entries live in Contact Book.
const statusOf = (req) => (req.query.status === "unfit" ? "unfit" : "pending");

// Fit works on pending AND unfit entries; Unfit only on pending ones.
const fromStatus = (decision) => (decision === "fit" ? { $in: ["pending", "unfit"] } : "pending");

router.get("/", asyncHandler((req, res) => listByStatus(statusOf(req))(req, res)));

// Dropdown values for the Category / Reference filters of the current tab
router.get("/filters", asyncHandler((req, res) => filterOptionsByStatus(statusOf(req))(req, res)));

// Excel report (current search, or only ?ids=a,b,c)
router.get(
  "/export",
  asyncHandler((req, res) => exportByStatus(statusOf(req), "Sparkle Inquiry", "sparkle-inquiry")(req, res))
);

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
      { _id: { $in: ids }, status: fromStatus(decision), isDeleted: { $ne: true } },
      { status: decision, decidedAt: new Date(), decidedBy: req.admin._id }
    );
    contactBook.invalidateOwn();
    const n = r.modifiedCount || 0;
    if (!n) throw new AppError("These inquiries were already decided.", 404);
    res.json({
      success: true,
      message:
        decision === "fit"
          ? `${n} marked Fit - added to Contact Book.`
          : `${n} marked Unfit - moved to the Unfit list.`,
      data: { updated: n },
    });
  })
);

// Fit  -> moves to Contact Book.   Unfit -> moves to the Unfit tab (can be marked Fit later).
router.patch(
  "/:id/decision",
  asyncHandler(async (req, res) => {
    const decision = String(req.body?.decision || "");
    if (!["fit", "unfit"].includes(decision)) throw new AppError("Decision must be 'fit' or 'unfit'.", 400);

    const doc = await SparkleEntry.findOneAndUpdate(
      { _id: req.params.id, status: fromStatus(decision), isDeleted: { $ne: true } },
      { status: decision, decidedAt: new Date(), decidedBy: req.admin._id },
      { new: true }
    );
    if (!doc) throw new AppError("Inquiry not found or already decided.", 404);
    contactBook.invalidateOwn();

    res.json({
      success: true,
      message: decision === "fit" ? "Marked Fit - added to Contact Book." : "Marked Unfit - moved to the Unfit list.",
      data: doc,
    });
  })
);

module.exports = router;
