const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1300 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(300);
  // simula dados antigos sem classeRec
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    d.categorias.forEach((c) => delete c.classeRec);
    delete d.migracoes.classeRec;
    localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
  });
  await p.reload();
  await p.waitForTimeout(300);
  console.log(
    await p.evaluate(() =>
      JSON.parse(localStorage.getItem("financas-mvp-v2"))
        .categorias.filter((c) => c.tipo === "receita")
        .map((c) => c.nome + ":" + (c.classeRec || "-"))
        .join(", "),
    ),
  );
  // add receitas via data
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    const m = new Date().toISOString().slice(0, 7);
    const cat = (n) => d.categorias.find((c) => c.tipo === "receita" && c.nome === n);
    [
      ["Salário", 500000],
      ["Outras Receitas", 30000],
      ["Férias", 100000],
      ["Resgate de investimento", 20000],
    ].forEach(([n, v], i) =>
      d.lancamentos.push({ id: "rx" + i, tipo: "receita", cents: v, data: m + "-10", catId: cat(n).id, categoria: n, desc: "t", budget: null }),
    );
    localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
  });
  await p.reload();
  await p.waitForTimeout(300);
  console.log("RESUMO", (await p.textContent("#income-by-classe")).replace(/\s+/g, " "));
  // editar categoria Outras Receitas -> extra
  await p.click("[data-view=categorias]");
  await p.waitForTimeout(100);
  await (await p.$$("#cat-seg-switch button"))[1].click();
  await p.waitForTimeout(100);
  await p.click('#cat-list-income .ct-nome:text-is("Outras Receitas")');
  await p.waitForTimeout(150);
  console.log(
    "DLG grupo",
    await p.$eval("#cat-grupo", (s) => s.options[s.selectedIndex].text),
    "classe hidden",
    await p.$eval("#cat-classe-rec-wrap", (e) => e.hidden),
  );
  await p.selectOption("#cat-classe-rec", "extra");
  await p.click("#btn-save-cat");
  await p.waitForTimeout(150);

  console.log("LIST", (await p.textContent("#cat-list-income")).replace(/\s+/g, " ").slice(0, 300));
  await p.click("[data-view=resumo]");
  await p.waitForTimeout(100);
  console.log("RESUMO2", (await p.textContent("#income-by-classe")).replace(/\s+/g, " "));
  await p.click("#btn-analisar-mes");
  await p.waitForTimeout(300);
  const t = await p.evaluate(() => document.body.innerText);
  console.log("ANAL", (t.match(/Receitas por classificação[\s\S]{0,120}/g) || []).pop());
  console.log(errs);
  await b.close();
})();
