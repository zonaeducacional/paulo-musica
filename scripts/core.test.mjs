import test from "node:test";
import assert from "node:assert/strict";
import {
  verses,
  normalize,
  shuffle,
  nextIndex,
  manifest,
} from "../src/domain.js";
import { previous } from "./history.mjs";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import os from "node:os";
import { zipSync, unzipSync } from "fflate";
import Ajv from "ajv";
import schema from "../musica.schema.json" with { type: "json" };
test("LRC múltiplo ordenado e offset", () =>
  assert.deepEqual(
    verses("[offset:-100]\n[00:01.20][00:00.250]olá").map(
      (x) => +x.at.toFixed(3),
    ),
    [0.15, 1.1],
  ));
test("busca e fila", () => {
  assert.equal(normalize("MARÉ"), "mare");
  assert.equal(nextIndex(2, 3, 0), -1);
  assert.equal(nextIndex(2, 3, 1), 0);
  assert.equal(nextIndex(2, 3, 2), 2);
  assert.deepEqual(shuffle([1, 2, 3]).sort(), [1, 2, 3]);
});
const info = {
  id: "teste",
  versao: "1.0.0",
  obraId: "ABC",
  artista: "Teste",
  titulo: "Teste",
  publicado: true,
};
test("schema", () => {
  let ok = new Ajv().compile(schema);
  assert(ok(info));
  for (let id of ["../teste", "", "a/b", "A"]) assert(!ok({ ...info, id }));
});
test("ZIP, hash canônico e um byte", async () => {
  let files = {
    "audio.mp3": Buffer.from("abc"),
    "info.json": Buffer.from(JSON.stringify(info)),
  };
  let a = await manifest(info, files),
    b = await manifest(info, unzipSync(zipSync(files)));
  assert.deepEqual(a, b);
  files["audio.mp3"][0]++;
  assert.notEqual((await manifest(info, files)).digest, a.digest);
});
test("Git recupera versão anterior e rejeita reutilização", async () => {
  let cwd = fs.mkdtempSync(os.tmpdir() + "/po-"),
    git = (...args) => execFileSync("git", args, { cwd });
  git("init", "-q");
  fs.mkdirSync(cwd + "/teste");
  function commit(versao, bytes) {
    fs.writeFileSync(
      cwd + "/teste/info.json",
      JSON.stringify({ ...info, versao }),
    );
    fs.writeFileSync(cwd + "/teste/audio.mp3", bytes);
    git("add", "teste");
    git(
      "-c",
      "user.name=Teste",
      "-c",
      "user.email=teste@example.invalid",
      "commit",
      "-qm",
      "teste",
    );
  }
  commit("1.0.0", "a");
  commit("1.1.0", "b");
  assert.equal((await previous("teste", cwd)).length, 2);
  commit("1.1.0", "c");
  await assert.rejects(previous("teste", cwd), /reutilizada/);
  fs.rmSync(cwd, { recursive: true });
});
