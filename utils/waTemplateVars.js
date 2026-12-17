// WhatsApp template variables of an event (City Sparkle).
//
// A template can have ANY number of variables in ANY order. In Events -> Create / Edit Event
// the admin lists, in order, what {{1}}, {{2}}, {{3}} ... of the approved template are, using
// the keys below (comma separated), e.g.
//     name, title, date, time, venueName, mapLink
// so a new approved template never needs a code change.
//
// Blank list = the DEFAULT order below ({{1}} = guest name), so a template that only has the
// guest name keeps working without typing anything.
const AppError = require("./AppError");

const WA_VAR_KEYS = [
  { key: "name", label: "Guest name" },
  { key: "title", label: "Event title" },
  { key: "edition", label: "Edition (e.g. Sparkle 2)" },
  { key: "editionName", label: "Edition name, else event title" },
  { key: "date", label: "Date 13-12-2026" },
  { key: "longDate", label: "Date 13 December 2026" },
  { key: "time", label: "Start time" },
  { key: "venue", label: "Venue name + address" },
  { key: "venueName", label: "Venue name only" },
  { key: "address", label: "Address only" },
  { key: "mapLink", label: "Google Maps link" },
  { key: "dressCode", label: "Dress code" },
];

const byLower = new Map(WA_VAR_KEYS.map((v) => [v.key.toLowerCase(), v.key]));

const DEFAULT_INVITE_CARD_VARS = ["name"];

// "Name, title ,date" -> { keys: ["name","title","date"], invalid: [] }
const parseVarKeys = (value) => {
  const keys = [];
  const invalid = [];
  String(value || "")
    .split(/[,\n]+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .forEach((raw) => {
      const key = byLower.get(raw.toLowerCase());
      if (key) keys.push(key);
      else invalid.push(raw);
    });
  return { keys, invalid };
};

// Throws for a typo so the admin sees it when saving the event instead of a failed message.
const normalizeVarKeys = (value, fieldLabel) => {
  const { keys, invalid } = parseVarKeys(value);
  if (invalid.length) {
    throw new AppError(
      `${fieldLabel}: unknown variable "${invalid.join('", "')}". Allowed: ${WA_VAR_KEYS.map((v) => v.key).join(", ")}`,
      400
    );
  }
  return keys.join(", ");
};

// WhatsApp rejects empty variables, line breaks and long space runs.
const cleanValue = (value) =>
  String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();

// keysText = the event's "variables" text (blank -> defaults). Returns the body values in order.
// map = { key: value } built by the caller for the message at hand.
const resolveWaVars = (keysText, defaults, map) => {
  const { keys } = parseVarKeys(keysText);
  return (keys.length ? keys : defaults).map((key) => {
    const value = cleanValue(map[key]);
    return value === "" ? "-" : value;
  });
};

module.exports = {
  WA_VAR_KEYS,
  DEFAULT_INVITE_CARD_VARS,
  parseVarKeys,
  normalizeVarKeys,
  resolveWaVars,
};
