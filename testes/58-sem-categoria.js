const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1800 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.stack));
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(400);
  // lançamento antigo órfão (sem categoria) e migração refeita
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    db.lancamentos.push({ id: "o1", tipo: "despesa", cents: 1500, data: "2026-10-10", catId: "", desc: "Antiga sem cat" });
    delete db.migracoes.semcat;
    db.cartoes = [{ id: "cnu", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  let D = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  console.log("MIGROU", D.lancamentos.find((l) => l.id === "o1").catId, D.categorias.filter((c) => c.id === "c-sem-categoria").length);
  // importar fatura com lojas desconhecidas
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.waitForTimeout(150);
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  await p.setInputFiles("#imp-file", dado("faturas/lojas-novas.ofx"));
  await p.waitForTimeout(400);
  console.log("INFO", (await T("#imp-info")).slice(0, 330));
  await p.click("#imp-go");
  await p.waitForTimeout(600);
  console.log("ERR", await T("#err-imp-geral"), "| RES", (await T("#imp-result")).slice(0, 400));
  await p.keyboard.press("Escape");
  D = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  console.log(
    "SEMCAT",
    D.lancamentos.filter((l) => l.catId === "c-sem-categoria").map((l) => l.desc + ":" + l.cents),
  );
  await p.click("[data-view=resumo]");
  await p.evaluate(() => {
    const i = document.querySelector("#resumo-mes");
    i.value = "2026-12";
    i.dispatchEvent(new Event("change"));
  });
  await p.waitForTimeout(200);
  console.log("AVISO", await p.isVisible("#semcat-aviso"), await T("#semcat-aviso-t"), "| KPI", await T("#kpi-expense"));
  console.log("BYCAT", (await T("#expense-by-cat")).slice(0, 200));
  await p.click("#semcat-ver");
  await p.click("#semcat-lanc");
  await p.waitForTimeout(250);
  const rows = await p.$$eval("#lanc-tbody tr, #lanc-list tbody tr", (t) => t.map((r) => r.textContent.replace(/\s+/g, " ").trim().slice(0, 60)));
  console.log("LISTA", rows);
  // editar uma Zyqx -> Supermercado, confbiar as outras
  const id = D.lancamentos.find((l) => l.desc.startsWith("Zyqx") && l.catId === "c-sem-categoria").id;
  await p.evaluate((i) => {
    const b = [...document.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === "Editar" && b.closest("tr") && b.closest("tr").textContent.includes("Zyqx"),
    );
    b.click();
  }, id);
  await p.waitForTimeout(200);
  const sup = await p.evaluate(() => [...document.querySelectorAll("#lanc-cat option")].find((o) => o.textContent === "Supermercado").value);
  await p.selectOption("#lanc-cat", sup);
  await p.click("#btn-save-lanc");
  await p.waitForTimeout(500);
  console.log("CONFIRM", await p.isVisible("#dlg-confirm"), await T("#confirm-msg"));
  await p.click("#confirm-ok");
  await p.waitForTimeout(300);
  D = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  console.log(
    "DEPOIS",
    D.lancamentos.filter((l) => l.desc.startsWith("Zyqx")).map((l) => l.catId === sup),
    "semcat restantes",
    D.lancamentos.filter((l) => l.catId === "c-sem-categoria").length,
  );
  console.log("METAS tem semcat?", await p.evaluate(() => document.querySelector("#metas-list")?.textContent.includes("Sem categoria")));
  console.log("ERRS", errs);
  await b.close();
})();
