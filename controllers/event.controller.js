const asyncHandler = require("../utils/asyncHandler");
const eventService = require("../services/event.service");

exports.create = asyncHandler(async (req, res) =>
  res.status(201).json(await eventService.create(req.body, req.user?.id))
);
exports.list = asyncHandler(async (req, res) => res.json(await eventService.list()));
exports.getById = asyncHandler(async (req, res) => res.json(await eventService.getById(req.params.id)));
exports.update = asyncHandler(async (req, res) =>
  res.json(await eventService.update(req.params.id, req.body))
);
exports.setStatus = asyncHandler(async (req, res) =>
  res.json(await eventService.setStatus(req.params.id, req.body?.isActive))
);
exports.remove = asyncHandler(async (req, res) => res.json(await eventService.remove(req.params.id)));
