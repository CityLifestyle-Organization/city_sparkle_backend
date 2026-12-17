const express = require("express");
const router = express.Router();

const { protect } = require("../middlewares/auth.middleware");
const authorize = require("../middlewares/authorize.middleware");
const controller = require("../controllers/event.controller");

// Admin only.
router.use(protect, authorize("admin"));

router.get("/", controller.list);
router.post("/", controller.create);
router.get("/:id", controller.getById);
router.put("/:id", controller.update);
router.patch("/:id/status", controller.setStatus);
router.delete("/:id", controller.remove);

module.exports = router;
