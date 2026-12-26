// Selic e IPCA na barra do topo, ao lado do olho: vêm do banco do Artifact (gravados pela tarefa agendada) e mostram a data.
const { chromium, APP, temp } = require("./apoio");
const BOM = { conferidoEm: "2026-12-23", selic: { valor: 12.5, desde: "2026-11-05" }, ipca: { acum12: 4.1, mes: -0.05, ref: "2026-11" } };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const abrir = async (indice, viewport = { width: 1300, height: 900 }) => {
    const ctx = await b.newContext({ viewport });
    if (indice !== undefined)
      await ctx.addInitScript((ind) => {
        const snap = (d) => ({ exists: !!d, data: () => d, metadata: { fromCache: false, hasPendingWrites: false } });
        const doc = (p) => ({
          get: async () => snap(null),
          set: async () => {},
          delete: async () => {},
          onSnapshot: (cb, erro) => {
            if (p !== "indices/atual") setTimeout(() => cb(snap(null)));
            else if (ind === "erro") setTimeout(() => erro(new Error("sem acesso")));
            else {
              window.__indice = (d) => cb(snap(d));
              setTimeout(() => cb(snap(ind)));
            }
            return () => {};
          },
        });
        const db = { doc, collection: (base) => ({ doc: (id) => doc(base + "/" + id) }) };
        window.claude = { use: async (k) => (k === "db" ? db : k === "user" ? { id: async () => "u1" } : null) };
      }, indice);
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(APP);
    await p.waitForTimeout(700);
    return p;
  };
  const texto = async (p) => {
    await p.click("#indices");
    const t = (await p.innerText("#ind-det")).replace(/\s+/g, " ").trim();
    await p.click("#dlg-indices [data-dialog-close]");
    return (await p.innerText("#indices")).replace(/\s+/g, " ").trim() + " | " + t;
  };
  const some = async (p) => !(await p.isVisible("#indices"));

  const p = await abrir(BOM);
  console.log("  ", await texto(p));
  ok("aparece no topo", await p.isVisible("#indices"));
  await p.click("[data-view=contas]");
  ok("continua nas outras abas", await p.isVisible("#indices"));
  await p.click("[data-view=resumo]");
  await p.screenshot({ path: temp("111-pc.png") });
  await p.evaluate((d) => __indice(d), { ...BOM, selic: { valor: 12, desde: "2026-12-24" }, conferidoEm: "2026-12-24" });
  console.log("  ", await texto(p));
  ok("valor novo entra sem recarregar", /12,00%/.test(await texto(p)));
  await p.evaluate(() => __indice({ selic: { valor: "<b>9</b>" } }));
  ok("dado estragado não troca o que está na tela", /12,00%/.test(await texto(p)));
  ok("não entra nos dados da pessoa", !(await p.evaluate(() => JSON.stringify({ ...localStorage }))).includes("acum12"));

  const v = await abrir({ ...BOM, conferidoEm: "2026-12-10" });
  console.log("  ", await texto(v));
  ok("parado há dias: avisa", /Sem atualização desde 10\/12\/2026/.test(await texto(v)));
  ok("sem valor gravado: não aparece", await some(await abrir(null)));
  ok("erro ao ler: não aparece", await some(await abrir("erro")));
  ok("fora do Claude: não aparece", await some(await abrir(undefined)));

  // Celular em pé, estreito e deitado: tudo dentro da tela e sem um botão por cima do outro.
  const telas = [["em pé", 390, 844], ["médio", 360, 740], ["estreito", 320, 640], ["deitado", 844, 390], ["deitado pequeno", 667, 375]];
  for (const [nome, width, height, dia] of telas.flatMap((t) => [[...t, "2026-12-23"], [t[0] + ", com aviso", t[1], t[2], "2026-12-10"]])) {
    const c = await abrir({ ...BOM, conferidoEm: dia }, { width, height });
    await c.screenshot({ path: temp(`111-${width}-${dia.slice(-2)}.png`) });
    ok(
      `celular ${nome}: cabe`,
      await c.evaluate(() => {
        const r = ["#indices", "#btn-olho", "#btn-cores", "#theme-toggle", ".app-header h1"].map((x) => document.querySelector(x).getBoundingClientRect());
        const bate = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const h1 = document.querySelector(".app-header h1");
        return h1.scrollWidth <= h1.clientWidth && document.documentElement.scrollWidth <= innerWidth && r.every((a, i) => a.width > 0 && a.right <= innerWidth && r.every((b, k) => k <= i || !bate(a, b)));
      }),
    );
  }
  console.log("erros:", errs.length ? errs : "nenhum");
  await b.close();
})();
