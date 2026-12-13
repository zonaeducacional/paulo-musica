import fs from "node:fs";
import { createHash } from "node:crypto";
let dir = process.argv[2],
  files = fs
    .readdirSync(dir, { recursive: true })
    .filter((f) => fs.statSync(dir + "/" + f).isFile()),
  size = files.reduce((s, f) => s + fs.statSync(dir + "/" + f).size, 0);
console.log(size, "bytes", size > 800000000 ? "ATENÇÃO: próximo de 1 GB" : "");
let shell = files.filter(
  (f) =>
    (!f.startsWith("media/") || /capa\.(webp|jpg|png|gif)$/.test(f)) &&
    f !== "catalogo.json" &&
    f !== "sw.js",
);
let h = createHash("sha256");
for (let f of shell) h.update(fs.readFileSync(dir + "/" + f));
fs.writeFileSync(
  dir + "/sw.js",
  `
const prefix='paulo-'+self.registration.scope,version=prefix+'-'+ '${h.digest("hex")}'
const files=${JSON.stringify(shell)}
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files)))
self.onactivate=e=>e.waitUntil(Promise.all([clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix+'-')&&k!==version).map(k=>caches.delete(k))))]))
self.onfetch=e=>{
let name=e.request.mode==='navigate'?'index.html':e.request.url.slice(self.registration.scope.length).split('?')[0].split('#')[0]||'index.html'
if(files.includes(name))e.respondWith(caches.open(version).then(async c=>await c.match(name)||fetch(e.request)))
}`,
);
