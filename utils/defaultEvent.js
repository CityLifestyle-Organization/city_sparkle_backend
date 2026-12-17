const Event = require("../models/event.model");

// The "Active Event" of Sparkle: the running / upcoming event that starts first, otherwise the
// most recently ended one. Deleted or switched-off events are never picked.
// (Same rule as City Lifestyle, so both panels behave the same.)
const endOf = (e) => e.endDateTime || e.startDateTime;

const getDefaultEvent = async () => {
  const events = await Event.find({ isActive: true, isDeleted: { $ne: true } }).lean();
  if (!events.length) return null;

  const now = Date.now();
  const running = events
    .filter((e) => new Date(endOf(e)).getTime() >= now)
    .sort((a, b) => new Date(a.startDateTime) - new Date(b.startDateTime));
  if (running.length) return running[0];

  return events.sort((a, b) => new Date(endOf(b)) - new Date(endOf(a)))[0];
};

module.exports = { getDefaultEvent };
