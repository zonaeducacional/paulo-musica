import modelo from "../modelo.json" with { type: "json" };
import fs from "node:fs";
let properties = Object.fromEntries(
  Object.entries(modelo).map(([k, v]) => [
    k,
    Array.isArray(v)
      ? { type: "array", items: { type: "string" } }
      : v === null
        ? { type: ["string", "null"] }
        : { type: typeof v },
  ]),
);
for (let k of ["id", "obraId", "titulo", "artista"])
  properties[k].pattern = "\\S";
properties.id.pattern = "^[a-z0-9]+(-[a-z0-9]+)*$";
properties.versao.pattern = "^[0-9]+\\.[0-9]+\\.[0-9]+$";
properties.faixa = { type: "integer", minimum: 1 };
fs.writeFileSync(
  "musica.schema.json",
  JSON.stringify(
    {
      type: "object",
      required: ["id", "obraId", "versao", "titulo", "artista", "publicado"],
      additionalProperties: false,
      properties,
    },
    null,
    2,
  ),
);
