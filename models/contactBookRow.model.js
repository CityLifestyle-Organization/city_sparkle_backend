const mongoose = require("mongoose");

/**
 * Sparkle Contact Book = ONE row per mobile number, from ALL apps.
 *
 *   tags: "sparkle" (marked Fit here), "cl" (Parv), "creator" (City Lifestyle),
 *         "lr" (Let's Run), "cafe" (Achieve).  The same number in two apps = one row, two tags.
 *
 * Field names are the same as SparkleEntry so the Contact Book page needs no mapping.
 * Rows are (re)built by services/contactBook.service.js - never edit them by hand.
 */
const str = { type: String, trim: true, default: "" };

const schema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    whatsappNumber: { type: String, required: true, trim: true, unique: true }, // 10 digit
    companyName: str,
    designation: str,
    companyCategory: str,
    address: str,
    area: str,
    instagramId: str,
    email: { ...str, lowercase: true },
    references: { type: [String], default: [] },
    profileImage: str,
    tags: { type: [String], default: [], index: true },
    // last full sync stamp per tag (used to drop a tag that is no longer in that app)
    stamps: { type: Object, default: {} },
    // _id of the SparkleEntry (only when the row has the "sparkle" tag)
    sparkleEntryId: { type: String, default: "" },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

schema.index({ fullName: 1 });
schema.index({ decidedAt: -1 });

module.exports = mongoose.model("ContactBookRow", schema, "contact_book");
