require("dotenv").config();

const app = require("./app");
const connectDB = require("./config/db");

if (!process.env.SPARKLE_JWT_SECRET) {
  console.error("SPARKLE_JWT_SECRET is missing in .env");
  process.exit(1);
}

const PORT = process.env.PORT || 6001;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`Sparkle backend running on port ${PORT}`));
});
