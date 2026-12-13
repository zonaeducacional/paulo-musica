import { test, expect } from "@playwright/test";
import fs from "node:fs";
import { unzipSync } from "fflate";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
test("estúdio exporta ZIP reimportável no catálogo", async ({ page: p }) => {
  p.on("pageerror", console.error);
  await p.goto("http://127.0.0.1:4283/");
  await p.locator("#mp3").setInputFiles(".demo/musicas/demo-mare/audio.mp3");
  await p.locator("#cover").setInputFiles(".demo/musicas/demo-lilas/capa.gif");
  await p.locator("#lyrics").setInputFiles(".demo/musicas/demo-mare/letra.lrc");
  await p.locator("[name=artista]").fill("Demonstração");
  await p.locator("[name=publicado]").check();
  await p.waitForFunction(() => document.querySelector("audio")!.duration > 0);
  let event = p.waitForEvent("download", { timeout: 6000 });
  await p.locator("#export").click();
  let zip = unzipSync(fs.readFileSync(await (await event).path()));
  let cwd = fs.mkdtempSync(os.tmpdir() + "/estudio-");
  fs.cpSync("conteudo/artista", cwd + "/conteudo/artista", { recursive: true });
  fs.symlinkSync(path.resolve("node_modules"), cwd + "/node_modules");
  let dir = cwd + "/conteudo/musicas/minha-musica";
  fs.mkdirSync(dir, { recursive: true });
  for (let [name, bytes] of Object.entries(zip))
    if (!name.endsWith("/"))
      fs.writeFileSync(dir + "/" + path.basename(name), bytes);
  let build = (...flags: string[]) =>
    execFileSync(
      process.execPath,
      [path.resolve("scripts/catalog.mjs"), ...flags],
      { cwd, stdio: "pipe" },
    );
  build("--registrar");
  let read = () =>
    JSON.parse(fs.readFileSync(cwd + "/.generated/catalogo.json", "utf8"));
  let first = read();
  expect(first.tracks[0].ficha.originais["capa.gif"].mime).toBe("image/gif");
  expect(fs.readFileSync(cwd + "/.generated/" + first.tracks[0].cover)).toEqual(
    fs.readFileSync(".demo/musicas/demo-lilas/capa.gif"),
  );
  expect(first.tracks[0].ficha.digest).toBe(
    JSON.parse(fs.readFileSync(dir + "/manifesto.json", "utf8")).digest,
  );
  build();
  expect(read()).toEqual(first);
  fs.appendFileSync(dir + "/info.json", " ");
  expect(() => build()).toThrow(/Aumente versao/);
  let info = first.tracks[0].ficha.info;
  info.versao = "1.0.1";
  fs.writeFileSync(dir + "/info.json", JSON.stringify(info));
  build();
  expect(read().tracks[0].ficha.history[0].digest).toBe(
    first.tracks[0].ficha.digest,
  );
  info.publicado = false;
  fs.writeFileSync(dir + "/info.json", JSON.stringify(info));
  build();
  expect(read().tracks).toEqual([]);
  expect(fs.existsSync(cwd + "/.generated/media")).toBe(false);
  fs.rmSync(cwd, { recursive: true });
});
