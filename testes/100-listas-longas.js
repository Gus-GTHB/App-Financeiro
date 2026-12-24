// MVP 84: lista em lotes, telas redesenhadas ao entrar, abertura na nuvem com partes juntas
const { chromium, APP } = require("./apoio");
(async () => {
  const url = APP;
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log((c ? "ok  " : "FAIL ") + n);
  const p = await b.newPage({ viewport: { width: 1100, height: 800 } });
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    const c = d.categorias.find((x) => x.tipo === "despesa");
    d.contas = [{ id: "c1", nome: "Conta A", saldoInicial: 100000000, dataSaldo: "2024-01-01" }];
    d.lancamentos = Array.from({ length: 950 }, (_, i) => {
      const dt = new Date(Date.UTC(2024, 0, 1 + i));
      return {
        id: "l" + i,
        tipo: "despesa",
        cents: 100 + i,
        data: dt.toISOString().slice(0, 10),
        catId: c.id,
        budget: c.budgetDefault || null,
        desc: "Item " + i,
        pagamento: "pix",
        contaId: "c1",
      };
    });
    localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click('.nav-tab[data-view="lancamentos"]');
  const n = () => p.locator("#lanc-table tbody tr").count();
  await p.fill("#filtro-mes", "");
  await p.waitForTimeout(100);
  ok("começa com um lote " + (await n()), (await n()) < 950);
  const tudo = async () => {
    for (let i = 0; i < 20 && (await n()) < 950; i++) {
      await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await p.waitForTimeout(80);
    }
  };
  await tudo();
  ok("rolando chega ao fim " + (await n()), (await n()) === 950);
  const nomes = await p.$$eval("#lanc-table tbody tr", (ts) => ts.map((t) => (t.textContent.match(/Item (\d+)/) || [])[1]));
  ok("sem repetir nem pular", new Set(nomes).size === 950 && nomes[0] === "949" && nomes[949] === "0");
  await p.locator("#lanc-table tbody tr", { hasText: /Item 5(?!\d)/ }).scrollIntoViewIfNeeded();
  const y = await p.evaluate(() => scrollY);
  await p
    .locator("#lanc-table tbody tr", { hasText: /Item 5(?!\d)/ })
    .locator('button:has-text("Excluir")')
    .click();
  await p.locator('dialog[open] button:has-text("Excluir")').click();
  await p.waitForTimeout(500);
  const y2 = await p.evaluate(() => scrollY);
  ok(`excluir lá embaixo não pula para o topo (${y} -> ${y2})`, Math.abs(y - y2) < 150 && (await n()) === 949);
  await p.fill("#filtro-busca", "item 94");
  await p.waitForTimeout(100);
  ok("busca acha em tudo " + (await n()), (await n()) === 19);
  await p.fill("#filtro-busca", "");
  await p.click('.nav-tab[data-view="contas"]');
  const saldo = async () => (await p.locator(".conta-card .saldo").first().textContent()).trim();
  const s1 = await saldo();
  await p.click('.nav-tab[data-view="resumo"]');
  await p.click("#aviso-desfazer button");
  await p.waitForTimeout(300);
  await p.click('.nav-tab[data-view="contas"]');
  const s2 = await saldo();
  const v = (t) => Number(t.replace(/[^\d]/g, ""));
  ok(`desfazer noutra aba aparece em Contas (${s1} -> ${s2})`, v(s1) - v(s2) === 105);
  await b.close();
  // nuvem com demora: conta quantas leituras em sequência a abertura precisa
  const b2 = await chromium.launch(),
    store = {};
  const ctx = await b2.newContext();
  const abrir = async () => {
    const q = await ctx.newPage();
    q.on("pageerror", (e) => errs.push(e.message));
    await q.goto(url);
    return q;
  };
  let demora = 0;
  await ctx.exposeFunction("__cloud", async (op, path, data) => {
    if (demora && op === "get") await new Promise((r) => setTimeout(r, demora));
    if (op === "set") store[path] = JSON.stringify(data);
    else if (op === "delete") delete store[path];
    return store[path] || null;
  });
  await ctx.addInitScript(() => {
    const snap = (s) => ({ exists: !!s, data: () => JSON.parse(s), metadata: { fromCache: false, hasPendingWrites: false } });
    const doc = (p) => ({
      get: async () => snap(await __cloud("get", p)),
      set: async (d) => {
        await __cloud("set", p, d);
      },
      delete: async () => {
        await __cloud("delete", p);
      },
      onSnapshot: (cb) => {
        __cloud("get", p).then((s) => cb(snap(s)));
        return () => {};
      },
    });
    window.claude = {
      use: async (k) =>
        k === "db" ? { collection: (base) => ({ doc: (id) => doc(base + "/" + id) }) } : k === "user" ? { id: async () => "u1" } : null,
    };
  });
  const q = await abrir();
  await q.waitForTimeout(500);
  await q.click('.nav-tab[data-view="contas"]');
  await q.click("#btn-new-conta");
  await q.waitForTimeout(200);
  await q.fill("dialog[open] input[type=text]", "Conta Nuvem");
  await q.click("dialog[open] [type=submit]");
  await q.waitForTimeout(2000);
  const partes = JSON.parse(store["data/users/u1/meta"] || '{"partes":[]}').partes.length;
  ok("gravou na nuvem em " + partes + " partes", partes > 5);
  await q.close();
  demora = 150;
  const t0 = Date.now();
  const r = await abrir();
  await r.waitForFunction(() => /Dados salvos na sua conta/.test(document.getElementById("storage-pill").textContent), null, { timeout: 30000 });
  ok("lê as partes da nuvem ao mesmo tempo, não uma a uma", Date.now() - t0 < demora * partes);
  await r.click('.nav-tab[data-view="contas"]');
  ok("dados da nuvem na tela", /Conta Nuvem/.test(await r.textContent("#contas-list")));
  console.log("errs", errs);
  await b2.close();
})();
