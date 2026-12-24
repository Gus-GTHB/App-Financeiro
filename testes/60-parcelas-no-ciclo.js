const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1400 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.stack));
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    db.cartoes = [
      { id: "cnu", nome: "Nubank", vencimento: 1, fechaAntes: 7 },
      { id: "csem", nome: "Outro", vencimento: 10, fechamento: 3 },
    ];
    const sup = db.categorias.find((c) => c.nome === "Supermercado");
    // compra de 25/11 (fatura que vence 01/01) e de 10/12 (vence 01/02)
    db.lancamentos.push({
      id: "a",
      tipo: "despesa",
      cents: 5000,
      data: "2026-11-26",
      catId: sup.id,
      desc: "X",
      budget: "variavel",
      pagamento: "credito",
      cartaoId: "cnu",
    });
    db.lancamentos.push({
      id: "b",
      tipo: "despesa",
      cents: 7000,
      data: "2026-11-10",
      catId: sup.id,
      desc: "Y",
      budget: "variavel",
      pagamento: "credito",
      cartaoId: "cnu",
    });
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click("[data-view=lancamentos]");
  await p.click("#btn-new-lanc");
  await p.waitForTimeout(150);
  await p.fill("#lanc-valor", "300,00");
  await p.fill("#lanc-desc", "TV Teste");
  await p.fill("#lanc-data", "2026-10-10");
  await p.selectOption("#lanc-pag", "credito");
  await p.selectOption("#lanc-cartao", "cnu");
  await p.check("#lanc-parcelado");
  await p.selectOption("#lanc-parc-n", "3");
  console.log("PREV", await T("#lanc-prev"));
  const cat = await p.$eval("#lanc-cat", (s) => [...s.options].find((o) => o.textContent.includes("Supermercado")).value);
  await p.selectOption("#lanc-cat", cat);
  await p.click("#btn-save-lanc");
  await p.waitForTimeout(250);
  console.log(
    "DATAS",
    JSON.stringify(
      await p.evaluate(() =>
        JSON.parse(localStorage.getItem("financas-mvp-v2"))
          .lancamentos.filter((l) => l.desc === "TV Teste")
          .map((l) => l.data),
      ),
    ),
  );
  // sem ciclo: outro cartão mantém o dia
  await p.click("#btn-new-lanc");
  await p.waitForTimeout(150);
  await p.fill("#lanc-valor", "300,00");
  await p.fill("#lanc-desc", "TV Dois");
  await p.fill("#lanc-data", "2026-10-10");
  await p.selectOption("#lanc-pag", "credito");
  await p.selectOption("#lanc-cartao", "csem");
  await p.check("#lanc-parcelado");
  await p.selectOption("#lanc-parc-n", "3");
  await p.selectOption("#lanc-cat", cat);
  await p.click("#btn-save-lanc");
  await p.waitForTimeout(250);
  console.log(
    "DATAS2",
    JSON.stringify(
      await p.evaluate(() =>
        JSON.parse(localStorage.getItem("financas-mvp-v2"))
          .lancamentos.filter((l) => l.desc === "TV Dois")
          .map((l) => l.data),
      ),
    ),
  );
  // virada
  await p.click("[data-view=virada]");
  await p.waitForTimeout(200);
  console.log("VIRADA", (await p.$eval("#view-virada", (e) => e.innerText.replace(/\s+/g, " "))).match(/Fatura Nubank[^.]*\.[^.]*\.[^.]*/g));
  console.log("ERRS", errs);
  await b.close();
})();
