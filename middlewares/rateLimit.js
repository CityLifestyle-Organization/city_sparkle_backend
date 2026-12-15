// Tiny in-memory per-IP limiter for the PUBLIC form.
module.exports = ({ windowMs = 60 * 60 * 1000, max = 100 } = {}) => {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
  }, windowMs).unref();

  return (req, res, next) => {
    const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.ip || "unknown";
    const now = Date.now();
    const e = hits.get(ip);
    if (!e || e.resetAt <= now) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }
    e.count += 1;
    if (e.count > max) {
      return res.status(429).json({ success: false, message: "Too many submissions. Please try again after some time." });
    }
    next();
  };
};
