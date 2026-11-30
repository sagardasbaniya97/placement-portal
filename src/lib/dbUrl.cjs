// Finds the database URL under the names used by Vercel / Neon / Supabase integrations.
const POOLED = ["DATABASE_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL"];
const DIRECT = ["DIRECT_URL", "DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING"];

function first(names) {
  for (const n of names) if (process.env[n]) return process.env[n];
  return undefined;
}

module.exports = {
  pooledUrl: () => first(POOLED),
  directUrl: () => first(DIRECT) || first(POOLED),
};
