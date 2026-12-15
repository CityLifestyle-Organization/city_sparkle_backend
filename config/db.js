const mongoose = require("mongoose");

const connectDB = async () => {
  const uri = process.env.SPARKLE_MONGO_URI;
  if (!uri) {
    console.error("SPARKLE_MONGO_URI is missing in .env");
    process.exit(1);
  }
  try {
    const conn = await mongoose.connect(uri);
    console.log(`Sparkle MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
