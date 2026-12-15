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

    const exists = await SparkleAdmin.findOne({ email });
    if (exists) {
      console.log(`Admin already exists: ${email}`);
    } else {
      await SparkleAdmin.create({ name: process.env.SEED_ADMIN_NAME || "Sparkle Admin", email, password });
      console.log(`Admin created: ${email}`);
    }
  } catch (e) {
    console.error("Seed failed:", e.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
