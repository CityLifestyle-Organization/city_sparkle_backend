// config/remoteDbs.js
//
// Every app has its OWN database. Sparkle opens read-only connections to the OTHER
// apps so that the Sparkle Contact Book shows the contacts of all of them.
//
//   tag "cl"      = Parv             .env key  PARV_MONGO_URI
//   tag "creator" = City Lifestyle   .env key  CITY_LIFESTYLE_MONGO_URI
//   tag "lr"      = Let's Run        .env key  LETS_RUN_MONGO_URI
//   tag "cafe"    = Achieve          .env key  CAFE_LAUNCHING_MONGO_URI
//   tag "sparkle" = Sparkle (this app, SPARKLE_MONGO_URI is the normal database)
//
// An address that is not set -> that app is simply not shown.
// A connection is opened on first use: a wrong address never stops the server.
const mongoose = require("mongoose");

const ENV_KEY = {
  cl: "PARV_MONGO_URI",
  creator: "CITY_LIFESTYLE_MONGO_URI",
  lr: "LETS_RUN_MONGO_URI",
  cafe: "CAFE_LAUNCHING_MONGO_URI",
};

const LABEL = { cl: "Parv", creator: "City Lifestyle", lr: "Let's Run", cafe: "Achieve", sparkle: "Sparkle" };

const promises = {};

const isConfigured = (tag) => Boolean(ENV_KEY[tag] && String(process.env[ENV_KEY[tag]] || "").trim());

const getConnection = (tag) => {
  if (!isConfigured(tag)) return null;
  if (!promises[tag]) {
    const connection = mongoose.createConnection(process.env[ENV_KEY[tag]], { serverSelectionTimeoutMS: 8000 });
    promises[tag] = connection
      .asPromise()
      .then(() => {
        console.log(`[${tag}] connected: ${connection.host}/${connection.name}`);
        return connection;
      })
      .catch((error) => {
        promises[tag] = null;
        throw error;
      });
  }
  return promises[tag];
};

module.exports = { getConnection, isConfigured, ENV_KEY, LABEL };
