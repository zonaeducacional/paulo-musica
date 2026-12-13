import { Admin } from "./Admin";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Music,
  Layers,
  Heart,
  UserRound,
  Search,
  X,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Shuffle,
  Repeat,
  Repeat1,
  ChevronDown,
  Ellipsis,
  Maximize2,
  ArrowUpRight,
  AudioLines,
  ArrowUp,
  Download,
  RefreshCw,
  LockKeyhole,
} from "lucide-react";
import {
  Player,
  Track,
  Saved,
  catalog,
  cached,
  initialUpdate,
  endpoint,
  url,
  get,
  download,
  native,
  bridge,
  remove,
  put,
} from "./player";
import { normalize, verses, sha } from "./domain";
import "@fontsource-variable/manrope";
import "./style.css";
const root = createRoot(document.getElementById("root")!);
let player: Player;
const fmt = (s: number) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const go = (path: string) => {
  location.hash = "/" + path;
};
const offline = new Map<
  string,
  { cover: string; overlay: string; version: string }
>();
async function check(id: string, current?: Track) {
  let s: Saved = await get(id),
    old = offline.get(id);
  if (s && current && s.track.ficha.digest !== current.ficha.digest) {
    const sameAssets = [
      "audio.mp3",
      "capa.webp",
      "capa.jpg",
      "capa.png",
      "capa.gif",
      "overlay.png",
    ].every(
      (n) =>
        s.track.ficha.originais[n]?.sha256 ===
        current.ficha.originais[n]?.sha256,
    );
    if (sameAssets) {
      s.track = current;
      await put(id, s);
    }
  }
  if (old) {
    URL.revokeObjectURL(old.cover);
    URL.revokeObjectURL(old.overlay);
    offline.delete(id);
  }
  if (s)
    offline.set(id, {
      version: s.track.ficha.digest,
      cover: s.cover ? URL.createObjectURL(s.cover) : "",
      overlay: s.overlay ? URL.createObjectURL(s.overlay) : "",
    });
}
function save(name: string, x: unknown) {
  let a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(x, null, 2)], { type: "application/json" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Cover({ t }: { t: Track }) {
  return t.cover ? (
    <img
      alt=""
      src={
        ((offline.get(t.id)?.version === t.ficha.digest || !navigator.onLine) &&
          offline.get(t.id)?.cover) ||
        url(t.cover)
      }
    />
  ) : (
    <span className="fallback">PO</span>
  );
}
function Spectrum({ t }: { t: Track }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let canvas = ref.current!,
      ctx = canvas.getContext("2d")!,
      size =
        (canvas.width =
        canvas.height =
          Math.round(400 * Math.min(devicePixelRatio, 2))),
      frame = 0,
      levels = t.peaks.map(() => 0),
      data = new Uint8Array(1024);
    ctx.scale(size / 400, size / 400);
    function draw() {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      let a = player.analyser,
        active =
          player.playing &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (a && active) a.getByteFrequencyData(data);
      ctx.clearRect(0, 0, 400, 400);
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      let decay = false;
      levels.forEach((v, i) => {
        let angle = (i * Math.PI) / 56,
          x = Math.cos(angle),
          y = Math.sin(angle),
          k = Math.floor(3 * Math.pow(245, i / 112));
        let n = active
          ? a
            ? data[k] / 255
            : t.peaks[Math.floor((player.p.time / t.duration) * 111)] / 100
          : 0;
        levels[i] = v * 0.78 + n * 0.22;
        if (levels[i] > 0.02) decay = true;
        let r =
          165 +
          5 * Math.sin(i * 43) ** 4 +
          25 * levels[i] * (0.35 + 0.65 * Math.cos(i * 23) ** 2);
        ctx.strokeStyle = "hsl(" + (232 + 56 * x + 29 * y) + " 100% 69%)";
        ctx.beginPath();
        ctx.moveTo(200 + x * 159, 200 + y * 159);
        ctx.lineTo(200 + x * r, 200 + y * r);
        ctx.stroke();
      });
      if (active || decay) frame = requestAnimationFrame(draw);
    }
    draw();
    document.addEventListener("visibilitychange", draw);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", draw);
    };
  }, [t, player.playing]);
  return <canvas ref={ref} />;
}
function Lyrics({ t, full = false }: { t: Track; full?: boolean }) {
  let lines: { at: number; text: string }[] = verses(t.lrc),
    idx = lines.findLastIndex((l) => l.at <= player.p.time),
    [auto, set] = useState(true),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (full && auto)
      ref.current
        ?.querySelector(".current")
        ?.scrollIntoView({ block: "center" });
  }, [idx, auto, full]);
  return (
    <>
      {full && (
        <div className="row">
          {[-2, 2].map((n) => (
            <button
              key={n}
              onClick={() => {
                player.p.font = Math.min(40, Math.max(14, player.p.font + n));
                player.update();
              }}
            >
              A{n > 0 ? "+" : "−"}
            </button>
          ))}
          {lines.length > 0 && (
            <button onClick={() => set(true)}>Retomar sincronização</button>
          )}
        </div>
      )}
      <div
        ref={ref}
        className={full ? "verses" : "snippet"}
        style={full ? { fontSize: player.p.font } : undefined}
        onWheel={() => set(false)}
        onTouchMove={() => set(false)}
      >
        {lines.length
          ? lines.map((l, i) =>
              full ? (
                <button
                  key={i}
                  className={idx === i ? "current" : ""}
                  onClick={() => {
                    if (t.id === player.p.id) {
                      player.seek(l.at);
                      void player.play();
                    } else void player.select(t.id, true, undefined, l.at);
                    set(true);
                  }}
                >
                  {l.text}
                </button>
              ) : i >= Math.max(0, idx - 1) && i < Math.max(0, idx - 1) + 3 ? (
                <div key={i} className={idx === i ? "current" : ""}>
                  {l.text}
                </div>
              ) : null,
            )
          : t.txt || "Letra indisponível"}
      </div>
    </>
  );
}
function App() {
  let p = player.p,
    c = player.c,
    find = (id: string) => player.find(id),
    t = find(p.id);
  const [hash, route] = useState(location.hash),
    [q, search] = useState(""),
    [panel, show] = useState(""),
    [target, focus] = useState(""),
    [msg, say] = useState(""),
    [progress, set] = useState(-1),
    abort = useRef<AbortController | null>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const [, page = "acervo", id] = hash.split("/"),
    item = find(target) || t,
    album = c.albums.find((a) => a.id === id);
  function open(name: string, track = t) {
    focus(track?.id || "");
    show(name);
    say("");
  }
  function close() {
    show("");
    say("");
  }
  const [notice, notify] = useState(
    initialUpdate ? "Acervo atualizado" : cached ? "Usando acervo salvo" : "",
  );
  const checking = useRef(false);
  async function refresh(manual = false) {
    if (checking.current) return;
    checking.current = true;
    try {
      let result = "Músicas e letras já estão atualizadas.";
      let next = await catalog();
      await Promise.all(next.tracks.map((x) => check(x.id, x)));
      player.render();
      if (next.revision !== player.c.revision) {
        const added = next.tracks.filter((x) => !find(x.id)).length;
        const revised = next.tracks.filter((x) => {
          let before = find(x.id);
          return before && (before.lrc !== x.lrc || before.txt !== x.txt);
        }).length;
        result =
          "Acervo atualizado. Novas músicas · " +
          added +
          " / Letras alteradas · " +
          revised;
        let old = find(p.id);
        if (old && !next.tracks.some((x) => x.id === old.id))
          next.tracks.push(old);
        player.c = next;
        p.queue = p.queue.filter((x) => find(x));
        player.update();
        notify(result);
      }
      if (cached) {
        result =
          "Sem conexão ou catálogo inválido. Mantivemos a última versão salva.";
        notify(result);
      } else if (!initialUpdate) notify("");
      if (manual) {
        open("Catálogo");
        say(result);
      }
    } catch {
      notify("Não foi possível consultar o acervo.");
    } finally {
      checking.current = false;
    }
  }
  useEffect(() => {
    function change() {
      route(location.hash);
      close();
      search("");
      window.scrollTo(0, 0);
      let [, section, key] = location.hash.split("/");
      if (section === "musica" && key && key !== p.id)
        void player.select(key, false);
    }
    function keys(e: KeyboardEvent) {
      if (e.target === document.body && e.code === "Space" && p.id) {
        e.preventDefault();
        player.toggle();
      }
    }
    function resume() {
      if (!document.hidden) void refresh();
    }
    const interval = window.setInterval(resume, 300000);
    window.addEventListener("online", resume);
    window.addEventListener("hashchange", change);
    window.addEventListener("keydown", keys);
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", resume);
      window.removeEventListener("hashchange", change);
      window.removeEventListener("keydown", keys);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);
  useEffect(() => {
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
  }, [panel]);
  function start(track: Track, list = c.tracks) {
    void player.select(
      track.id,
      true,
      list.map((x) => x.id),
    );
    go("musica/" + track.id);
  }
  function toggleLike(track: Track) {
    p.likes = p.likes.includes(track.id)
      ? p.likes.filter((x) => x !== track.id)
      : [...p.likes, track.id];
    player.update();
  }
  function btn(label: string, icon: React.ReactNode, fn: () => void, cls = "") {
    return (
      <button className={cls} title={label} aria-label={label} onClick={fn}>
        {icon}
      </button>
    );
  }
  const play = btn(
    player.playing ? "Pausar" : "Tocar",
    player.playing ? (
      <Pause fill="currentColor" />
    ) : (
      <Play fill="currentColor" />
    ),
    () => player.toggle(),
    "play",
  );
  const next = btn("Próxima", <SkipForward fill="currentColor" />, () =>
    player.step(1),
  );
  function rows(list: Track[], edit?: string[]) {
    return list.map((x, i) => (
      <div key={x.id} className={"track " + (t === x ? "selected" : "")}>
        <button
          onClick={() =>
            start(x, page === "musica" || page === "acervo" ? c.tracks : list)
          }
        >
          <Cover t={x} />
          <strong>
            {x.titulo}
            {offline.has(x.id) && (
              <small style={{ display: "block" }}>
                {offline.get(x.id)?.version === x.ficha.digest
                  ? "Offline"
                  : "Nova versão disponível"}
              </small>
            )}
          </strong>
          {t === x && <AudioLines className="current" />}
          <small>{fmt(x.duration)}</small>
        </button>
        {edit ? (
          <>
            {i > 0 &&
              btn("Subir", <ArrowUp />, () => {
                edit.splice(i - 1, 0, ...edit.splice(i, 1));
                player.queueChanged();
              })}
            {edit !== p.queue || x !== t
              ? btn("Retirar", <X />, () => {
                  edit.splice(i, 1);
                  player.queueChanged();
                })
              : null}
          </>
        ) : (
          btn("Opções de " + x.titulo, <Ellipsis />, () => open("Opções", x))
        )}
      </div>
    ));
  }
  function from(ids: string[]) {
    return ids.map(find).filter((x): x is Track => !!x);
  }
  async function offlineAction(list: Track[]) {
    let ctrl = (abort.current = new AbortController());
    try {
      for (let x of list) {
        set(0);
        const s = await download(x, ctrl.signal, set);
        if (native) {
          let reader = new FileReader();
          let data = await new Promise<string>((resolve) => {
            reader.onerror = () => resolve("");
            reader.onload = () => resolve(String(reader.result).split(",")[1]);
            reader.readAsDataURL(s.blob);
          });
          if (!data) throw Error("Falha de leitura");
          await bridge.command({
            op: "save",
            id: x.id,
            digest: x.ficha.originais["audio.mp3"].sha256,
            data,
          });
        }
        await put(x.id, s);
        await check(x.id);
      }
      say("Disponível offline");
    } catch (e) {
      say(
        ctrl.signal.aborted
          ? "Cancelado"
          : "Falha no download. Confira espaço e rede. " + e,
      );
    } finally {
      set(-1);
    }
  }
  function downloadBtn(list: Track[]) {
    return progress >= 0 ? (
      <button onClick={() => abort.current?.abort()}>
        Cancelar · {progress}%
      </button>
    ) : (
      <button onClick={() => void offlineAction(list)}>
        <Download />
        {list.length === 1 && offline.has(list[0].id)
          ? "Atualizar download"
          : "Ouvir offline"}{" "}
        ·{" "}
        {(
          list.reduce((s, x) => s + x.ficha.originais["audio.mp3"].bytes, 0) /
          1e6
        ).toFixed(1)}{" "}
        MB
      </button>
    );
  }
  const actions = item && (
    <>
      {downloadBtn([item])}
      {offline.has(item.id) && (
        <button
          onClick={async () => {
            await remove(item.id);
            if (native) await bridge.command({ op: "remove", id: item.id });
            await check(item.id);
            say("Download removido");
          }}
        >
          Excluir download
        </button>
      )}
      <button
        onClick={() => {
          if (!p.queue.includes(item.id)) p.queue.push(item.id);
          player.queueChanged();
          show("Fila");
        }}
      >
        Adicionar à fila
      </button>
      <button
        onClick={() => {
          let k = prompt("Nome da playlist")?.trim();
          if (k && !(k in Object.prototype)) {
            let l = (p.lists[k] ??= []);
            if (!l.includes(item.id)) l.push(item.id);
            player.update();
            say("Adicionada a " + k);
          }
        }}
      >
        Adicionar à playlist
      </button>
      <button
        onClick={async () => {
          let link = new URL("./#/musica/" + item.id, endpoint).href;
          try {
            if (navigator.share)
              await navigator.share({ url: link, title: item.titulo });
            else {
              await navigator.clipboard.writeText(link);
              say("Link copiado");
            }
          } catch {
            say(link);
          }
        }}
      >
        Compartilhar
      </button>
      {[
        "Capa",
        "Letra",
        "História",
        "Ficha técnica",
        "Integridade",
        "Fila",
      ].map((s) => (
        <button key={s} onClick={() => show(s)}>
          {s}
        </button>
      ))}
      <button
        onClick={() => {
          let n = Number(prompt("Minutos até pausar (0 desativa)", "30"));
          if (n >= 0) {
            clearTimeout(player.timer);
            if (n)
              player.timer = window.setTimeout(() => player.pause(), n * 60000);
            say(n ? "Pausa em " + n + " min" : "Temporizador desligado");
          }
        }}
      >
        Temporizador
      </button>
    </>
  );
  const currentAlbum = c.tracks
    .filter((x) => x.albumId === id)
    .sort((a, b) => a.faixa - b.faixa);
  const tracks = c.tracks.filter((x) =>
    normalize(
      [
        x.titulo,
        x.txt,
        x.lrc,
        JSON.stringify(x.ficha.info),
        c.albums.find((a) => a.id === x.albumId)?.titulo,
      ].join(" "),
    ).includes(normalize(q)),
  );
  const bio = (
    <header>
      <img src="./autor.png" alt="Paulo Oliveira ao microfone" />
      <div>
        <small>COMPOSITOR</small>
        <h1>
          Paulo
          <br />
          Oliveira
        </h1>
        {page !== "artista" && (
          <button onClick={() => go("artista")}>
            Biografia <ArrowUpRight size={18} />
          </button>
        )}
      </div>
    </header>
  );
  const empty = (
    <section className="empty">
      <Music />
      <h2>Acervo em preparação</h2>
      <p>As músicas de Paulo Oliveira estarão aqui.</p>
      <button onClick={() => void refresh(true)}>Atualizar catálogo</button>
      <button onClick={() => go("artista")}>Conheça o compositor</button>
    </section>
  );
  const library = (
    <>
      {bio}
      <div className="body">
        {notice && (
          <button
            className="current"
            aria-live="polite"
            onClick={() => notify("")}
          >
            {notice} <X size={16} />
          </button>
        )}
        {!c.tracks.length ? (
          empty
        ) : (
          <>
            <label className="search">
              <Search />
              <input
                type="search"
                value={q}
                placeholder="Buscar no acervo"
                aria-label="Buscar no acervo"
                onChange={(e) => search(e.target.value)}
              />
              {q && btn("Limpar", <X />, () => search(""))}
            </label>
            {!q && c.albums.length > 0 && (
              <>
                <h2>Discografia</h2>
                <div className="albums">
                  {c.albums.map((a) => (
                    <button key={a.id} onClick={() => go("album/" + a.id)}>
                      <img alt="" src={url(a.cover)} />
                      {a.titulo}
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="row">
              <h2>Músicas</h2>
              {c.demo && <small>Demonstração</small>}
              {btn(
                "Atualizar catálogo",
                <RefreshCw size={18} />,
                () => void refresh(true),
              )}
            </div>
            {tracks.length ? rows(tracks) : "Nenhuma música encontrada."}
          </>
        )}
      </div>
    </>
  );
  let playing = page === "musica" && !!t;
  return (
    <main className={playing ? "showPlayer" : ""}>
      <article className={t ? "hasMini" : ""}>
        {page === "artista" ? (
          <>
            {bio}
            <section>
              <h2>Biografia</h2>
              <p>{c.perfil.biografia}</p>
              <h2>Atualizações</h2>
              <p>
                {c.demo
                  ? "Demonstração local."
                  : "Músicas e letras são sincronizadas ao abrir e ao voltar ao aplicativo."}
              </p>
              <button onClick={() => void refresh(true)}>
                Verificar atualizações do acervo
              </button>
              <button onClick={() => open("Administração")}>
                <LockKeyhole size={18} /> Administração
              </button>
              <h2>Créditos</h2>
              {c.tracks.map((x) => (
                <button key={x.id} onClick={() => open("Ficha técnica", x)}>
                  {x.titulo} ↗
                </button>
              ))}
            </section>
          </>
        ) : page === "favoritas" ? (
          <section>
            <h1>Favoritas</h1>
            {rows(from(p.likes))}
            {!p.likes.length && "Toque no coração para guardar uma música."}
            <h2>Playlists</h2>
            {Object.entries(p.lists).map(([k, l]) => (
              <div key={k}>
                <button
                  onClick={() => {
                    if (confirm("Excluir " + k + "?")) {
                      delete p.lists[k];
                      player.update();
                    }
                  }}
                >
                  {k} <X />
                </button>
                {rows(from(l), l)}
              </div>
            ))}
            <p>Use o menu de uma música para criar uma playlist.</p>
            <h2>Histórico</h2>
            {rows(from(p.history))}
            <h2>Downloads</h2>
            {rows(c.tracks.filter((x) => offline.has(x.id)))}
          </section>
        ) : page === "album" && album ? (
          <section>
            <button onClick={() => go("acervo")}>← Acervo</button>
            <img className="large" src={url(album.cover)} alt="" />
            <h1>{album.titulo}</h1>
            {album.ano}
            <p>{album.apresentacao}</p>
            {currentAlbum.length > 0 && (
              <>
                <button onClick={() => start(currentAlbum[0], currentAlbum)}>
                  Tocar todas
                </button>
                {downloadBtn(currentAlbum)}
                {msg}
                {rows(currentAlbum)}
              </>
            )}
          </section>
        ) : (
          library
        )}
      </article>
      <aside>
        {t ? (
          <>
            <div className="row top">
              {btn("Recolher", <ChevronDown />, () => go("acervo"))}TOCANDO
              AGORA{btn("Opções", <Ellipsis />, () => open("Opções"))}
            </div>
            <button
              className="art"
              aria-label="Ver capa"
              onClick={() => open("Capa")}
              style={{
                background:
                  "radial-gradient(#" + t.color + "88, transparent 71%)",
              }}
            >
              <Spectrum t={t} />
              <Cover t={t} />
              {t.overlay && (
                <img
                  alt=""
                  className="overlay"
                  src={
                    ((offline.get(t.id)?.version === t.ficha.digest ||
                      !navigator.onLine) &&
                      offline.get(t.id)?.overlay) ||
                    url(t.overlay)
                  }
                />
              )}
            </button>
            <div className="row title">
              <div>
                <h1>{t.titulo}</h1>
                {t.artista}
              </div>
              {btn(
                "Favoritar",
                <Heart fill={p.likes.includes(t.id) ? "#28f2dc" : "none"} />,
                () => toggleLike(t),
              )}
            </div>
            {player.error && <small role="alert">{player.error}</small>}
            {player.busy && <small>Carregando…</small>}
            <div className="row times">
              <small>{fmt(p.time)}</small>
              <small>{fmt(t.duration)}</small>
            </div>
            <div className="wave">
              {t.peaks.map((v, i) => (
                <i
                  key={i}
                  style={{
                    height: Math.max(3, v * 0.38),
                    background:
                      i / 112 <= p.time / t.duration
                        ? "var(--mint)"
                        : "#8490a6",
                  }}
                />
              ))}
              <input
                aria-label="Posição"
                type="range"
                step=".1"
                min="0"
                max={t.duration}
                value={p.time}
                onChange={(e) => player.seek(+e.target.value)}
              />
            </div>
            <div className="row controls">
              {btn(
                "Aleatório",
                <Shuffle />,
                () => player.random(),
                p.random ? "current" : "",
              )}
              {btn("Anterior", <SkipBack fill="currentColor" />, () =>
                player.step(-1),
              )}
              {play}
              {next}
              {btn(
                ["Repetição desligada", "Repetir fila", "Repetir faixa"][
                  p.repeat
                ],
                p.repeat === 2 ? <Repeat1 /> : <Repeat />,
                () => {
                  p.repeat = (p.repeat + 1) % 3;
                  player.update();
                  if (native) void player.command("repeat");
                },
                p.repeat ? "current" : "",
              )}
            </div>
            <button className="lyrics" onClick={() => open("Letra")}>
              <div className="row">
                <b>Letra</b>
                <Maximize2 size={17} />
              </div>
              <Lyrics t={t} />
            </button>
          </>
        ) : (
          <div className="empty">
            <Music />
            <h2>{c.tracks.length ? "Escolha uma música" : "Paulo Oliveira"}</h2>
          </div>
        )}
      </aside>
      <footer>
        {t && (
          <div className="mini">
            <button onClick={() => go("musica/" + t.id)}>
              <Cover t={t} />
              <div>
                <b>{t.titulo}</b>
                <small>{t.artista}</small>
              </div>
            </button>
            {play}
            {next}
            <i style={{ width: (p.time / t.duration) * 100 + "%" }} />
          </div>
        )}
        <nav>
          {["musica", "acervo", "favoritas", "artista"].map((key, i) => {
            let Icon = [Music, Layers, Heart, UserRound][i];
            return (
              <button
                key={key}
                aria-current={
                  page === key || (page === "album" && i === 1)
                    ? "page"
                    : undefined
                }
                className={
                  page === key || (page === "album" && i === 1) ? "current" : ""
                }
                onClick={() => {
                  if (!i) {
                    if (!t && c.tracks.length)
                      void player.select(c.tracks[0].id, false);
                    if (!c.tracks.length) {
                      go("acervo");
                      return;
                    }
                  }
                  go(i ? key : key + "/" + p.id);
                }}
              >
                <Icon />
                {["Tocando", "Acervo", "Favoritas", "Artista"][i]}
              </button>
            );
          })}
        </nav>
      </footer>
      <dialog
        ref={dialog}
        onCancel={close}
        className={panel === "Letra" ? "full" : ""}
      >
        <div className="row">
          <h2>{panel}</h2>
          {btn("Fechar", <X />, close)}
        </div>
        {panel === "Administração" && <Admin player={player} close={close} />}
        {panel !== "Administração" && item && (
          <>
            {panel !== "Catálogo" && <strong>{item.titulo}</strong>}
            {panel === "Opções" && actions}
            {panel === "Fila" && rows(from(p.queue), p.queue)}
            {panel === "Capa" && <Cover t={item} />}
            {panel === "Letra" && <Lyrics t={item} full />}
            {panel === "História" && (
              <p>{item.story || "História indisponível"}</p>
            )}
            {panel === "Ficha técnica" &&
              Object.entries(item.ficha.info)
                .filter(
                  ([k, v]) =>
                    [
                      "artista",
                      "compositores",
                      "letristas",
                      "interpretes",
                      "producao",
                      "autorCapa",
                      "genero",
                      "obraId",
                      "versao",
                    ].includes(k) && String(v),
                )
                .map(([k, v]) => (
                  <p key={k}>
                    <b>{k}</b> · {String(v)}
                  </p>
                ))}
            {panel === "Integridade" && (
              <>
                <p>
                  O SHA-256 permite conferir a integridade do arquivo. A autoria
                  é declarada pelos responsáveis pela publicação.
                </p>
                <code>{item.ficha.digest}</code>
                <button
                  onClick={() =>
                    navigator.clipboard.writeText(item.ficha.digest)
                  }
                >
                  Copiar hash
                </button>
                <button onClick={() => save(item.id + ".json", item.ficha)}>
                  Baixar JSON
                </button>
                <button onClick={() => print()}>Imprimir / PDF</button>
                <label>
                  Verificar arquivo local
                  <input
                    type="file"
                    onChange={async (e) => {
                      let h = await sha(await e.target.files![0].arrayBuffer()),
                        r = [item.ficha, ...item.ficha.history].find((y) =>
                          Object.values(y.originais).some(
                            (f) => f.sha256 === h,
                          ),
                        );
                      say(
                        r === item.ficha
                          ? "Idêntico"
                          : r
                            ? "Versão anterior conhecida · " + r.info.versao
                            : "Sem correspondência",
                      );
                    }}
                  />
                </label>
                <pre>{JSON.stringify(item.ficha, null, 2)}</pre>
              </>
            )}
          </>
        )}
        <output>{msg}</output>
      </dialog>
    </main>
  );
}
async function init() {
  if (!native && "serviceWorker" in navigator && import.meta.env.PROD)
    void navigator.serviceWorker.register("./sw.js");
  let c = await catalog();
  await Promise.all(c.tracks.map((x) => check(x.id, x)));
  const render = () => root.render(<App />);
  player = new Player(c, render);
  let [, page, id] = location.hash.split("/"),
    p = player.p;
  if (page === "musica" && player.find(id) && id !== p.id)
    await player.select(id, false);
  else if (p.id && (!native || !(await bridge.command({ op: "status" })).id))
    await player.select(p.id, false, undefined, p.time);
  render();
}
init().catch((e) => root.render(<p>{String(e)}</p>));
