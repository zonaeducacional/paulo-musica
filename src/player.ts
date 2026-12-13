import { openDB } from "idb";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { sha, shuffle, nextIndex, canonical } from "./domain";
export type RecordData = {
  digest: string;
  originais: Record<string, { bytes: number; sha256: string }>;
  info: { versao: string };
};
export type Track = {
  id: string;
  titulo: string;
  artista: string;
  albumId: string;
  faixa: number;
  versao: string;
  obraId: string;
  base: string;
  cover: string;
  overlay: string;
  txt: string;
  lrc: string;
  story: string;
  color: string;
  peaks: number[];
  duration: number;
  ficha: RecordData & { history: RecordData[] };
};
export type Catalog = {
  revision: string;
  demo: boolean;
  perfil: { nomeArtistico: string; biografia: string };
  tracks: Track[];
  albums: {
    id: string;
    titulo: string;
    cover: string;
    ano: number;
    apresentacao: string;
  }[];
};
export const native = Capacitor.isNativePlatform(),
  bridge = registerPlugin<{
    command(
      o: object,
    ): Promise<{ id: string; time: number; playing: boolean; error?: string }>;
  }>("Musica");
const env = import.meta.env;
export const configurable = native && !env.VITE_CATALOGO;
export const endpoint =
  (native && (env.VITE_CATALOGO || localStorage.getItem("po-catalogo"))) ||
  new URL("catalogo.json", document.baseURI).href;
export const url = (s: string) => new URL(s, env.VITE_MIDIA || endpoint).href;
const db = openDB("paulo-" + endpoint, 1, {
  upgrade(db) {
    db.createObjectStore("data");
  },
});
export const get = async (k: string) => (await db).get("data", k),
  put = async (k: string, x: unknown) => (await db).put("data", x, k);
export let cached = false;
export let initialUpdate = false;
async function fetchCatalog(source: string): Promise<Catalog> {
  const response = await fetch(source, {
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  const c: Catalog = await response.json(),
    { revision, ...body } = c;
  if (
    !response.ok ||
    typeof c.demo !== "boolean" ||
    !Array.isArray(c.tracks) ||
    typeof c.perfil?.biografia !== "string" ||
    !Array.isArray(c.albums) ||
    !c.tracks.every(
      (t) =>
        /^[a-z0-9-]+$/.test(t.id) &&
        t.base === "media/" + t.id + "/" + t.ficha.digest + "/" &&
        /^[0-9a-f]{64}$/.test(t.ficha.digest) &&
        t.ficha.originais["audio.mp3"]?.sha256 &&
        Array.isArray(t.peaks) &&
        typeof t.lrc === "string" &&
        typeof t.txt === "string" &&
        typeof t.titulo === "string" &&
        (!t.cover || t.cover.startsWith(t.base)) &&
        (!t.overlay || t.overlay === t.base + "overlay.png"),
    ) ||
    !c.albums.every((a) =>
      /^album-[a-f0-9]{64}\.(webp|jpg|png|gif)$/.test(a.cover),
    ) ||
    revision !== (await sha(new TextEncoder().encode(canonical(body))))
  )
    throw Error("Catálogo inválido");
  return c;
}
export async function configure(source: string) {
  if (!configurable) return;
  if (source) {
    let u = new URL(source);
    if (
      u.protocol !== "https:" ||
      !u.hostname.endsWith(".github.io") ||
      u.username ||
      u.password ||
      u.port ||
      u.search ||
      u.hash
    )
      throw Error();
    if (!u.pathname.endsWith("/catalogo.json"))
      u.pathname = u.pathname.replace(/\/?$/, "/catalogo.json");
    let c = await fetchCatalog(u.href);
    if (c.demo) throw Error();
    const other = await openDB("paulo-" + u.href, 1, {
      upgrade(d) {
        d.createObjectStore("data");
      },
    });
    await other.put("data", c, "@catalog");
    other.close();
    localStorage.setItem("po-catalogo", u.href);
  } else localStorage.removeItem("po-catalogo");
  await bridge.command({ op: "clear" });
  history.replaceState(null, "", location.pathname);
  location.reload();
}
export async function catalog(): Promise<Catalog> {
  const old: Catalog | undefined = await get("@catalog");
  try {
    const c = await fetchCatalog(endpoint);
    if (native && new URL(endpoint).origin !== location.origin && c.demo)
      throw Error();
    initialUpdate = !!old && old.revision !== c.revision;
    if (!old || initialUpdate) await put("@catalog", c);
    cached = false;
    return c;
  } catch {
    cached = true;
    if (old) return old;
    if (native && env.VITE_CATALOGO) {
      alert("Confira URL HTTPS, internet e CORS para https://localhost.");
      return fetchCatalog("./catalogo.json");
    }
    throw Error("Catálogo indisponível. Confira a conexão e recarregue.");
  }
}
export type Saved = { track: Track; blob: Blob; cover?: Blob; overlay?: Blob };
export async function download(
  t: Track,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const file = async (name: string) => {
    let response = await fetch(url(t.base + name), { signal }),
      meta = t.ficha.originais[name];
    if (response.status !== 200 || !response.body)
      throw Error("Arquivo indisponível");
    let stream = response.body.getReader(),
      parts: BlobPart[] = [],
      total = 0;
    while (true) {
      let { done, value } = await stream.read();
      if (done || !value) break;
      parts.push(value);
      total += value.length;
      if (name === "audio.mp3")
        progress(Math.round((100 * total) / meta.bytes));
    }
    let blob = new Blob(parts, {
      type: response.headers.get("content-type") || "",
    });
    if (
      total !== meta.bytes ||
      (await sha(await blob.arrayBuffer())) !== meta.sha256
    )
      throw Error("Arquivo incompleto ou alterado");
    return blob;
  };
  const saved: Saved = { track: t, blob: await file("audio.mp3") };
  if (t.cover) saved.cover = await file(t.cover.slice(t.base.length));
  if (t.overlay) saved.overlay = await file("overlay.png");
  signal.throwIfAborted();
  return saved;
}
export const defaults = {
  likes: [] as string[],
  history: [] as string[],
  lists: {} as Record<string, string[]>,
  queue: [] as string[],
  id: "",
  time: 0,
  repeat: 0,
  random: false,
  font: 22,
};
export function validate(p: typeof defaults) {
  const ids = (a: string[]) =>
    Array.isArray(a) &&
    a.every((x) => typeof x === "string" && /^[a-z0-9-]+$/.test(x));
  if (
    !p ||
    !ids(p.likes) ||
    !ids(p.history) ||
    !ids(p.queue) ||
    typeof p.id !== "string" ||
    typeof p.random !== "boolean" ||
    !Number.isFinite(p.time) ||
    p.time < 0 ||
    ![0, 1, 2].includes(p.repeat) ||
    !(p.font >= 14 && p.font <= 40) ||
    !p.lists ||
    Object.getPrototypeOf(p.lists) !== Object.prototype ||
    !Object.entries(p.lists).every(
      ([k, v]) => !(k in Object.prototype) && ids(v),
    )
  )
    throw Error("Backup inválido");
  return p;
}
export class Player {
  audio = new Audio();
  context?: AudioContext;
  analyser?: AnalyserNode;
  playing = false;
  busy = false;
  error = "";
  generation = 0;
  blob = "";
  timer = 0;
  p = structuredClone(defaults);
  key: string;
  constructor(
    public c: Catalog,
    public render: () => void,
  ) {
    this.key = "po-v1-" + endpoint + c.demo;
    try {
      this.p = validate(JSON.parse(localStorage.getItem(this.key) || ""));
    } catch {}
    this.p.queue = this.p.queue.filter((id) => this.find(id));
    if (!this.find(this.p.id)) this.p.id = "";
    const a = this.audio;
    if (native) {
      setInterval(async () => {
        try {
          let s = await bridge.command({ op: "status" });
          if (!s.id) return;
          if (s.id !== this.p.id) this.record(s.id);
          this.p.time = s.time;
          this.playing = s.playing;
          if (s.playing || s.error) this.busy = false;
          this.error = s.error || "";
          this.update();
        } catch {}
      }, 240);
      return;
    }
    a.ontimeupdate = () => {
      this.p.time = a.currentTime;
      if (Number.isFinite(a.duration) && a.duration > 0)
        navigator.mediaSession?.setPositionState?.({
          duration: a.duration,
          position: Math.min(a.currentTime, a.duration),
        });
      this.update();
    };
    a.onplaying = () => {
      this.playing = true;
      this.busy = false;
      this.update();
    };
    a.onwaiting = () => {
      this.busy = true;
      this.render();
    };
    a.onpause = () => {
      this.playing = false;
      this.busy = false;
      this.update();
    };
    a.onerror = () => this.fail();
    a.onended = () => {
      let i = nextIndex(
        this.p.queue.indexOf(this.p.id),
        this.p.queue.length,
        this.p.repeat,
      );
      if (i < 0) {
        this.seek(0);
        return;
      }
      if (!navigator.onLine) {
        const rest = this.p.queue.slice(i);
        if (this.p.repeat === 1) rest.push(...this.p.queue.slice(0, i));
        const g = this.generation;
        void (async () => {
          for (const id of rest) {
            if (await get(id)) {
              if (g === this.generation) await this.select(id);
              return;
            }
          }
          this.fail();
        })();
      } else void this.select(this.p.queue[i]);
    };
    if (navigator.mediaSession)
      for (const [name, fn] of Object.entries({
        play: () => this.play(),
        pause: () => this.pause(),
        nexttrack: () => this.step(1),
        previoustrack: () => this.step(-1),
        seekto: (e: MediaSessionActionDetails) => this.seek(e.seekTime ?? 0),
        seekbackward: (e: MediaSessionActionDetails) =>
          this.seek(Math.max(0, this.p.time - (e.seekOffset || 10))),
        seekforward: (e: MediaSessionActionDetails) =>
          this.seek(Math.min(a.duration, this.p.time + (e.seekOffset || 10))),
      }))
        try {
          navigator.mediaSession.setActionHandler(
            name as MediaSessionAction,
            fn,
          );
        } catch {}
  }
  update() {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.p));
    } catch {
      this.error = "Espaço insuficiente para salvar preferências.";
    }
    this.render();
  }
  find(id: string) {
    return this.c.tracks.find((t) => t.id === id);
  }
  record(id: string) {
    this.p.id = id;
    this.p.history = [id, ...this.p.history.filter((x) => x !== id)].slice(
      0,
      50,
    );
  }
  fail() {
    this.error =
      "Não foi possível tocar. Verifique a conexão ou baixe a faixa novamente.";
    this.busy = this.playing = false;
    this.update();
  }
  graph() {
    if (native || new URL(url(".")).origin !== location.origin) return;
    try {
      if (!this.context) {
        let ctx = (this.context = new AudioContext());
        this.analyser = ctx.createAnalyser();
        this.analyser.fftSize = 2048;
        this.analyser.connect(ctx.destination);
        ctx.createMediaElementSource(this.audio).connect(this.analyser);
      }
      void this.context.resume();
    } catch {
      this.analyser = undefined;
    }
  }
  async command(op: string) {
    try {
      await bridge.command({
        op,
        id: this.p.id,
        time: this.p.time,
        repeat: this.p.repeat,
        items: this.p.queue.map((id) => {
          let t = this.find(id)!;
          return {
            id,
            digest: t.ficha.originais["audio.mp3"].sha256,
            offline: !navigator.onLine,
            title: t.titulo,
            artist: t.artista,
            uri: url(t.base + "audio.mp3"),
            art: t.cover ? url(t.cover) : "",
          };
        }),
      });
    } catch {
      this.fail();
    }
  }
  async select(id: string, start = true, queue?: string[], time = 0) {
    let t = this.find(id);
    if (!t) return;
    let g = ++this.generation;
    if (start) this.graph();
    if (queue)
      this.p.queue = this.p.random
        ? [id, ...shuffle(queue.filter((x) => x !== id))]
        : queue;
    if (!this.p.queue.includes(id))
      this.p.queue = this.c.tracks.map((x) => x.id);
    this.error = "";
    this.busy = start;
    this.p.time = time;
    this.p.id = id;
    if (location.hash.startsWith("#/musica/"))
      history.replaceState(null, "", "#/musica/" + id);
    if (start) this.record(id);
    this.update();
    if (native) return this.command(start ? "load" : "prepare");
    let a = this.audio;
    a.pause();
    let saved: Saved = await get(id);
    if (g !== this.generation) return;
    if (this.blob) URL.revokeObjectURL(this.blob);
    a.src =
      saved &&
      (saved.track.ficha.originais["audio.mp3"].sha256 ===
        t.ficha.originais["audio.mp3"].sha256 ||
        !navigator.onLine)
        ? (this.blob = URL.createObjectURL(saved.blob))
        : url(t.base + "audio.mp3");
    a.currentTime = time;
    if (navigator.mediaSession)
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.titulo,
        artist: t.artista,
        artwork: t.cover ? [{ src: url(t.cover) }] : [],
      });
    if (start) await this.play();
  }
  async play() {
    this.error = "";
    this.graph();
    if (native) return this.command("play");
    if (!this.audio.src || this.audio.error)
      return void this.select(this.p.id, true, undefined, this.p.time);
    const g = this.generation;
    try {
      await this.audio.play();
      this.record(this.p.id);
      this.update();
    } catch (e) {
      if (g === this.generation && (e as Error).name !== "AbortError")
        this.fail();
    }
  }
  pause() {
    if (native) void this.command("pause");
    else this.audio.pause();
  }
  toggle() {
    if (this.playing) this.pause();
    else void this.play();
  }
  seek(n: number) {
    this.p.time = n;
    if (native) void this.command("seek");
    else this.audio.currentTime = n;
    this.update();
  }
  step(d: number) {
    let q = this.p.queue;
    void this.select(q[(q.indexOf(this.p.id) + q.length + d) % q.length]);
  }
  random() {
    let p = this.p;
    p.random = !p.random;
    p.queue = p.random
      ? [p.id, ...shuffle(p.queue.filter((x) => x !== p.id))]
      : this.c.tracks.map((t) => t.id);
    this.queueChanged();
  }
  queueChanged() {
    this.update();
    if (native) void this.command("sync");
  }
}
export const remove = async (id: string) => (await db).delete("data", id);
