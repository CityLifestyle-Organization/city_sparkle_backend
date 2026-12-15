// Small shared helpers for the public form + admin APIs.

// Same two categories the City Lifestyle public form offers.
const CATEGORIES = ["Gen Z Influencers", "Influencers & Content Creators"];

// Accepts 9876543210 / 919876543210 / +91 98765 43210 -> returns "9876543210" or null.
const toLocalMobile = (value) => {
  const text = String(value ?? "").trim();
  if (!text || !/^\+?[\d\s\-().]+$/.test(text)) return null;
  const hasPlus = text.startsWith("+");
  const digits = text.replace(/\D/g, "");
  let local;
  if (digits.length === 12 && digits.startsWith("91")) local = digits.slice(2);
  else if (digits.length === 10 && !hasPlus) local = digits;
  else return null;
  return /^[6-9]\d{9}$/.test(local) ? local : null;
};

// Accepts profile link, @name or name -> returns bare lowercase username, "" (empty) or null (invalid).
const RESERVED = new Set(["p", "reel", "reels", "stories", "explore", "tv", "accounts", "direct", "about"]);
const toInstagramUsername = (value) => {
  let v = String(value ?? "").trim();
  if (!v) return "";
  const link = v.match(/(?:instagram\.com|instagr\.am)\/([^/?#\s]+)/i);
  if (link) v = link[1];
  v = v.replace(/^@+/, "").toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(v) || RESERVED.has(v)) return null;
  return v;
};

// ["A & B", "C"] -> ["A","B","C"] (trimmed, unique)
const toReferenceList = (input) => {
  const items = Array.isArray(input) ? input : input ? [input] : [];
  const seen = new Set();
  const out = [];
  for (const raw of items) {
    if (typeof raw !== "string") continue;
    for (const part of raw.split(/[&/\-\u2013\u2014]/)) {
      const name = part.replace(/\s+/g, " ").trim();
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      out.push(name);
    }
  }
  return out;
};

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = { CATEGORIES, toLocalMobile, toInstagramUsername, toReferenceList, escapeRegex };
