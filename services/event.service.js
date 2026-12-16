const mongoose = require("mongoose");
const Event = require("../models/event.model");
const AppError = require("../utils/AppError");
const { normalizeVarKeys } = require("../utils/waTemplateVars");
const { getDefaultEvent } = require("../utils/defaultEvent");

const str = (v) => (v === undefined || v === null ? "" : String(v).trim());

const parseDate = (value, label, required) => {
  if (value === undefined || value === null || value === "") {
    if (required) throw new AppError(`${label} is required.`, 400);
    return null;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new AppError(`${label} is not a valid date.`, 400);
  return d;
};

const buildFields = (data, current = {}) => {
  const pick = (key) => (data[key] !== undefined ? str(data[key]) : current[key] || "");

  const title = pick("title");
  if (!title) throw new AppError("Event title is required.", 400);

  const startDateTime =
    data.startDateTime !== undefined
      ? parseDate(data.startDateTime, "Start date & time", true)
      : current.startDateTime;
  if (!startDateTime) throw new AppError("Start date & time is required.", 400);

  const endDateTime =
    data.endDateTime !== undefined
      ? parseDate(data.endDateTime, "End date & time", false)
      : current.endDateTime || null;
  if (endDateTime && endDateTime < startDateTime) {
    throw new AppError("End date & time cannot be before the start.", 400);
  }

  return {
    title,
    edition: pick("edition"),
    description: pick("description"),
    startDateTime,
    endDateTime,
    venueName: pick("venueName"),
    address: pick("address"),
    mapLink: pick("mapLink"),
    dressCode: pick("dressCode"),
    waInviteCardTemplate: pick("waInviteCardTemplate"),
    waInviteCardLanguage: pick("waInviteCardLanguage"),
    waInviteCardVars:
      data.waInviteCardVars !== undefined
        ? normalizeVarKeys(data.waInviteCardVars, "Invitation card message variables")
        : current.waInviteCardVars || "",
  };
};

const assertId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(String(id))) throw new AppError("Invalid event id.", 400);
};

const create = async (data, adminId) => {
  const event = await Event.create({
    ...buildFields(data || {}),
    isActive: data?.isActive === undefined ? true : Boolean(data.isActive),
    createdBy: adminId || null,
  });
  return { success: true, message: "Event created.", data: event };
};

const list = async () => {
  const [items, active] = await Promise.all([
    Event.find({ isDeleted: { $ne: true } }).sort({ startDateTime: -1 }).lean(),
    getDefaultEvent(),
  ]);
  const activeId = active ? String(active._id) : null;
  return {
    success: true,
    data: {
      items: items.map((e) => ({ ...e, isCurrent: String(e._id) === activeId })),
      activeEventId: activeId,
    },
  };
};

const getById = async (id) => {
  assertId(id);
  const event = await Event.findOne({ _id: id, isDeleted: { $ne: true } }).lean();
  if (!event) throw new AppError("Event not found.", 404);
  return { success: true, data: event };
};

const update = async (id, data) => {
  assertId(id);
  const event = await Event.findOne({ _id: id, isDeleted: { $ne: true } });
  if (!event) throw new AppError("Event not found.", 404);

  Object.assign(event, buildFields(data || {}, event.toObject()));
  if (data?.isActive !== undefined) event.isActive = Boolean(data.isActive);
  await event.save();
  return { success: true, message: "Event updated.", data: event };
};

const setStatus = async (id, isActive) => {
  assertId(id);
  const event = await Event.findOneAndUpdate(
    { _id: id, isDeleted: { $ne: true } },
    { $set: { isActive: Boolean(isActive) } },
    { new: true }
  );
  if (!event) throw new AppError("Event not found.", 404);
  return { success: true, message: `Event ${event.isActive ? "activated" : "switched off"}.`, data: event };
};

// Soft delete: the document stays, it just never shows up / gets picked again.
const remove = async (id) => {
  assertId(id);
  const event = await Event.findOneAndUpdate(
    { _id: id, isDeleted: { $ne: true } },
    { $set: { isDeleted: true, deletedAt: new Date(), isActive: false } },
    { new: true }
  );
  if (!event) throw new AppError("Event not found.", 404);
  return { success: true, message: "Event deleted." };
};

module.exports = { create, list, getById, update, setStatus, remove };
