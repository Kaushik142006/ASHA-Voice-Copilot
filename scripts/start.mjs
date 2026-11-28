import { cpSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Read local environment files at runtime; never include them in the build image.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (existsSync(".env")) process.loadEnvFile(".env");
const server = resolve(".next/standalone/server.js");
if (!existsSync(server))
  throw new Error(
    "Production build missing. Run pnpm build before pnpm start.",
  );
// Match the Docker runtime: the traced server needs the public and static assets beside it.
cpSync("public", ".next/standalone/public", { recursive: true });
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
process.env.HOSTNAME ||= "0.0.0.0";
process.env.PORT ||= "3000";
await import(pathToFileURL(server).href);
