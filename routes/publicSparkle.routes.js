const express = require("express");
const router = express.Router();

const SparkleEntry = require("../models/sparkleEntry.model");
const SparkleSetting = require("../models/sparkleSetting.model");
const rateLimit = require("../middlewares/rateLimit");
const { photoUpload, removeFile } = require("../middlewares/upload");
const AppError = require("../utils/AppError");
const companyCategoryService = require("../services/companyCategory.service");
const {
  toLocalMobile,
  toInstagramUsername,
  toReferenceList,
} = require("../utils/validators");

// PUBLIC (no login). Frontend page: /sparkle
// Data is saved ONLY in the Sparkle database as status "pending" -> Sparkle Inquiry.

const limiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: parseInt(process.env.PUBLIC_SPARKLE_LIMIT_PER_HOUR, 10) || 100,
});

// Admin can close the form (Sparkle Inquiry page -> Form open / closed switch).
const CLOSED_TEXT = "This form is currently closed. Please check back later.";
const readFormState = async () => {
  const doc = await SparkleSetting.findOne({ key: "form" }).lean();
  return {
    open: doc ? doc.formOpen !== false : true,
    message: doc?.closedMessage || CLOSED_TEXT,
  };
};

router.get("/status", async (req, res, next) => {
  try {
    const state = await readFormState();
    res.set("Cache-Control", "no-store").json({ success: true, data: state });
  } catch (err) {
    next(err);
  }
});

// Runs BEFORE the photo upload so nothing is stored while the form is closed.
const formOpenGuard = async (req, res, next) => {
  try {
    const state = await readFormState();
    if (!state.open) {
      return res.status(403).json({ success: false, closed: true, message: state.message });
    }
    next();
  } catch (err) {
    next(err);
  }
};

// Dropdown = Company Categories added by the admin in the panel (Company Category page).
router.get("/categories", async (req, res, next) => {
  try {
    const data = await companyCategoryService.getPublicCategories();
    res.set("Cache-Control", "no-store").json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post("/", limiter, formOpenGuard, (req, res, next) => {
  photoUpload(req, res, async (uploadErr) => {
    try {
      if (uploadErr) {
        throw uploadErr.code === "LIMIT_FILE_SIZE"
          ? new AppError("Photo is too large (max 5 MB).", 400)
          : uploadErr;
      }
      const b = req.body || {};

      // Honeypot: bots fill the hidden "website" field -> pretend success, save nothing.
      if (String(b.website || "").trim()) {
        removeFile(req.file);
        return res.status(201).json({ success: true, message: "Thank you!" });
      }

      const errors = {};
      const fullName = String(b.fullName || "").replace(/\s+/g, " ").trim();
      if (!fullName) errors.fullName = "Full Name is required.";

      const whatsappNumber = toLocalMobile(b.whatsappNumber);
      if (!String(b.whatsappNumber || "").trim()) errors.whatsappNumber = "WhatsApp Number is required.";
      else if (!whatsappNumber) errors.whatsappNumber = "Enter a valid 10-digit mobile number (91 optional).";

      const area = String(b.area || "").trim();
      if (!area) errors.area = "Area is required.";

      let companyCategory = String(b.companyCategory || "").trim();
      if (!companyCategory) errors.companyCategory = "Company Category is required.";
      else {
        const allowed = await companyCategoryService.getPublicCategories();
        const match = allowed.find((n) => n.toLowerCase() === companyCategory.toLowerCase());
        if (!match) errors.companyCategory = "Please choose a valid Company Category.";
        else companyCategory = match; // saved with the admin's exact spelling
      }

      let refsInput = b.references;
      if (typeof refsInput === "string") {
        try {
          const parsed = JSON.parse(refsInput);
          refsInput = Array.isArray(parsed) ? parsed : [refsInput];
        } catch {
          refsInput = [refsInput];
        }
      }
      const references = toReferenceList(refsInput);
      if (!references.length) errors.references = "At least one Reference is required.";

      const instagramId = toInstagramUsername(b.instagramId);
      // Instagram is COMPULSORY.
      if (instagramId === "") errors.instagramId = "Instagram Link is required.";
      else if (instagramId === null) errors.instagramId = "Enter a valid Instagram profile link or username.";

      const email = String(b.email || "").trim().toLowerCase();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";

      if (Object.keys(errors).length) {
        removeFile(req.file);
        return res.status(400).json({
          success: false,
          message: Object.values(errors)[0],
          errors,
        });
      }

      // Same number already submitted -> do not create a duplicate (also keeps "unfit" people unfit).
      const existing = await SparkleEntry.findOne({ whatsappNumber, isDeleted: { $ne: true } }).select("_id");
      if (existing) {
        removeFile(req.file);
        return res.status(200).json({
          success: true,
          duplicate: true,
          message: "We have already received your inquiry. Our team will contact you if required.",
        });
      }

      await SparkleEntry.create({
        fullName,
        whatsappNumber,
        companyName: String(b.companyName || "").trim(),
        designation: String(b.designation || "").trim(),
        companyCategory,
        address: String(b.address || "").trim(),
        area,
        instagramId,
        email,
        references,
        profileImage: req.file ? `/uploads/sparkle/${req.file.filename}` : "",
        status: "pending",
      });

      res.status(201).json({
        success: true,
        message: "Thank you! Your inquiry has been received. Our team will contact you soon.",
      });
    } catch (err) {
      removeFile(req.file);
      next(err);
    }
  });
});

module.exports = router;
