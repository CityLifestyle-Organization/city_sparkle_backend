const mongoose = require("mongoose");

/**
 * One record per person who fills the public /sparkle form.
 *
 *   status = "pending"  -> shows in  Sparkle Inquiry
 *   status = "fit"      -> shows in  Contact Book        (admin marked Fit)
 *   status = "unfit"    -> shows in  Sparkle Inquiry > Unfit tab (can be marked Fit later)
 *
 * Nothing is physically deleted when marked Unfit (kept for safety / duplicate check).
 */
const str = { type: String, trim: true, default: "" };

const schema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    whatsappNumber: { type: String, required: true, trim: true }, // 10 digit
    companyName: str,
    designation: str,
    companyCategory: str,
    address: str,
    area: str,
    instagramId: str,
    email: { ...str, lowercase: true },
    references: { type: [{ type: String, trim: true }], default: [] },
    profileImage: str, // e.g. /uploads/sparkle/abc.jpg

    status: { type: String, enum: ["pending", "fit", "unfit"], default: "pending", index: true },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "SparkleAdmin", default: null },

    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

schema.index({ isDeleted: 1, status: 1, createdAt: -1 });
schema.index({ whatsappNumber: 1 });

module.exports = mongoose.model("SparkleEntry", schema, "sparkle_entries");
