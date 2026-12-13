export const normalize = (s) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function verses(s) {
  const delta = Number(s.match(/\[offset:([+-]?\d+)\]/i)?.[1] || 0) / 1000;
  return s
    .split(/\r?\n/)
    .flatMap((line) =>
      Array.from(line.matchAll(/\[(\d+):([0-5]\d(?:\.\d+)?)\]/g), (m) => ({
        at: Math.max(0, +m[1] * 60 + Number(m[2]) + delta),
        text: line.replace(/\[.*?\]/g, "").trim(),
      })),
    )
    .sort((a, b) => a.at - b.at);
}
export const canonical = (x) =>
  JSON.stringify(x, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
export async function sha(data) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
export function shuffle(list) {
  let copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function nextIndex(i, n, mode) {
  return mode === 2 ? i : i + 1 < n ? i + 1 : mode === 1 ? 0 : -1;
}
export const mime = {
  mp3: "audio/mpeg",
  json: "application/json",
  txt: "text/plain",
  lrc: "text/plain",
  md: "text/markdown",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  jpg: "image/jpeg",
};
export async function manifest(info, files) {
  let originais = {};
  for (let name of Object.keys(files).sort()) {
    let data = files[name];
    originais[name] = {
      bytes: data.byteLength,
      mime: mime[name.split(".").pop()],
      sha256: await sha(data),
    };
  }
  let record = { info, originais, assinatura: null };
  return {
    ...record,
    digest: await sha(new TextEncoder().encode(canonical(record))),
  };
}
