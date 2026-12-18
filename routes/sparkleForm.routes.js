const express = require("express");
const router = express.Router();

const SparkleSetting = require("../models/sparkleSetting.model");
const { protect } = require("../middlewares/auth.middleware");
const authorize = require("../middlewares/authorize.middleware");
const asyncHandler = require("../utils/asyncHandler");

// Admin only: open / close the public /sparkle form.
router.use(protect, authorize("admin"));

const present = (doc) => ({
  formOpen: doc ? doc.formOpen !== false : true,
  closedMessage: doc?.closedMessage || "",
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const doc = await SparkleSetting.findOne({ key: "form" }).lean();
    res.json({ success: true, data: present(doc) });
  })
);

// body: { formOpen: true | false, closedMessage?: string }
router.put(
  "/",
  asyncHandler(async (req, res) => {
    const b = req.body || {};
    const update = { updatedBy: req.user?._id || null };
    if (typeof b.formOpen === "boolean") update.formOpen = b.formOpen;
    if (typeof b.closedMessage === "string") update.closedMessage = b.closedMessage.trim().slice(0, 300);

    const doc = await SparkleSetting.findOneAndUpdate(
      { key: "form" },
      { $set: update, $setOnInsert: { key: "form" } },
      { new: true, upsert: true }
    ).lean();

    res.json({
      success: true,
      message: doc.formOpen ? "Form is now open." : "Form is now closed.",
      data: present(doc),
    });
  })
);

module.exports = router;
