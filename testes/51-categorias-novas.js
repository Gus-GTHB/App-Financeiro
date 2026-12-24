const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 850 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(500);
  await p.click("[data-view=categorias]");
  await p.waitForTimeout(150);
  await p.click("#cat-seg-receita");
  await p.waitForTimeout(100);
  await p.click("#cat-list-income details[data-t=variavel] .ct-add-g");
  await p.fill("#ct-dlg-v", "Investimentos");
  await p.click("#ct-dlg-ok");
  await p.waitForTimeout(150);
  await p.click('#cat-list-income .ct-grupo:has(.ct-g-nome:text-is("Investimentos")) .ct-add');
  await p.waitForTimeout(150);
  console.log(
    "grupo",
    await p.$eval("#cat-grupo", (s) => s.options[s.selectedIndex].text),
    "classe hidden",
    await p.$eval("#cat-classe-rec-wrap", (e) => e.hidden),
    "budget hidden",
    await p.$eval("#cat-budget-wrap", (e) => e.hidden),
  );
  await p.fill("#cat-nome", "Cripto");
  await p.click("#btn-save-cat");
  await p.waitForTimeout(150);
  console.log(
    "nova",
    await p.evaluate(() => {
      const c = JSON.parse(localStorage.getItem("financas-mvp-v2")).categorias.find((c) => c.nome === "Cripto");
      return c.classeRec + " " + c.grupoId;
    }),
  );
  await p.screenshot({ path: temp("m1.png") });
  // despesa: nova categoria em Adicionais > Lazer
  await p.click("#cat-seg-despesa");
  await p.waitForTimeout(100);
  await p.click('#cat-list-expense details[data-t=adicional] .ct-grupo:has(.ct-g-nome:text-is("Lazer")) .ct-add');
  await p.waitForTimeout(150);
  console.log(
    "grupoD",
    await p.$eval("#cat-grupo", (s) => s.options[s.selectedIndex].text),
    "budget hidden",
    await p.$eval("#cat-budget-wrap", (e) => e.hidden),
  );
  await p.fill("#cat-nome", "Livros");
  await p.click("#btn-save-cat");
  await p.waitForTimeout(150);
  console.log(
    "novaD",
    await p.evaluate(() => {
      const c = JSON.parse(localStorage.getItem("financas-mvp-v2")).categorias.find((c) => c.nome === "Livros");
      return c.budgetDefault;
    }),
  );
  // form receita
  await p.evaluate(() => document.querySelector("#btn-new-rec").click());
  await p.waitForTimeout(200);
  console.log("REC opts", await p.$$eval("#rec-cat optgroup", (g) => g.map((x) => x.label + ":" + x.children.length)));
  await p.keyboard.press("Escape");
  // busca
  await p.fill("#ct-busca", "deliv");
  await p.waitForTimeout(100);
  console.log("BUSCA", (await p.textContent("#cat-list-expense")).replace(/\s+/g, " "));
  await p.fill("#ct-busca", "");
  await p.evaluate(() => {
    document.documentElement.setAttribute("data-mode", "dark");
  });
  await p.click("#cat-seg-receita");
  await p.waitForTimeout(100);
  await p.screenshot({ path: temp("m2.png") });
  console.log("ERRS", errs);
  await b.close();
})();
