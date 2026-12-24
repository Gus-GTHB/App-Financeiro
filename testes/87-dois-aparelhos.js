const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  let f = 0;
  const ok = (n, c) => {
    if (!c) f++;
    console.log(c ? "ok  " : "FAIL", n);
  };
  const store = {};
  const off = {};
  const lento = {};
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  async function abrir(nome, ctx) {
    if (!ctx) {
      ctx = await b.newContext({ viewport: { width: 1100, height: 900 } });
      await ctx.exposeFunction("__cloud", async (who, op, path, data) => {
        const l = lento[who];
        if (l && op === "set" && (path.endsWith("meta") ? l.meta : l.partes)) await espera(path.endsWith("meta") ? l.meta : l.partes);
        if (off[who]) throw new Error("offline");
        if (op === "set") store[path] = JSON.stringify(data);
        else if (op === "delete") delete store[path];
        return store[path] || null;
      });
      await ctx.addInitScript((n) => {
        const snap = (s) => ({ exists: !!s, data: () => JSON.parse(s), metadata: { fromCache: false, hasPendingWrites: false } });
        window.__cbs = [];
        const doc = (p) => ({
          get: async () => snap(await __cloud(n, "get", p)),
          set: async (d) => {
            await __cloud(n, "set", p, d);
          },
          delete: async () => {
            await __cloud(n, "delete", p);
          },
          onSnapshot: (cb) => {
            window.__cbs.push([p, cb]);
            __cloud(n, "get", p).then((s) => cb(snap(s)));
            return () => {};
          },
        });
        window.__push = async () => {
          for (const [p, cb] of window.__cbs) cb(snap(await __cloud(n, "get", p)));
        };
        window.claude = {
          use: async (k) =>
            k === "db" ? { collection: (base) => ({ doc: (id) => doc(base + "/" + id) }) } : k === "user" ? { id: async () => "u1" } : null,
        };
      }, nome);
    }
    const p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(APP);
    await p.waitForTimeout(700);
    return p;
  }
  const pronto = async (p) => {
    await p.waitForTimeout(900);
    if (!lento.A)
      await p.waitForFunction(() => !/Salvando|Carregando/.test(document.getElementById("storage-pill").textContent), null, { timeout: 20000 });
    await p.waitForTimeout(400);
  };
  const rec = async (p, desc, valor) => {
    await p.click("[data-view=lancamentos]");
    await p.click('#view-lancamentos button:has-text("Adicionar receita")');
    await p.waitForTimeout(500);
    await p.fill("#rec-valor", valor);
    await p.fill("#rec-desc", desc);
    await p.selectOption("#rec-cat", { label: "Salário" });
    await p.click("#form-rec button[type=submit]:not(#btn-save-rec-outra)");
    await pronto(p);
  };
  const nuvem = () => {
    const m = JSON.parse(store["data/users/u1/meta"]);
    const o = {};
    m.partes
      .map((id) => JSON.parse(store["data/users/u1/" + id]))
      .sort((a, c) => a.n - c.n)
      .forEach((x) => (o[x.k] = (o[x.k] || "") + x.s));
    return JSON.parse(o.lancamentos);
  };
  const lista = () =>
    nuvem()
      .map((l) => l.desc + ":" + l.cents)
      .sort()
      .join(" ");
  const tela = async (p) => {
    await p.click("[data-view=lancamentos]");
    await p.waitForTimeout(150);
    return p.textContent("#lanc-table");
  };
  const A = await abrir("A");
  await rec(A, "Base", "10,00");
  const B = await abrir("B");
  ok("B abre com o que A salvou", /Base/.test(await tela(B)));
  await rec(A, "DoA", "20,00");
  await rec(B, "DoB", "30,00");
  console.log("  ", lista());
  ok("os dois lançamentos ficam", lista() === "Base:1000 DoA:2000 DoB:3000");
  ok("B passa a mostrar o de A", /DoA/.test(await tela(B)));
  await A.evaluate(() => __push());
  await A.waitForTimeout(3000);
  ok("A recebe o de B", /DoB/.test(await tela(A)));
  // excluir em A não volta quando B salva sem ter visto
  await A.locator("#lanc-table tr", { hasText: "Base" }).locator('button:has-text("Excluir")').click();
  await A.locator('dialog[open] button:has-text("Excluir")').click();
  await pronto(A);
  await rec(B, "DoB2", "40,00");
  console.log("  ", lista());
  ok("excluído continua excluído", lista() === "DoA:2000 DoB2:4000 DoB:3000");
  // mesmo lançamento editado nos dois: vale o que salvou por último, sem duplicar
  await A.evaluate(() => __push());
  await A.waitForTimeout(3000);
  const editar = async (p, d, v) => {
    await p.click("[data-view=lancamentos]");
    await p.locator("#lanc-table tr", { hasText: d }).first().locator('button:has-text("Editar")').click();
    await p.waitForTimeout(500);
    await p.fill("#rec-valor", v);
    await p.click("#form-rec button[type=submit]:not(#btn-save-rec-outra)");
    await pronto(p);
  };
  await editar(A, "DoA", "21,00");
  await editar(B, "DoA", "22,00");
  console.log("  ", lista());
  ok("sem duplicar", lista() === "DoA:2200 DoB2:4000 DoB:3000");
  // sem conexão: o que ficou pendente se junta ao abrir de novo
  await B.evaluate(() => __push());
  await A.evaluate(() => __push());
  await A.waitForTimeout(3000);
  off.B = true;
  await rec(B, "SemRede", "50,00");
  await rec(A, "Depois", "60,00");
  off.B = false;
  const B2 = await abrir("B", B.context());
  await B2.waitForTimeout(4000);
  console.log("  ", lista());
  ok("pendente e novo ficam os dois", /SemRede/.test(lista()) && /Depois/.test(lista()) && nuvem().length === 5);
  // um aparelho grava enquanto o outro ainda está subindo os dados
  await B2.evaluate(() => __push());
  await A.evaluate(() => __push());
  await A.waitForTimeout(3000);
  lento.A = { partes: 1500 };
  await rec(A, "Lento", "70,00");
  await rec(B2, "Meio", "80,00");
  await A.waitForTimeout(12000);
  console.log("  ", lista());
  ok("grava no meio do envio do outro: ficam os dois", /Lento/.test(lista()) && /Meio/.test(lista()));
  // os dois publicam quase juntos, sem um ver o outro
  await B2.evaluate(() => __push());
  await A.evaluate(() => __push());
  await A.waitForTimeout(3000);
  lento.A = { meta: 2500 };
  await rec(A, "Cruz1", "90,00");
  await rec(B2, "Cruz2", "91,00");
  await A.waitForTimeout(8000);
  lento.A = null;
  await B2.evaluate(() => __push());
  await B2.waitForTimeout(6000);
  console.log("  ", lista());
  ok("publicação cruzada se recupera", /Cruz1/.test(lista()) && /Cruz2/.test(lista()));
  console.log("ERRS", errs, "falhas", f);
  await b.close();
})();
