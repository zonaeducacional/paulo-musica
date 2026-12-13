import fs from "node:fs";
import { execFileSync } from "node:child_process";
let demo = process.argv.includes("--demo");
if (!demo && !/^https:\/\//.test(process.env.VITE_CATALOGO || ""))
  throw Error("Exporte VITE_CATALOGO com URL HTTPS");
execFileSync("npm", ["run", demo ? "build:demo" : "build"], {
  stdio: "inherit",
});
if (demo) {
  fs.rmSync("dist-android", { recursive: true, force: true });
  fs.cpSync("dist-demo", "dist-android", { recursive: true });
} else {
  fs.rmSync("dist-android", { recursive: true, force: true });
  fs.cpSync("dist", "dist-android", {
    recursive: true,
    filter: (p) => !p.endsWith(".mp3"),
  });
}
await import("./icons.mjs");
execFileSync("npx", ["cap", "sync", "android"], { stdio: "inherit" });
