import "dotenv/config";
import { defineConfig } from "prisma/config";
import { createRequire } from "node:module";

const { directUrl } = createRequire(import.meta.url)("./src/lib/dbUrl.cjs") as {
  directUrl: () => string | undefined;
};

// Migrations use a direct (non-pooled) URL when available; the app uses the pooled one.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: directUrl() },
});
