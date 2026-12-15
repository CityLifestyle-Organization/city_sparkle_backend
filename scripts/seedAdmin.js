// npm run seed:admin  -> creates the first Sparkle admin from SEED_ADMIN_* in .env
require("dotenv").config();
const mongoose = require("mongoose");
const SparkleAdmin = require("../models/sparkleAdmin.model");

(async () => {
  try {
    await mongoose.connect(process.env.SPARKLE_MONGO_URI);
    const email = String(process.env.SEED_ADMIN_EMAIL || "").trim().toLowerCase();
    const password = process.env.SEED_ADMIN_PASSWORD;
    if (!email || !password) throw new Error("SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required in .env");

    const mobile = String(process.env.SEED_ADMIN_MOBILE || "").replace(/\D/g, "").slice(-10) || undefined;
    const exists = await SparkleAdmin.findOne({ email });
    if (exists) {
      // Older seeds had no mobile / adminType: make this account the Super Admin.
      exists.adminType = "superadmin";
      exists.role = "admin";
      if (!exists.mobile && mobile) exists.mobile = mobile;
      await exists.save();
      console.log(`Admin already exists: ${email} (set as Super Admin)`);
    } else {
      await SparkleAdmin.create({
        name: String(process.env.SEED_ADMIN_NAME || "Sparkle Admin").trim(),
        email,
        mobile,
        password,
        role: "admin",
        adminType: "superadmin",
      });
      console.log(`Admin created: ${email} (Super Admin)`);
    }
  } catch (e) {
    console.error("Seed failed:", e.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
