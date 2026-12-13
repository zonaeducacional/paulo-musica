import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs";
import { execFileSync as run } from "node:child_process";
import model from "../modelo.json" with { type: "json" };
for (let [i, id] of ["mare", "lilas", "casa"].entries()) {
  let dir = ".demo/musicas/demo-" + id + "/",
    album = ".demo/albuns/" + id + "/";
  for (const d of [dir, album]) fs.mkdirSync(d, { recursive: true });
  const write = (n, v) => fs.writeFileSync(dir + n, v);
  write(
    "info.json",
    JSON.stringify({
      ...model,
      id: "demo-" + id,
      obraId: "DEMO-" + i,
      artista: "Demonstração",
      albumId: id,
      titulo: ["Quando o Mar Voltou", "Depois da Chuva", "Casa Antiga"][i],
      publicado: true,
    }),
  );
  fs.writeFileSync(
    album + "info.json",
    JSON.stringify({
      id,
      titulo: ["Maré", "Noite Lilás", "Casa Antiga"][i],
      apresentacao: "Instrumental sintético de demonstração.",
      publicado: true,
    }),
  );
  if (!i)
    write(
      "letra.lrc",
      [
        "Quando o mar voltou à praia",
        "Eu ainda estava ali",
        "Procurando nas espumas",
        "O que o vento levou",
        "Cada vela no horizonte",
        "Uma carta por abrir",
        "Quando o mar voltou à praia",
        "Eu ainda estava ali",
      ]
        .map((s, j) => "[00:" + String(j * 5).padStart(2, "0") + ".00]" + s)
        .join("\n"),
    );
  if (i === 1)
    write(
      "letra.txt",
      "Depois da chuva\nNa janela um céu lilás\n\nA rua guarda os passos\nDe quem já voltou.",
    );
  const rate = 44100,
    b = Buffer.alloc(rate * 40 * 2);
  for (let j = 0; j < b.length / 2; j++) {
    let t = j / rate,
      x = t * (2 + i * 0.5),
      n = Math.floor(x),
      u = x - n,
      f =
        110 *
        2 **
          ((i * 3 +
            [0, 7, 12, 16, 19, 12, 7, 16, 5, 12, 17, 21, 7, 14, 19, 23][
              n % 16
            ]) /
            12),
      a = 2 * Math.PI * f * t;
    b.writeInt16LE(
      14000 *
        Math.min(1, u * 80) *
        Math.exp(-3 * u) *
        (0.68 + 0.28 * Math.cos(n * 2)) *
        (Math.sin(a) + 0.38 * Math.sin(2 * a) + 0.13 * Math.sin(3 * a)),
      j * 2,
    );
  }
  run(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "s16le",
      "-ar",
      "44100",
      "-i",
      "-",
      "-b:a",
      "128k",
      dir + "audio.mp3",
    ],
    { input: b },
  );
  let sky = ["#172464", "#110f46", "#0078ab"][i],
    sun = ["#ff8c55", "#9c47bf", "#ffc15e"][i];
  let svg = (body) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".48" stop-color="${sun}"/><stop offset=".59" stop-color="#ffdd83"/><stop offset=".6" stop-color="#ae5b77"/><stop offset="1" stop-color="#062046"/></linearGradient></defs>${body}</svg>`;
  let seed = 3,
    r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let dots = (n, fn) => Array.from({ length: n }, fn).join("");
  let pic =
    '<rect width="800" height="800" fill="url(#s)"/><circle cx="578" cy="' +
    (i ? 155 : 440) +
    '" r="46" fill="#fff9ca"/>' +
    dots(1800, () => {
      let y = r() * 800,
        x = r() * 800;
      return `<ellipse cx="${x}" cy="${y}" rx="${y > 480 ? r() * 55 : i ? 1.6 : r() * 88}" ry="${1 + r() * 3}" fill="${Math.abs(x - 578) < 90 && y > 480 ? "#ffe08d" : r() < 0.5 ? "#ffb0ad" : "#1a224a"}" opacity="${r() * 0.52}"/>`;
    });
  pic += [
    '<path fill="#210f24" d="M345 491h228l-40 20H365z M455 486V267q80 91 97 195z M445 479l-72 2q58-62 72-172z"/>',
    '<path fill="#251435" d="M220 800l74-350-195-173 220 150 180-245-155 285-6 333z"/>' +
      dots(1500, () => {
        let a = r() * 6.28,
          d = r();
        return `<circle cx="${310 + 405 * d * Math.cos(a)}" cy="${285 + 210 * d * Math.sin(a)}" r="${r() * 21}" fill="${["#673488", "#b967cf", "#e6a8ff", "#43286d"][Math.floor(r() * 4)]}"/>`;
      }),
    '<path fill="#ed993e" d="M0 400L800 40V800H0Z"/><path stroke="#5d3020" stroke-width="50" d="M0 400L800 40"/>' +
      [70, 330, 590]
        .map(
          (x) =>
            `<rect x="${x}" y="${440 - x * 0.4}" width="130" height="440" rx="55" fill="#153758" stroke="#fff1bb" stroke-width="24"/>`,
        )
        .join(""),
  ][i];
  if (i === 1) {
    const frames = [];
    for (let frame = 0; frame < 10; frame++) {
      let lights = dots(42, (_, j) => {
        let t = (frame * Math.PI) / 5 + j * 1.34;
        return `<circle cx="${((j * 139) % 800) + 12 * Math.cos(t)}" cy="${((j * 331) % 800) + 17 * Math.sin(t)}" r="${5 + 3 * Math.cos(t)}" fill="#ffed9c" opacity="${0.6 + 0.38 * Math.sin(t)}"/>`;
      });
      frames.push(
        new Resvg(svg(pic + lights), { fitTo: { mode: "width", value: 360 } })
          .render()
          .asPng(),
      );
    }
    const paths = frames.map((b, j) => {
      let f = ".demo/frame-" + j + ".png";
      fs.writeFileSync(f, b);
      return f;
    });
    run("convert", [
      "-delay",
      "14",
      "-loop",
      "0",
      ...paths,
      "-layers",
      "Optimize",
      dir + "capa.gif",
    ]);
    fs.copyFileSync(dir + "capa.gif", album + "capa.gif");
    for (let d of [dir, album]) fs.rmSync(d + "capa.webp", { force: true });
  } else {
    run("convert", ["png:-", dir + "capa.webp"], {
      input: new Resvg(svg(pic)).render().asPng(),
    });
    fs.copyFileSync(dir + "capa.webp", album + "capa.webp");
  }
  if (!i) {
    let wave =
      dots(
        140,
        (_, j) =>
          `<path fill="none" stroke="${["#00bed3", "#064873", "#39eee4", "#073554", "#aa8ded"][j % 5]}" stroke-width="${r() * 6}" d="M${380 + r() * 32} ${243 + r() * 30} C${250 + r() * 100} ${70 + r() * 90} ${-80 + r() * 200} ${350 + r() * 110} ${155 + r() * 58} ${500 + r() * 60} Q300 ${650 + r() * 64} ${520 + r() * 230} ${700 + r() * 80}"/>`,
      ) +
      dots(4500, () => {
        let t = r(),
          x = t * 360 + 48,
          y = 268 + Math.pow(t - 0.67, 2) * 540;
        return `<circle cx="${x}" cy="${y - 118 + r() * r() * 100}" r="${r() * 2.7}" fill="#dafaff"/>`;
      });
    write("overlay.png", new Resvg(svg(wave)).render().asPng());
  }
}
