import { execFileSync } from "node:child_process";
import { manifest } from "../src/domain.js";
export async function previous(path, cwd = process.cwd()) {
  let git = (...args) =>
    execFileSync("git", args, {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 150 * 1024 * 1024,
    });
  try {
    git("rev-parse", "HEAD");
  } catch {
    return [];
  }
  let versions = new Map();
  for (let commit of git("log", "--first-parent", "--format=%H", "--", path)
    .toString()
    .trim()
    .split("\n")
    .filter(Boolean)) {
    let base = commit + ":" + path;
    if (!git("ls-tree", commit, "--", path + "/info.json").length) continue;
    let info = JSON.parse(git("show", base + "/info.json"));
    if (info.publicado !== true) continue;
    let files = {};
    for (let n of git("ls-tree", "--name-only", base).toString().split("\n"))
      if (
        /^(info\.json|audio\.mp3|capa\.(webp|jpg|png|gif)|overlay\.png|letra\.(lrc|txt)|historia\.md)$/.test(
          n,
        )
      )
        files[n] = git("show", base + "/" + n);
    if (!files["audio.mp3"]) continue;
    let record = await manifest(info, files);
    if (
      versions.has(info.versao) &&
      versions.get(info.versao).digest !== record.digest
    )
      throw Error("Versão reutilizada no Git " + info.versao);
    versions.set(info.versao, record);
  }
  return Array.from(versions.values());
}
