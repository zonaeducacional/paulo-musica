import React, { useEffect, useRef, useState } from "react";
import { LockKeyhole, FileInput } from "lucide-react";
import { Player, validate, configure, configurable } from "./player";
const key = "paulo-admin-v1";
type Credential = {
  salt: string;
  verifier: string;
  errors: number;
  until: number;
};
function credential(): Credential | null {
  const x = localStorage.getItem(key);
  return x === null ? null : JSON.parse(x);
}
async function derive(pin: string, salt: string) {
  const encode = new TextEncoder();
  const material = await crypto.subtle.importKey(
    "raw",
    encode.encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encode.encode(salt),
      iterations: 600000,
      hash: "SHA-256",
    },
    material,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
export function Admin({
  player,
  close,
}: {
  player: Player;
  close: () => void;
}) {
  const [mode, change] = useState<"setup" | "login" | "open" | "change">(() =>
    localStorage.getItem(key) === null ? "setup" : "login",
  );
  const [message, say] = useState(""),
    [busy, wait] = useState(false);
  const deadline = useRef(0),
    active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(() => {
    if (!deadline.current) return;
    const remaining = deadline.current - Date.now();
    const timeout = window.setTimeout(close, Math.max(remaining, 0));
    return () => clearTimeout(timeout);
  }, [mode]);
  function authorized() {
    if (active.current && Date.now() < deadline.current) return true;
    if (active.current) close();
    return false;
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget,
      values = new FormData(form),
      pin = String(values.get("pin"));
    if (!/^\d{6}$/.test(pin)) return say("Digite seis números.");
    if (mode !== "login" && pin !== values.get("confirm"))
      return say("Os PINs são diferentes.");
    wait(true);
    say("");
    try {
      const saved = credential();
      if (saved && saved.until > Date.now()) {
        say("Aguarde um minuto antes de tentar novamente.");
        return;
      }
      if (mode === "login") {
        if (!saved) throw Error();
        const verifier = await derive(pin, saved.salt);
        if (!active.current) return;
        if (saved.verifier !== verifier) {
          saved.errors++;
          if (saved.errors >= 5) {
            saved.errors = 0;
            saved.until = Date.now() + 60000;
          }
          localStorage.setItem(key, JSON.stringify(saved));
          form.reset();
          say(
            saved.until > Date.now()
              ? "Muitas tentativas. Aguarde um minuto."
              : "PIN incorreto.",
          );
          return;
        }
        localStorage.setItem(
          key,
          JSON.stringify({ ...saved, errors: 0, until: 0 }),
        );
      } else {
        const salt = crypto.randomUUID(),
          verifier = await derive(pin, salt);
        if (!active.current) return;
        if (mode === "setup" && credential()) {
          change("login");
          say("Digite o PIN já configurado.");
          return;
        }
        if (mode === "change" && !authorized()) return;
        localStorage.setItem(
          key,
          JSON.stringify({ salt, verifier, errors: 0, until: 0 }),
        );
        say(mode === "change" ? "PIN alterado." : "PIN criado neste aparelho.");
      }
      deadline.current = Date.now() + 120000;
      change("open");
    } catch {
      say("Não foi possível validar o PIN neste aparelho.");
    } finally {
      wait(false);
    }
  }
  async function restore(file: File) {
    if (!authorized()) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw Error();
      const data = validate(JSON.parse(await file.text()));
      if (
        !authorized() ||
        !confirm(
          "Substituir favoritas, playlists e histórico deste aparelho? Os downloads serão mantidos.",
        ) ||
        !authorized()
      )
        return;
      const next = {
        ...player.p,
        likes: data.likes,
        history: data.history,
        lists: data.lists,
      };
      localStorage.setItem(player.key, JSON.stringify(next));
      Object.assign(player.p, next);
      player.render();
      say("Biblioteca importada.");
    } catch {
      say("Não foi possível importar. Confira o JSON e o espaço disponível.");
    }
  }
  const create = mode !== "login";
  return (
    <div className="admin">
      {mode === "open" ? (
        <>
          <p>Acesso por dois minutos. Feche ao terminar.</p>
          <label>
            <FileInput size={19} /> Importar biblioteca
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                let file = e.target.files?.[0];
                e.target.value = "";
                if (file) void restore(file);
              }}
            />
          </label>
          <small>
            Restaura favoritas, playlists e histórico de um backup JSON.
          </small>
          {configurable && (
            <button
              onClick={async () => {
                if (!authorized()) return;
                const value = prompt(
                  "Endereço HTTPS do GitHub Pages de Paulo. Deixe vazio para voltar à demonstração.",
                  localStorage.getItem("po-catalogo") || "",
                );
                if (value === null || !authorized()) return;
                try {
                  await configure(value.trim());
                } catch {
                  say("Confira o endereço do GitHub Pages e a conexão.");
                }
              }}
            >
              Configurar catálogo do GitHub Pages
            </button>
          )}
          <button
            onClick={() => {
              if (authorized()) {
                say("");
                change("change");
              }
            }}
          >
            Alterar PIN
          </button>
          <button onClick={close}>
            <LockKeyhole size={18} /> Bloquear e sair
          </button>
        </>
      ) : (
        <form onSubmit={submit}>
          <p>
            {mode === "setup"
              ? "Crie um PIN de seis dígitos para este aparelho. Guarde-o e compartilhe apenas com quem pode administrar a biblioteca."
              : create
                ? "Escolha um novo PIN de seis dígitos."
                : "Digite o PIN de administração deste aparelho."}
          </p>
          <label>
            {create ? "Novo PIN" : "PIN"}
            <input
              name="pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              required
            />
          </label>
          {create && (
            <label>
              Confirmar PIN
              <input
                name="confirm"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                required
              />
            </label>
          )}
          <button disabled={busy}>
            {busy
              ? "Verificando…"
              : mode === "setup"
                ? "Criar PIN"
                : create
                  ? "Salvar PIN"
                  : "Entrar"}
          </button>
        </form>
      )}
      <output aria-live="polite">{message}</output>
    </div>
  );
}
