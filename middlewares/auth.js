const jwt = require("jsonwebtoken");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const SparkleAdmin = require("../models/sparkleAdmin.model");

const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.split(" ")[1] : null;
  if (!token) throw new AppError("Not authorized, no token provided", 401);

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.SPARKLE_JWT_SECRET);
  } catch {
    throw new AppError("Not authorized, invalid or expired token", 401);
  }

  const admin = await SparkleAdmin.findById(decoded.id);
  if (!admin) throw new AppError("Not authorized, account no longer exists", 401);
  if (admin.status !== "active") throw new AppError("Account is inactive", 403);

  req.admin = admin;
  next();
});

module.exports = { protect };
