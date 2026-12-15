import "server-only";
import { profile, kits, example } from "./catalog";
import { checkProfile, indexKits } from "./index";
checkProfile(profile);
const dev = process.env.NODE_ENV === "development";
export const catalog = indexKits(
  dev ? [...kits, example] : kits,
  (key) =>
    process.env[key] ||
    (dev && key === example.setting ? "https://example.org/" : undefined),
);
export const headers = { "Cache-Control": "private, no-store" };
