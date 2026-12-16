import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // De CLI gebruikt de DIRECTE Neon-verbinding (geen pooler)
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || "",
  },
});
