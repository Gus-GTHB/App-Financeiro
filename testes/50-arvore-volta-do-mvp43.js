const { chromium, APP, lerDado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1400 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  const antes = lerDado("arvore-antes.json");
  await p.addInitScript((d) => {
    if (!localStorage.getItem("financas-mvp-v2")) localStorage.setItem("financas-mvp-v2", d);
  }, lerDado("arvore-mvp43.json"));
  await p.goto(APP);
  await p.waitForTimeout(600);
  const depois = await p.evaluate(() => localStorage.getItem("financas-mvp-v2"));
  const A = JSON.parse(antes),
    D = JSON.parse(depois);
  const sig = (db) =>
    JSON.stringify({
      c: db.categorias
        .map((c) => [c.id, c.nome, c.grupoId, c.budgetDefault || null, c.classeRec || null, !!c.movimentacaoCapital, c.meta || null])
        .sort(),
      g: db.grupos.map((g) => [g.id, g.nome, g.classif || null]).sort(),
      l: db.lancamentos.map((l) => [l.id, l.catId, l.budget || null, l.categoria || null]),
      p: db.pulados.map((x) => [x.id, x.catId]),
    });
  console.log("VOLTOU igual?", sig(A) === sig(D), D.migracoes.estrutura2, !!D.config.estruturaAntes);
  await p.evaluate(() => {
    const i = document.querySelector("#resumo-mes");
    i.value = "2026-12";
    i.dispatchEvent(new Event("change"));
  });
  console.log("KPI", await p.textContent("#kpi-expense"));
  await p.click("[data-view=categorias]");
  await p.waitForTimeout(200);
  await p.click(".ct-cat[data-c=cpets] .ct-menu-btn");
  await p.click('#ct-pop button:has-text("Juntar")');
  await p.selectOption("#ct-dlg-v", { label: "Outros › Avulsas" });
  await p.click("#ct-dlg-ok");
  await p.waitForTimeout(150);
  console.log("JUNTOU", await p.textContent("#ct-undo"));
  await p.click("#ct-undo-b");
  await p.waitForTimeout(150);
  await p.screenshot({ path: temp("c.png") });
  await p.click("#cat-seg-receita");
  await p.waitForTimeout(150);
  console.log("REC", (await p.textContent("#cat-list-income")).replace(/\s+/g, " ").slice(0, 700));
  await p.screenshot({ path: temp("d.png"), fullPage: true });
  console.log("ERRS", errs);
  await b.close();
})();
