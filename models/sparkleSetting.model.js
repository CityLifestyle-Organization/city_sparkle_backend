const mongoose = require("mongoose");

/**
 * Single settings record for the City Sparkle public form (/sparkle).
 *   formOpen = true   -> people can fill and submit the form
 *   formOpen = false  -> the form shows a "closed" message and submissions are refused
 * Missing record = open (so nothing changes until the admin closes the form).
 */
const schema = new mongoose.Schema(
  {
    key: { type: String, default: "form", unique: true },
    formOpen: { type: Boolean, default: true },
    closedMessage: { type: String, trim: true, default: "" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "SparkleAdmin", default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.models.SparkleSetting || mongoose.model("SparkleSetting", schema);
