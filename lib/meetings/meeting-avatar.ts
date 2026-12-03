import { readFileSync } from "node:fs";
import { join } from "node:path";

// Reuse Kolu's bundled brand mark as the initial participant tile image.
export const KOLO_MEETING_AVATAR_BASE64 = readFileSync(
  join(process.cwd(), "public", "kolu-logo.png")
).toString("base64");
