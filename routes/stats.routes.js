const express = require("express");
const router = express.Router();

const SparkleEntry = require("../models/sparkleEntry.model");
const { protect } = require("../middlewares/auth.middleware");
const authorize = require("../middlewares/authorize.middleware");
const asyncHandler = require("../utils/asyncHandler");

// Counts for the sidebar badge and the top cards.
router.get(
  "/",
  protect,
  authorize("admin"),
  asyncHandler(async (req, res) => {
    const rows = await SparkleEntry.aggregate([
      { $match: { isDeleted: { $ne: true } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);
    const data = { pending: 0, fit: 0, unfit: 0 };
    rows.forEach((r) => {
      if (r._id in data) data[r._id] = r.count;
    });
    res.json({ success: true, data });
  })
);

module.exports = router;
