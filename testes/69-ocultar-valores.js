const { devices } = require("playwright");
const { chromium, APP, dado, temp } = require("./apoio");
const fs = require("fs");
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1300, height: 1000 } });
  const p = await c.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.stack));
  const demo = fs.readFileSync(dado("demo.json"), "utf8");
  await p.goto(APP);
  await p.waitForTimeout(300);
  await p.evaluate((d) => {
    const db = JSON.parse(d);
    const k = db.categorias.find((x) => x.tipo === "despesa");
    k.meta = 50000;
    db.contas = [{ id: "cbb", nome: "BB", saldoInicial: 100000, dataSaldo: "2026-01-01" }];
    db.pessoas = [{ id: "pa", nome: "Ana", saldoInicial: 12345, dataSaldo: "2026-01-01" }];
    db.lancamentos.push({ id: "zz1", tipo: "despesa", data: "2026-12-05", desc: "Teste conta", cents: 4321, catId: k.id, contaId: "cbb" });
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  }, demo);
  await p.reload();
  await p.waitForTimeout(500);
  const vis = () =>
    p.evaluate(() => {
      const r = [];
      const w = document.createTreeWalker(document.body, 4);
      while (w.nextNode()) {
        const n = w.currentNode;
        if (/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName) || n.parentElement.closest(".valor-bolinhas")) continue;
        if (/R\$\s?-?\d/.test(n.data)) r.push(n.data.trim().slice(0, 60));
      }
      document.querySelectorAll("[title]").forEach((e) => {
        if (/R\$\s?\d/.test(e.title)) r.push("title:" + e.title);
      });
      return r;
    });
  const snap = () => p.evaluate(() => document.body.innerText);
  const dados = () => p.evaluate(() => localStorage.getItem("financas-mvp-v2"));
  const ok = (n, v) => console.log(v ? "ok  " : "FAIL", n);
  const t0 = await snap(),
    d0 = await dados();
  ok("valores visíveis no início", (await vis()).length > 10);
  await p.click("#btn-olho");
  ok("ocultou resumo", (await vis()).length === 0);
  ok("rótulo", (await p.getAttribute("#btn-olho", "aria-label")) === "Mostrar valores");
  await p.screenshot({ path: temp("o1.png") });
  await p.click("#btn-olho");
  ok("volta idêntico", (await snap()) === t0);
  await p.click("#btn-olho");
  for (const v of ["lancamentos", "contas", "pessoas", "patrimonio", "categorias", "metas", "virada", "resumo"]) {
    await p.click(`.nav-tab[data-view=${v}]`);
    await p.waitForTimeout(150);
    const r = await vis();
    ok("aba " + v + " (" + (await p.locator("#view-" + v + " .valor-bolinhas").count()) + " ocultos)", r.length === 0);
    await p.screenshot({ path: temp("ab-" + v + ".png") });
    const solto = await p.evaluate(() => {
      const o = [],
        w = document.createTreeWalker(document.querySelector(".view:not([hidden])") || document.body, 4);
      while (w.nextNode()) {
        const n = w.currentNode,
          q = n.parentElement;
        if (q.closest(".valor-bolinhas,script,style") || !q.getClientRects().length) continue;
        if (/\d,\d\d(?!%)|\d (mil|mi)\b/.test(n.data)) o.push(n.data.trim().slice(0, 60));
      }
      return o;
    });
    ok("nada solto em " + v + " " + solto.join("|"), !solto.length);
    if (r.length) console.log(r.slice(0, 4));
  }
  await p.click("#btn-analisar-mes");
  await p.waitForTimeout(300);
  ok("analise oculta", (await vis()).length === 0);
  await p.screenshot({ path: temp("o2.png") });
  await p.click("#dlg-analise [data-olho]");
  ok("olho da análise mostra", (await vis()).length > 10);
  await p.click("#dlg-analise [data-olho]");
  await p.keyboard.press("Escape");
  await p.click('#view-resumo button:has-text("Aluguel"), #view-resumo [role=button]:has-text("Aluguel")').catch(() => console.log("sem drill"));
  await p.waitForTimeout(300);
  ok("drill oculto", (await vis()).length === 0);
  await p.screenshot({ path: temp("o7.png") });
  await p.keyboard.press("Escape");
  // salvar com valores ocultos
  await p.click(".nav-tab[data-view=lancamentos]");
  await p.locator("#view-lancamentos tr", { hasText: "Teste conta" }).locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(150);
  await p.waitForTimeout(100);
  await p.screenshot({ path: temp("o6.png") });
  ok("campo do form borrado", (await p.$eval("#lanc-valor", (i) => getComputedStyle(i).color)) === "rgba(0, 0, 0, 0)");
  ok("form tem o valor", (await p.inputValue("#lanc-valor")) === "43,21");
  await p.fill("#lanc-desc", "Teste conta 2");
  await p.click("#form-lanc button[type=submit]");
  await p.waitForTimeout(300);
  ok("valor salvo intacto", JSON.parse(await dados()).lancamentos.find((l) => l.id === "zz1").cents === 4321);
  ok("sem máscara nos dados", !/••••|888/.test(await dados()));
  ok("lista segue oculta", (await vis()).length === 0);
  // campos da tela
  await p.click(".nav-tab[data-view=metas]");
  const f = p.locator("#view-metas input[inputmode=decimal]");
  const sec = async () =>
    f.evaluateAll((x) =>
      x
        .filter((i) => i.value)
        .map((i) => getComputedStyle(i).color)
        .join(),
    );
  ok("meta borrada " + (await sec()), (await sec()).includes("rgba(0, 0, 0, 0)"));
  // importação
  await p.click(".nav-tab[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", "cbb");
  await p.setInputFiles("#imp-file", dado("extratos/pix-pessoa.ofx"));
  await p.waitForTimeout(500);
  ok("import oculto", (await vis()).length === 0);
  await p.click("#dlg-import [data-olho]");
  ok("import mostra", (await p.innerText("#imp-preview")).includes("R$ 50,00"));
  await p.screenshot({ path: temp("o3.png") });
  await p.click("#dlg-import [data-olho]");
  await p.keyboard.press("Escape");
  await p.reload();
  await p.waitForTimeout(500);
  ok("lembra ao reabrir", (await vis()).length === 0);
  await p.click("#theme-toggle");
  await p.waitForTimeout(500);
  await p.screenshot({ path: temp("o4.png") });
  await p.click("#btn-olho");
  await p.reload();
  await p.waitForTimeout(400);
  ok("lembra mostrar", (await vis()).length > 10);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click("#btn-olho");
  await p.screenshot({ path: temp("o5.png") });
  ok("sem rolagem lateral", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("ERRS", errs);
  await b.close();
})();
