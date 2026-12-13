import { Resvg } from "@resvg/resvg-js";
import { previous } from "./history.mjs";
import fs from "node:fs";
import { execFileSync as run } from "node:child_process";
import { createHash } from "node:crypto";
import Ajv from "ajv";
import schema from "../musica.schema.json" with { type: "json" };
import { manifest, canonical } from "../src/domain.js";
const ajv = new Ajv(),
  valid = ajv.compile(schema),
  demo = process.argv.includes("--demo"),
  root = demo ? ".demo" : "conteudo",
  out = ".generated";
const fail = (s) => {
  throw Error(s);
};
const mkdir = (p) => fs.mkdirSync(p, { recursive: true }),
  read = (p) => {
    if (fs.lstatSync(p).isSymbolicLink()) fail("Remova link " + p);
    return fs.readFileSync(p);
  },
  json = (p) => JSON.parse(read(p)),
  write = (p, x) => fs.writeFileSync(p, canonical(x));
function list(dir) {
  if (!fs.existsSync(dir)) return [];
  if (fs.lstatSync(dir).isSymbolicLink()) fail(dir);
  return fs
    .readdirSync(dir)
    .sort()
    .filter((n) => {
      if (fs.lstatSync(dir + "/" + n).isSymbolicLink()) fail(dir + "/" + n);
      return !n.startsWith(".");
    });
}
list(root);
list("conteudo/artista");
fs.rmSync(out, { recursive: true, force: true });
mkdir(out);
let perfil = json("conteudo/artista/perfil.json");
fs.writeFileSync(
  out + "/autor.png",
  read("conteudo/artista/imagem_do_autor.png"),
);
let tracks = [],
  albums = [];
const hash = (x) => createHash("sha256").update(x).digest("hex");
for (let kind of ["albuns", "musicas"])
  for (let id of list(root + "/" + kind)) {
    const path = root + "/" + kind + "/" + id;
    try {
      let names = list(path),
        info = json(path + "/info.json");
      if (
        info.id !== id ||
        !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) ||
        typeof info.publicado !== "boolean"
      )
        fail("Confira id da pasta e publicado");
      if (!info.publicado) continue;
      if (!demo && id.startsWith("demo-"))
        fail("ID reservado para demonstração");
      let covers = names.filter((n) => /^capa\.(jpg|png|webp|gif)$/.test(n));
      if (covers.length > 1) fail("Mantenha uma única capa");
      let cover = covers[0],
        files = {};
      for (let n of names)
        if (
          [
            cover,
            "info.json",
            "audio.mp3",
            "letra.lrc",
            "letra.txt",
            "historia.md",
            "overlay.png",
          ].includes(n)
        )
          files[n] = read(path + "/" + n);
      if (cover) run("identify", ["-ping", path + "/" + cover]);
      if (kind === "albuns") {
        if (!info.titulo || !cover) fail("Informe título e capa");
        let url = "album-" + hash(files[cover]) + "." + cover.split(".")[1];
        fs.writeFileSync(out + "/" + url, files[cover]);
        albums.push({
          id,
          titulo: info.titulo,
          ano: info.ano,
          apresentacao: info.apresentacao,
          cover: url,
        });
        continue;
      }
      if (!valid(info)) fail(ajv.errorsText(valid.errors));
      if (info.albumId && !albums.some((a) => a.id === info.albumId))
        fail("Álbum ausente");
      if (
        !files["audio.mp3"] ||
        run("ffprobe", [
          "-v",
          "error",
          "-select_streams",
          "a:0",
          "-show_entries",
          "stream=codec_name",
          "-of",
          "csv=p=0",
          path + "/audio.mp3",
        ])
          .toString()
          .trim() !== "mp3"
      )
        fail("Forneça audio.mp3 válido");
      let record = await manifest(info, files),
        history = [],
        dir = "historico/" + id;
      if (!demo) {
        for (let n of list(dir))
          if (n.endsWith(".json")) {
            let old = json(dir + "/" + n),
              { digest, ...body } = old;
            if (
              hash(canonical(body)) !== digest ||
              body.info.id !== id ||
              body.info.obraId !== info.obraId
            )
              fail("Histórico inválido");
            if (n === info.versao + ".json") {
              if (digest !== record.digest) fail("Aumente versao em info.json");
            } else history.push(old);
          }
        for (let old of await previous(path)) {
          if (old.info.obraId !== info.obraId) fail("obraId mudou");
          let existing = [record, ...history].find(
            (x) => x.info.versao === old.info.versao,
          );
          if (!existing) history.push(old);
          else if (existing.digest !== old.digest)
            fail("Aumente versao em info.json");
        }
        if (process.argv.includes("--registrar")) {
          mkdir(dir);
          write(dir + "/" + info.versao + ".json", record);
        }
      }
      let base = "media/" + id + "/" + record.digest + "/";
      mkdir(out + "/" + base);
      for (let [n, b] of Object.entries(files))
        fs.writeFileSync(out + "/" + base + n, b);
      let raw = run(
        "ffmpeg",
        [
          "-v",
          "error",
          "-xerror",
          "-i",
          path + "/audio.mp3",
          "-ac",
          "1",
          "-ar",
          "8000",
          "-f",
          "s16le",
          "-",
        ],
        { maxBuffer: 256 * 1024 * 1024 },
      );
      let samples = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2),
        duration = samples.length / 8000;
      if (!duration) fail("Áudio vazio");
      let peaks = Array.from({ length: 112 }, (_, i) =>
        samples
          .subarray(
            (i * samples.length) / 112,
            ((i + 1) * samples.length) / 112,
          )
          .reduce((p, x) => Math.max(p, Math.abs(x)), 0),
      );
      let max = Math.max(1, ...peaks);
      peaks = peaks.map((p) => Math.round((p / max) * 100));
      write(out + "/" + base + "picos.json", peaks);
      let color = cover
        ? run("convert", [
            path + "/" + cover + "[0]",
            "-resize",
            "1x1!",
            "-depth",
            "8",
            "rgb:-",
          ])
            .toString("hex")
            .slice(0, 6)
        : "274a77";
      let ficha = {
        ...record,
        history,
        derivados: { "picos.json": hash(canonical(peaks)) },
      };
      write(out + "/" + base + "manifesto.json", ficha);
      tracks.push({
        ...info,
        base,
        duration,
        peaks,
        color,
        cover: cover ? base + cover : "",
        overlay: files["overlay.png"] ? base + "overlay.png" : "",
        txt: String(files["letra.txt"] || ""),
        lrc: String(files["letra.lrc"] || ""),
        story: String(files["historia.md"] || ""),
        ficha,
      });
    } catch (e) {
      fail(path + " — " + e.message);
    }
  }
if (demo) {
  tracks.reverse();
  albums.reverse();
}
let data = { demo, perfil, albums, tracks };
write(out + "/catalogo.json", { ...data, revision: hash(canonical(data)) });
let icons = [192, 512].map((n) => {
  let src = "po" + n + ".png";
  const logo = fs.readFileSync(new URL("./icone.svg", import.meta.url));
  fs.writeFileSync(
    out + "/" + src,
    new Resvg(logo, { fitTo: { mode: "width", value: n } }).render().asPng(),
  );
  return {
    src,
    sizes: n + "x" + n,
    type: "image/png",
    purpose: n === 512 ? "any maskable" : "any",
  };
});
write(out + "/manifest.webmanifest", {
  icons,
  name: "Paulo Oliveira • Compositor",
  short_name: "Paulo Oliveira",
  theme_color: "#060e1b",
  background_color: "#060e1b",
  scope: "./",
  start_url: "./",
  display: "standalone",
});
fs.copyFileSync(
  "node_modules/@fontsource-variable/manrope/LICENSE",
  out + "/Manrope-LICENSE.txt",
);
console.log(tracks.length, "faixas", demo ? "demo" : "publicadas");
