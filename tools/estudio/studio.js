import { zipSync, strToU8 } from "fflate";
import Ajv from "ajv";
import model from "../../modelo.json";
import schema from "../../musica.schema.json";
import { manifest } from "../../src/domain";
const el = (s) => document.querySelector(s),
  form = el("form"),
  audio = el("audio"),
  text = el("textarea"),
  out = el("output"),
  valid = new Ajv().compile(schema);
let marks = [];
for (let [key, v] of Object.entries(model)) {
  let label = document.createElement("label"),
    field = document.createElement("input");
  label.textContent = key + (Array.isArray(v) ? " (separe por vírgula)" : "");
  field.name = key;
  if (typeof v === "boolean") field.type = "checkbox";
  else field.value = v ?? "";
  label.append(field);
  form.append(label);
}
el("#mp3").onchange = (e) => {
  audio.src = URL.createObjectURL(e.target.files[0]);
  marks = [];
};
el("#cover").onchange = (e) =>
  (el("img").src = URL.createObjectURL(e.target.files[0]));
el("#lyrics").onchange = async (e) => {
  text.value = await e.target.files[0].text();
  marks = [];
};
text.oninput = () => (marks = []);
let lines = () => text.value.split(/\r?\n/).filter((x) => x.trim());
function hint() {
  out.value =
    "Marcados " + marks.length + " · " + (lines()[marks.length] || "Fim");
}
function mark() {
  if (
    audio.duration &&
    marks.length < lines().length &&
    audio.currentTime > (marks.at(-1) ?? -1)
  )
    marks.push(audio.currentTime);
  hint();
}
el("#mark").onclick = mark;
el("#undo").onclick = () => {
  marks.pop();
  hint();
};
document.onkeydown = (e) => {
  if (e.code === "Space" && !e.target.matches("input,textarea,button,audio")) {
    e.preventDefault();
    mark();
  }
};
el("#export").onclick = async () => {
  try {
    let info = {};
    for (let [k, v] of Object.entries(model)) {
      let f = form.elements.namedItem(k),
        s = f.value.trim();
      info[k] = Array.isArray(v)
        ? s
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean)
        : typeof v === "boolean"
          ? f.checked
          : typeof v === "number"
            ? Number(s)
            : v === null
              ? s || null
              : s;
    }
    if (!valid(info)) throw Error(valid.errors[0].instancePath + " inválido");
    if (!audio.duration || !el("#mp3").files[0].name.endsWith(".mp3"))
      throw Error("Escolha um MP3 válido");
    let files = {
      "info.json": strToU8(JSON.stringify(info, null, 2)),
      "audio.mp3": new Uint8Array(await el("#mp3").files[0].arrayBuffer()),
    };
    let image = el("#cover").files[0];
    if (image) {
      await el("img").decode();
      let ext = image.name.split(".").pop().toLowerCase();
      if (!["webp", "png", "jpg", "gif"].includes(ext))
        throw Error("Use WebP, PNG, GIF ou JPG");
      files["capa." + ext] = new Uint8Array(await image.arrayBuffer());
    }
    if (text.value)
      files[/\[\d+:\d+/.test(text.value) ? "letra.lrc" : "letra.txt"] = strToU8(
        text.value,
      );
    if (marks.length) {
      if (marks.length !== lines().length)
        throw Error("Marque todos os versos");
      files["letra.lrc"] = strToU8(
        marks
          .map(
            (t, i) =>
              "[" +
              String(Math.floor(t / 60)).padStart(2, "0") +
              ":" +
              ((Math.floor(t * 1000) % 60000) / 1000)
                .toFixed(3)
                .padStart(6, "0") +
              "]" +
              lines()[i],
          )
          .join("\n"),
      );
    }
    files["manifesto.json"] = strToU8(
      JSON.stringify(await manifest(info, files), null, 2),
    );
    let a = document.createElement("a");
    a.download = info.id + ".zip";
    a.href = URL.createObjectURL(new Blob([zipSync({ [info.id]: files })]));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    out.value =
      "ZIP criado. Extraia em conteudo/musicas e rode npm run validar.";
  } catch (e) {
    out.value = e.message;
  }
};
