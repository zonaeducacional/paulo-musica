import { test, expect } from "@playwright/test";
test("retrato e reprodução", async ({ page: p }) => {
  p.on("pageerror", console.error);
  for (let [width, height] of [
    [390, 844],
    [360, 740],
    [412, 915],
    [768, 1024],
    [1440, 900],
    [320, 680],
  ]) {
    await p.setViewportSize({ width, height });
    await p.goto("./#/acervo");
    await p.locator(".track").first().waitFor();
    await p.evaluate(() => document.fonts.ready);
    if (width === 390) {
      await p.locator(".track button").first().click();
      await p.locator(".controls [title=Pausar]").waitFor();
      await p.locator("input[type=range]").fill("6");
      await p.getByTitle("Recolher").click();
    }
    for (let screen of ["acervo", "tocando"]) {
      if (screen === "tocando") await p.locator("nav button").first().click();
      await p.waitForTimeout(320);
      await p.screenshot({
        path: "artifacts/screenshots/" + width + "-" + screen + ".png",
      });
      expect(
        await p.evaluate(() => document.body.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  }
});
test("offline", async ({ page: p, context }) => {
  await p.goto("./");
  await p.getByRole("searchbox").fill("espumas");
  await expect(p.locator(".track")).toHaveCount(1);
  await p.locator(".track button").first().click();
  const pos = p.locator("input[type=range]");
  await expect
    .poll(async () => Number(await pos.inputValue()))
    .toBeGreaterThan(0.3);
  await p.locator(".controls .play").click();
  await pos.fill("6");
  await expect(p.locator(".snippet .current")).toHaveText(
    "Eu ainda estava ali",
  );
  await p.getByTitle("Favoritar").click();
  await p.locator(".controls button").nth(3).click();
  await expect(p.locator(".title h1")).toHaveText("Depois da Chuva");
  await p.goto("./#/musica/demo-mare");
  await expect(p.locator(".title h1")).toHaveText("Quando o Mar Voltou");
  await p.locator(".top button").last().click();
  await p.getByText("Ouvir offline", { exact: false }).click();
  await expect(p.locator("output")).toHaveText("Disponível offline");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.close();
  await context.setOffline(true);
  const tab = await context.newPage();
  await tab.goto("./#/musica/demo-mare");
  await expect(tab.locator(".title svg")).toHaveAttribute("fill", "#28f2dc");
  await tab.locator(".controls .play").click();
  await expect
    .poll(async () =>
      Number(await tab.locator("input[type=range]").inputValue()),
    )
    .toBeGreaterThan(0.2);
  await tab.locator("input[type=range]").fill("14");
  await expect
    .poll(async () =>
      Number(await tab.locator("input[type=range]").inputValue()),
    )
    .toBeGreaterThan(14);
  await tab.locator(".top button").last().click();
  await tab.getByText("Excluir download").click();
  await expect(tab.locator("output")).toHaveText("Download removido");
});
test("raiz, recarga, atualização durante reprodução e falha de rede", async ({
  page: p,
  context,
}) => {
  await p.goto("/#/musica/demo-mare");
  await expect(p.locator(".controls .play")).toHaveAttribute("title", "Tocar");
  await p.reload();
  await p.locator(".controls .play").click();
  await expect(p.locator(".controls .play")).toHaveAttribute("title", "Pausar");
  const fixture = await (await p.request.get("/catalogo.json")).json();
  const { canonical, sha } = await import("../src/domain.js");
  const { revision, ...body } = fixture;
  body.tracks[1].titulo = "Música revisada";
  let updated = {
    ...body,
    revision: await sha(new TextEncoder().encode(canonical(body))),
  };
  await p.route("**/catalogo.json", (route) =>
    route.fulfill({ json: updated }),
  );
  await p.getByTitle("Atualizar catálogo").click();
  await expect(p.locator(".track").nth(1)).toContainText("Música revisada");
  await expect(p.locator(".controls .play")).toHaveAttribute("title", "Pausar");
  await p.getByTitle("Fechar").click();
  await context.setOffline(true);
  await p.locator(".controls button").nth(3).click();
  await expect(p.getByRole("alert")).toBeVisible();
});
test("acervo vazio recebe lançamento e letra revisada sem reinstalação", async ({
  page: p,
  context,
}) => {
  const full = await (await p.request.get("./catalogo.json")).json();
  const { canonical, sha } = await import("../src/domain.js");
  const { revision, ...body } = full;
  const tracks = body.tracks;
  body.tracks = [];
  let broken = false;
  await p.route("**/catalogo.json", async (route) => {
    await route.fulfill({
      json: broken
        ? {}
        : {
            ...body,
            revision: await sha(new TextEncoder().encode(canonical(body))),
          },
    });
  });
  await p.goto("./");
  await expect(p.getByText("Acervo em preparação")).toBeVisible();
  body.tracks = tracks;
  await p.getByText("Atualizar catálogo", { exact: true }).click();
  await expect(p.locator("output")).toContainText("Novas músicas · 3");
  await p.getByTitle("Fechar").click();
  await p.locator(".track button").first().click();
  await p.locator(".controls [title=Pausar]").waitFor();
  body.tracks[0].lrc = "[00:00.00]Verso revisado";
  await p.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(p.locator(".snippet")).toContainText("Verso revisado");
  await expect(p.locator(".controls .play")).toHaveAttribute("title", "Pausar");
  broken = true;
  await p.getByTitle("Atualizar catálogo").click();
  await expect(p.locator("output")).toContainText("última versão salva");
  await p.reload();
  await expect(p.locator(".snippet")).toContainText("Verso revisado");
});
test("configuração do catálogo com ponte Capacitor simulada", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    Object.assign(window, {
      androidBridge: {},
      Capacitor: {
        PluginHeaders: [
          { name: "Musica", methods: [{ name: "command", rtype: "promise" }] },
        ],
        nativePromise: async () => ({}),
      },
    });
  });
  const { canonical, sha } = await import("../src/domain.js");
  let { revision, ...body } = await (
    await p.request.get("./catalogo.json")
  ).json();
  body.demo = false;
  body.tracks = [];
  body.albums = [];
  await p.route("https://teste.github.io/acervo/catalogo.json", (route) =>
    route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: { ...body, revision: requireHash },
    }),
  );
  const requireHash = await sha(new TextEncoder().encode(canonical(body)));
  await p.goto("./#/artista");
  await setupPin(p);
  p.once("dialog", (d) => d.accept("https://teste.github.io/acervo/"));
  await p.getByText("Configurar catálogo do GitHub Pages").click();
  await expect(p.getByText("Acervo em preparação")).toBeVisible();
  await p.reload();
  await expect(p.getByText("Acervo em preparação")).toBeVisible();
});
test("GIF animado de álbum e faixa, inclusive offline", async ({
  page: p,
  context,
}) => {
  await p.goto("./#/musica/demo-lilas");
  await expect(p.locator(".albums img").nth(1)).toHaveAttribute(
    "src",
    /\.gif$/,
  );
  let img = p.locator(".art img").first();
  await expect(img).toHaveAttribute("src", /capa\.gif$/);
  await p.locator(".top button").last().click();
  await p.getByText("Ouvir offline", { exact: false }).click();
  await expect(p.locator("output")).toHaveText("Disponível offline");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await p.reload();
  await expect(img).toHaveAttribute("src", /^blob:/);
  await img.evaluate((e: HTMLImageElement) => e.decode());
  let first = await img.screenshot();
  await p.waitForTimeout(450);
  expect((await img.screenshot()).equals(first)).toBe(false);
});
test("título longo e texto ampliado em tela estreita", async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 680 });
  await p.goto("./#/musica/demo-mare");
  await p.locator(".title h1").waitFor();
  await p.evaluate(() => {
    document.documentElement.style.fontSize = "22px";
    document.querySelector(".title h1")!.textContent =
      "Uma longa viagem entre as casas antigas e as águas da minha terra";
  });
  await p.locator(".lyrics").scrollIntoViewIfNeeded();
  expect(await p.evaluate(() => document.body.scrollWidth)).toBe(320);
  await p.locator(".controls .play").focus();
  await expect(p.locator(".controls .play")).toBeFocused();
});
async function setupPin(p: import("@playwright/test").Page) {
  await p.getByRole("button", { name: "Administração" }).click();
  await p.getByLabel("Novo PIN").fill("483129");
  await p.getByLabel("Confirmar PIN").fill("483129");
  await p.getByRole("button", { name: "Criar PIN" }).click();
  await expect(p.getByLabel("Importar biblioteca")).toBeVisible();
}
test("favoritas separadas da administração protegida", async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("./#/favoritas");
  for (const name of ["Favoritas", "Downloads", "Histórico", "Playlists"])
    await expect(p.getByRole("heading", { name })).toBeVisible();
  await expect(
    p.getByText(/exportar biblioteca|importar biblioteca/i),
  ).toHaveCount(0);
  await p.locator("nav").getByText("Artista").click();
  await setupPin(p);
  await p.getByText("Bloquear e sair").click();
  await p.reload();
  await p.getByRole("button", { name: "Administração" }).click();
  await expect(p.locator("input[type=file]")).toHaveCount(0);
  const pin = p.locator("input[name=pin]");
  await pin.fill("999999");
  await p.getByText("Entrar", { exact: true }).click();
  await expect(p.getByText("PIN incorreto.")).toBeVisible();
  await expect(p.locator("input[type=file]")).toHaveCount(0);
  await pin.fill("483129");
  await p.getByText("Entrar", { exact: true }).click();
  const file = p.getByLabel("Importar biblioteca");
  await file.setInputFiles({
    name: "erro.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(p.getByText(/Não foi possível importar/)).toBeVisible();
  p.once("dialog", (d) => d.accept());
  await file.setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        likes: ["demo-mare"],
        lists: { Verão: ["demo-casa"] },
        history: ["demo-lilas"],
        id: "",
        queue: [],
        time: 0,
        random: false,
        repeat: 0,
        font: 22,
      }),
    ),
  });
  await expect(p.getByText("Biblioteca importada.")).toBeVisible();
  await p.getByText("Bloquear e sair").click();
  await p.locator("nav").getByText("Favoritas").click();
  await p.reload();
  await expect(p.locator(".track").first()).toContainText(
    "Quando o Mar Voltou",
  );
  await expect(p.getByText("Verão")).toBeVisible();
  await p.screenshot({ path: "artifacts/screenshots/favoritas.png" });
  await p.getByRole("button", { name: "Artista", exact: true }).click();
  await p.getByRole("button", { name: "Administração" }).click();
  await expect(p.locator("input[type=file]")).toHaveCount(0);
  await p.screenshot({ path: "artifacts/screenshots/administracao.png" });
});
test("alteração do PIN e bloqueio após cinco erros", async ({ page: p }) => {
  await p.goto("./#/artista");
  await setupPin(p);
  await p.getByText("Alterar PIN").click();
  await p.getByLabel("Novo PIN").fill("609382");
  await p.getByLabel("Confirmar PIN").fill("609382");
  await p.getByText("Salvar PIN").click();
  await expect(p.getByText("PIN alterado.")).toBeVisible();
  await p.getByText("Bloquear e sair").click();
  await p.getByRole("button", { name: "Administração" }).click();
  const submit = async (pin: string) => {
    await p.locator("input[name=pin]").fill(pin);
    await p.getByRole("button", { name: "Entrar" }).click();
    await expect(p.locator("input[name=pin]")).toHaveValue("");
  };
  for (let i = 0; i < 5; i++) await submit("483129");
  await expect(p.getByText(/Muitas tentativas/)).toBeVisible();
  await p.reload();
  await p.getByRole("button", { name: "Administração" }).click();
  await p.locator("input[name=pin]").fill("609382");
  await p.getByRole("button", { name: "Entrar" }).click();
  await expect(p.getByText(/Aguarde um minuto/)).toBeVisible();
  await expect(p.locator("input[type=file]")).toHaveCount(0);
});
