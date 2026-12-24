const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const p = await (await b.newContext()).newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date("2026-12-20T12:00:00") });
  await p.goto(APP);
  await p.clock.runFor(500);
  await p.evaluate(() => {
    const d = JSON.parse(localStorage["financas-mvp-v2"]);
    d.contas = [
      { id: "c", nome: "Corrente", saldoInicial: 0, dataSaldo: "2020-01-01" },
      { id: "i", nome: "Invest", saldoInicial: 0, dataSaldo: "2020-01-01", tipo: "investimento" },
    ];
    const t = (id, data, cents, desc, r) => ({ id, origem: r ? "i" : "c", destino: r ? "c" : "i", cents, data, desc });
    d.transfs = [
      t("a", "2025-12-10", 9999, "CDB X"),
      t("b", "2026-03-10", 1000, "CDB X"),
      t("c", "2026-11-10", 2000, "LCI Y"),
      t("d", "2026-12-10", 3000, "CDB X"),
      t("e", "2026-12-11", 500, "CDB X", 1),
    ];
    d.lancamentos = [{ id: "l", tipo: "despesa", cents: 100, data: "2026-12-01", catId: "c-sem-categoria", desc: "Loja" }];
    localStorage["financas-mvp-v2"] = JSON.stringify(d);
  });
  await p.reload();
  await p.clock.runFor(500);
  const abre = async (re) => {
    await p.locator("button.cat-click", { hasText: re }).first().click();
    await p.clock.runFor(200);
    return p.textContent("#dlg-drill");
  };
  let t = await abre(/Invest/);
  ok("sem comparação nem setas", !/Comparar com|▲|▼|novembro de 2026/.test(t));
  ok("total do ano até o mês", /Investido em 2026, até dezembro: R\$\s60,00/.test(t));
  ok("movimento só do ano aparece", /LCI Y/.test(t));
  await p.locator("#drill-body tr.loja").first().click();
  await p.clock.runFor(200);
  t = await p.textContent("#dlg-drill");
  ok("dentro também sem comparação", !/Comparar|▲|▼|Em novembro/.test(t) && /até dezembro: R\$\s40,00/.test(t));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: temp("s98.png") });
  await p.keyboard.press("Escape");
  await p.evaluate(() => document.querySelector("#dlg-drill").close());
  t = await abre(/Sem categoria/);
  ok("despesa continua comparando", /Comparar com/.test(t));
  console.log("errs", errs);
  await b.close();
})();
