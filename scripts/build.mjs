import { cp, mkdir, rm, writeFile } from "node:fs/promises";

if (process.loadEnvFile) {
  try {
    process.loadEnvFile(".env");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

const url = new URL(process.env.SUPABASE_URL || "https://missing.invalid");
const key = process.env.SUPABASE_PUBLISHABLE_KEY || "";
if (
  !process.env.SUPABASE_URL ||
  url.protocol !== "https:" ||
  !/^sb_publishable_[\w-]+$/.test(key)
) {
  throw new Error(
    "Configure SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in Vercel or .env before building.",
  );
}
await rm("dist", { recursive: true, force: true });
await mkdir("dist");
await cp("public", "dist", { recursive: true });
await writeFile(
  "dist/config.js",
  "window.QUAD_CONFIG = " + JSON.stringify({ url: url.origin, key }) + ";\n",
);
