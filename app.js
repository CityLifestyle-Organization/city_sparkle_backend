const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const { UPLOAD_ROOT } = require("./config/uploadPaths");

const app = express();
app.set("trust proxy", 1);

const origins = (process.env.CORS_ORIGINS || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// Local development: allow ANY localhost port (Vite moves to 5174/5175... when
// 5173 is busy, which used to cause "Cannot reach the server"). In production
// only the domains listed in CORS_ORIGINS are allowed.
const isLocalOrigin = (o) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(o || "");
const corsOptions = {
  origin: (origin, cb) => {
    if (!origin) return cb(null, true); // curl / server-to-server
    if (origins.includes(origin)) return cb(null, true);
    if (process.env.NODE_ENV !== "production" && isLocalOrigin(origin)) return cb(null, true);
    return cb(null, false);
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
};
app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== "production") app.use(morgan("dev"));

app.get("/api/health", (req, res) => res.json({ success: true, service: "sparkle-backend" }));

app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/users", require("./routes/user.routes")); // admin: Users
app.use("/api/roles", require("./routes/role.routes")); // admin: Roles
app.use("/api/admin", require("./routes/admin.routes")); // admin: Admins
app.use("/api/events", require("./routes/event.routes")); // admin: Events (invitation card message / template)
app.use("/api/invite-guests", require("./routes/invite.routes")); // admin: Invitation Cards + Guest Card design
app.use("/api/invite-qr", require("./routes/inviteQr.routes")); // admin: Invitation QR Cards (card + unique QR on WhatsApp)
app.use("/api/invite-scan", require("./routes/inviteScan.routes")); // gate scanner: verify / check-in / undo + scanned list
app.use("/api/public/invite-card", require("./routes/publicInviteCard.routes")); // no login: guest card page
app.use("/api/public/sparkle", require("./routes/publicSparkle.routes")); // no login
app.use("/api/sparkle-form", require("./routes/sparkleForm.routes")); // admin: open / close the public form
app.use("/api/inquiries", require("./routes/inquiry.routes")); // admin: Sparkle Inquiry
app.use("/api/company-categories", require("./routes/companyCategory.routes")); // admin: Company Category
app.use("/api/contact-book", require("./routes/contactBook.routes")); // admin: Contact Book
app.use("/api/stats", require("./routes/stats.routes"));

// uploaded photos (public read, random file names)
app.use("/uploads", express.static(UPLOAD_ROOT));
app.use("/api/uploads", express.static(UPLOAD_ROOT)); // invitation card images sent on WhatsApp
// Photos saved by the OTHER apps live in their own folders outside the project
// (e.g. /home/u599024663/parv_uploads). EXTRA_UPLOAD_DIRS (comma separated, in .env) lets this
// server show them too, so a Parv photo opens in every panel. A file that is not in one
// folder simply falls through to the next one.
String(process.env.EXTRA_UPLOAD_DIRS || "")
  .split(",")
  .map((dir) => dir.trim())
  .filter(Boolean)
  .forEach((dir) => {
    app.use("/uploads", express.static(dir));
    app.use("/api/uploads", express.static(dir));
  });


app.use((req, res) => res.status(404).json({ success: false, message: "Route not found" }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  let status = err.statusCode || 500;
  let message = err.message || "Internal Server Error";

  if (err.type === "entity.parse.failed") (status = 400), (message = "Invalid JSON in request body");
  if (err.name === "MulterError") (status = 400), (message = err.code === "LIMIT_FILE_SIZE" ? "Uploaded file is too large." : err.message);
  if (err.name === "CastError") (status = 400), (message = `Invalid value for field: ${err.path}`);
  if (err.name === "ValidationError") (status = 400), (message = Object.values(err.errors).map((e) => e.message).join(", "));
  if (err.code === 11000) (status = 400), (message = "Already exists");

  if (!err.isOperational && status >= 500) console.error(`[${req.method} ${req.originalUrl}]`, err.stack || err);
  res.status(status).json({ success: false, message });
});

module.exports = app;