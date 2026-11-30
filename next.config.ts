import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Keep native/driver packages out of the server bundle on Vercel
  serverExternalPackages: ["pg", "bcryptjs", "@prisma/adapter-pg"],
  ...(process.env.NEXT_OUTPUT_STANDALONE === "true" ? { output: "standalone" as const } : {}),
};

export default nextConfig;
