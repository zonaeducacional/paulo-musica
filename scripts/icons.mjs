import fs from "node:fs";
import { execFileSync as run } from "node:child_process";
const res = "android/app/src/main/res";
for (let path of fs.readdirSync(res, { recursive: true })) {
  if (!/\/(ic_launcher(_foreground|_round)?|splash)\.png$/.test(path)) continue;
  let file = res + "/" + path;
  let [w, h] = run("identify", ["-format", "%w %h", file])
    .toString()
    .split(" ")
    .map(Number);
  let size = path.includes("_foreground")
    ? Math.floor(w * 0.82)
    : path.endsWith("splash.png")
      ? Math.floor(Math.min(w, h) * 0.34)
      : w;
  run("convert", [
    ".generated/po512.png",
    "-resize",
    size + "x" + size,
    "-gravity",
    "center",
    "-background",
    "#09182c",
    "-extent",
    w + "x" + h,
    file,
  ]);
}
