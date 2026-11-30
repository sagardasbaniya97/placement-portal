try {
  require("dotenv/config");
} catch {
  // Ignore if dotenv is unavailable; platform env vars are already in process.env.
}
const { directUrl } = require("../src/lib/dbUrl.cjs");
const missing = [];
if (!directUrl()) missing.push("DATABASE_URL (your Postgres connection string)");
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  missing.push("SESSION_SECRET (random string, 32+ characters)");
}
if (missing.length) {
  console.error("\nMissing environment variables for this build:\n - " + missing.join("\n - "));
  console.error("\nAdd them in Vercel -> Project -> Settings -> Environment Variables,");
  console.error("tick Production AND Preview, then redeploy.\n");
  process.exit(1);
}
