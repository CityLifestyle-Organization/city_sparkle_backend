const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const router = express.Router();

const SparkleAdmin = require("../models/sparkleAdmin.model");
const { protect } = require("../middlewares/auth");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

const publicAdmin = (a) => ({ id: a._id, name: a.name, email: a.email });

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!email || !password) throw new AppError("Email and password are required", 400);

    const admin = await SparkleAdmin.findOne({ email }).select("+password");
    if (!admin) throw new AppError("Email or password is incorrect", 401);
    if (admin.status !== "active") throw new AppError("Account is inactive", 403);
    if (!(await bcrypt.compare(password, admin.password))) {
      throw new AppError("Email or password is incorrect", 401);
    }

    const token = jwt.sign({ id: admin._id }, process.env.SPARKLE_JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
    });
    res.json({ success: true, message: "Login successful", token, admin: publicAdmin(admin) });
  })
);

router.get("/me", protect, (req, res) => {
  res.json({ success: true, admin: publicAdmin(req.admin) });
});

module.exports = router;
