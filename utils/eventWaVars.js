// Builds the { key: value } map a message of ONE event can use (keys: utils/waTemplateVars.js)
// and picks the template of that message: the event's own, otherwise the .env one.
const IST = "Asia/Kolkata";

const formatEventDate = (value) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(new Date(value));
  const get = (type) => parts.find((p) => p.type === type)?.value || "";
  return `${get("day")}-${get("month")}-${get("year")}`;
};

const formatLongDate = (value) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: IST,
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(value));

const formatEventTime = (value) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: IST,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(new Date(value))
    .replace(/\u202f/g, " "); // newer Node uses a narrow no-break space before AM/PM

const buildEventVarMap = ({ event = {}, name = "" } = {}) => {
  const hasStart = Boolean(event.startDateTime);
  const venue = [event.venueName, event.address].filter((x) => x && String(x).trim()).join(", ");
  return {
    name: String(name || "").trim() || "Guest",
    title: String(event.title || "").trim() || "the event",
    edition: String(event.edition || "").trim(),
    editionName: String(event.edition || event.title || "").trim(),
    date: hasStart ? formatEventDate(event.startDateTime) : "",
    longDate: hasStart ? formatLongDate(event.startDateTime) : "",
    time: hasStart ? formatEventTime(event.startDateTime) : "",
    venue,
    venueName: event.venueName || "",
    address: event.address || "",
    mapLink: String(event.mapLink || "").trim() || event.address || "",
    dressCode: event.dressCode || "",
  };
};

// Template of one message of the event. kind = "InviteCard".
// Returns { name, language, fromEvent } or null when the event has none (caller uses .env).
const getEventTemplate = (event, kind) => {
  const name = String((event && event[`wa${kind}Template`]) || "").trim();
  if (!name) return null;
  return {
    name,
    language: String(event[`wa${kind}Language`] || "").trim() || "en",
    fromEvent: true,
  };
};

module.exports = { buildEventVarMap, getEventTemplate, formatEventDate, formatEventTime };
