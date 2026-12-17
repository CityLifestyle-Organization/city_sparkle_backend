const mongoose = require("mongoose");

// A Sparkle event. Its main job: tell the Invitation Cards feature WHICH WhatsApp template
// (and which variables) to send for this event - so a new event needs NO code change and
// NO .env change / restart. Everything under "wa*" is OPTIONAL: blank = the .env template.
const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    edition: { type: String, trim: true, default: "" },
    description: { type: String, trim: true, default: "" },

    startDateTime: { type: Date, required: true },
    endDateTime: { type: Date, default: null }, // blank = same as start

    venueName: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    mapLink: { type: String, trim: true, default: "" },
    dressCode: { type: String, trim: true, default: "" },

    // Invitation card message (sent together with the card image):
    //   waInviteCardTemplate -> approved WhatsApp template name (image header)
    //   waInviteCardLanguage -> language code, blank = "en"
    //   waInviteCardVars     -> what {{1}}, {{2}} ... are, e.g. "name, title, date"
    waInviteCardTemplate: { type: String, trim: true, default: "" },
    waInviteCardLanguage: { type: String, trim: true, default: "" },
    waInviteCardVars: { type: String, trim: true, default: "" },

    isActive: { type: Boolean, default: true },

    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Event", eventSchema);
