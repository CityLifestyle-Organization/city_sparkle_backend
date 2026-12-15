const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const AppError = require("../utils/AppError");

const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, "..", "uploads"));
const SPARKLE_DIR = path.join(UPLOAD_ROOT, "sparkle");
fs.mkdirSync(SPARKLE_DIR, { recursive: true });

const ALLOWED = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" };

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, SPARKLE_DIR),
  filename: (req, file, cb) =>
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ALLOWED[file.mimetype] || ".jpg"}`),
});

const photoUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    ALLOWED[file.mimetype] ? cb(null, true) : cb(new AppError("Only JPG, PNG, WEBP or GIF images are allowed.", 400)),
}).single("profileImage");

const removeFile = (file) => {
  if (file?.path) fs.unlink(file.path, () => {});
};

module.exports = { UPLOAD_ROOT, photoUpload, removeFile };
