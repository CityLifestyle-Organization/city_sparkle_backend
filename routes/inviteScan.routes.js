const express = require("express");
const router = express.Router();

const { protect } = require("../middlewares/auth.middleware");
const authorize = require("../middlewares/authorize.middleware");
const controller = require("../controllers/inviteScan.controller");

router.use(protect);

// Gate scanner: Admin always, a Checker needs the "QR Pass" permission.
const canScan = authorize("admin", "checker", { permission: "QR Pass" });
router.post("/verify", canScan, controller.verify);
router.post("/check-in", canScan, controller.checkIn);
router.post("/undo", canScan, controller.undo);

// Scanned list (+ Excel): Admin always, a Checker needs the "Entry Report" permission
// (a Checker only sees the scans he did himself).
const canSeeEntries = authorize("admin", "checker", { permission: "Entry Report" });
router.get("/entries", canSeeEntries, controller.entries);
router.get("/entries/export", canSeeEntries, controller.exportEntries);

module.exports = router;
