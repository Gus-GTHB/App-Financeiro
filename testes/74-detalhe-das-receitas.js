const { chromium, APP, lerDado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const ctx = await b.newContext({ viewport: { width: 1300, height: 1000 } });
  await ctx.addInitScript((d) => {
    if (!localStorage.getItem("financas-mvp-v2")) localStorage.setItem("financas-mvp-v2", d);
  }, lerDado("receitas.json"));
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(500);
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  console.log("   ", await T("#income-by-cat"));
  await p.locator("#income-by-cat").scrollIntoViewIfNeeded();
  await p.screenshot({ path: temp("r0.png") });
  const cat = (n) => p.locator("#income-by-cat .cat-click", { hasText: n }).click();
  await cat("FII");
  await p.waitForTimeout(100);
  console.log("   ", await T("#dlg-drill"));
  await p.screenshot({ path: temp("r1.png") });
  ok(
    "sobe em verde",
    (await p.locator("#drill-body .drill-down", { hasText: "▲" }).count()) > 0 && (await p.locator("#drill-body tr.loja").count()) === 3,
  );
  await p.locator("#drill-body tr.loja", { hasText: "Alfa" }).click();
  await p.waitForTimeout(100);
  console.log("   ", await T("#dlg-drill"));
  await p.screenshot({ path: temp("r2.png") });
  ok("entra todo mês", /Entra todo mês/.test(await T("#drill-body")));
  await p.locator('#drill-body button:has-text("Editar")').first().click();
  await p.waitForTimeout(150);
  ok("edita a receita", (await p.isVisible("#dlg-rec")) && /Editar receita/.test(await T("#dlg-rec-title")));
  await p.fill("#rec-valor", "200,00");
  await p.click("#form-rec button[type=submit]:not(#btn-save-rec-outra)");
  await p.waitForTimeout(200);
  ok("detalhe atualiza", /200,00/.test(await T("#drill-body")));
  await p.locator('#drill-body button:has-text("Revisar")').first().click();
  await p.waitForTimeout(100);
  ok("revisar marca", (await p.locator("#drill-body .tag-rev").count()) === 1);
  await p.click("#dlg-drill [data-dialog-close]");
  await cat("Salário");
  await p.locator("#drill-body tr.loja").first().click();
  ok("referência", /referente a novembro/.test(await T("#drill-body")));
  await p.click("#dlg-drill [data-dialog-close]");
  await p.locator("#income-by-classe .cat-click", { hasText: "Extra" }).click();
  console.log("   ", await T("#dlg-drill"));
  ok("extra compara", /Venda do monitor/.test(await T("#drill-body")));
  await p.click("#dlg-drill [data-dialog-close]");
  await p.locator("#expense-by-cat .cat-click, #by-cat .cat-click, #view-resumo .cat-click", { hasText: "Aluguel" }).first().click();
  ok(
    "despesa segue igual",
    /Loja ou descrição/.test(await T("#drill-body")) && !(await p.$eval("#dlg-drill", (d) => d.classList.contains("is-receita"))),
  );
  await p.click("#dlg-drill [data-dialog-close]");
  await p.click("#mode-competencia");
  await cat("Adiantamento");
  ok("competência", /Competência/.test(await T("#drill-sub")));
  await p.click("#dlg-drill [data-dialog-close]");
  await p.click("#mode-caixa").catch(() => {});
  await p.click("#theme-toggle");
  await p.setViewportSize({ width: 390, height: 844 });
  await cat("FII");
  await p.waitForTimeout(400);
  await p.screenshot({ path: temp("r3.png") });
  ok(
    "janela cabe no celular",
    await p.evaluate(() => {
      const d = document.querySelector("#dlg-drill");
      return d.scrollWidth <= d.clientWidth + 1;
    }),
  );
  await p.locator("#drill-body tr.loja").first().click();
  await p.waitForTimeout(100);
  await p.screenshot({ path: temp("r4.png") });
  ok(
    "lançamentos cabem no celular",
    await p.evaluate(() => {
      const d = document.querySelector("#dlg-drill");
      return d.scrollWidth <= d.clientWidth + 1;
    }),
  );
  ok("390", await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  await p.evaluate(() => {
    const k = "financas-mvp-v2",
      d = JSON.parse(localStorage[k]);
    const c = d.categorias.find((c) => c.nome === "Salário");
    d.lancamentos = d.lancamentos.filter((l) => l.catId !== c.id);
    d.lancamentos.push(
      { id: "a", tipo: "receita", cents: 100, data: "2026-12-05", categoria: "Salário", catId: null, desc: "Salário dez/2026" },
      { id: "b", tipo: "receita", cents: 90, data: "2026-11-05", categoria: "Salário", catId: null, desc: "Salario nov 05/11" },
      { id: "c", tipo: "receita", cents: 80, data: "2026-12-06", categoria: "Categoria antiga", desc: "" },
    );
    localStorage[k] = JSON.stringify(d);
  });
  await p.reload();
  await p.waitForTimeout(400);
  await cat("Salário");
  ok("antiga sem id; meses juntos", (await p.locator("#drill-body tr.loja").count()) === 1 && /1,00.*0,90/.test(await T("#drill-body tr.loja")));
  await p.click("#dlg-drill [data-dialog-close]");
  await cat("Categoria antiga");
  ok("categoria que não existe mais", /Sem descrição/.test(await T("#drill-body")));
  console.log("ERRS", errs);
  await b.close();
})();
