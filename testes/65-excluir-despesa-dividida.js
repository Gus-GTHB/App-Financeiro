const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 2200 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.stack));
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    const cat = db.categorias.find((c) => c.tipo === "despesa" && c.id !== "c-sem-categoria");
    db.cartoes = [{ id: "cnu", nome: "Nubank" }];
    db.pessoas = [{ id: "pa", nome: "Ana", saldoInicial: 0, dataSaldo: "2026-01-01" }];
    const base = { tipo: "despesa", data: "2026-12-10", desc: "Jantar", pagamento: "credito", cartaoId: "cnu", budget: null };
    db.lancamentos.push(
      Object.assign({}, base, { id: "m1", cents: 6000, catId: cat.id, divisao: "v1" }),
      Object.assign({}, base, { id: "m1e", cents: 6000, catId: "", pessoaId: "pa", divisao: "v1" }),
      Object.assign({}, base, { id: "x1", desc: "Padaria", cents: 1500, catId: cat.id }),
    );
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click("[data-view=contas]");
  await p.waitForTimeout(200);
  await p.selectOption("#fat-cartao", "cartao:cnu");
  await p.fill("#fat-mes", "2026-12");
  await p.dispatchEvent("#fat-mes", "change");
  await p.waitForTimeout(200);
  const rows = p.locator("#fat-tabela tbody tr");
  console.log("ROWS", await rows.count());
  await rows
    .filter({ hasText: "R$ 60,00" })
    .first()
    .locator("button", { hasText: "Excluir" })
    .click()
    .catch(async () => {
      await rows.nth(0).locator("button", { hasText: "Excluir" }).click();
    });
  await p.waitForTimeout(200);
  console.log("MARCADAS", await p.locator("#fat-tabela tbody tr.dup").count());
  await p.click("#fat-salvar");
  await p.waitForTimeout(400);
  console.log(
    "DB",
    await p.evaluate(() =>
      JSON.parse(localStorage.getItem("financas-mvp-v2"))
        .lancamentos.filter((l) => l.cartaoId === "cnu")
        .map((l) => l.id)
        .join(),
    ),
  );
  console.log("ERRS", errs);
  await b.close();
})();
