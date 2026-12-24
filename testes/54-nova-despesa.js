const { chromium, APP, temp } = require("./apoio");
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
    db.cartoes = [{ id: "cnu", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
    db.contas = [{ id: "cc1", nome: "BB", saldoInicial: 0, dataSaldo: "2026-01-01" }];
    const sup = db.categorias.find((c) => c.nome === "Supermercado");
    db.lancamentos.push({
      id: "h1",
      tipo: "despesa",
      cents: 5000,
      data: "2026-12-01",
      catId: sup.id,
      desc: "Sup Exemplo",
      budget: "variavel",
      pagamento: "pix",
    });
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click("[data-view=lancamentos]");
  await p.waitForTimeout(100);
  await p.click("#btn-new-lanc");
  await p.waitForTimeout(150);
  console.log("TITLE", await T("#dlg-lanc-title"), "| focus", await p.evaluate(() => document.activeElement.id));
  await p.fill("#lanc-valor", "120,00");
  await p.fill("#lanc-desc", "Sup Exemplo centro");
  await p.waitForTimeout(100);
  console.log(
    "SUG",
    await T("#lanc-cat-sug"),
    "| cat",
    await p.$eval("#lanc-cat", (s) => s.options[s.selectedIndex].text),
    "| auto",
    await T("#lanc-auto"),
  );
  await p.click("#lanc-quando [data-iso]:nth-child(2)");
  console.log("DATA", await p.inputValue("#lanc-data"), await p.$$eval("#lanc-quando [aria-pressed=true]", (x) => x.map((y) => y.textContent)));
  await p.fill("#lanc-data", "2026-12-20");
  await p.waitForTimeout(50);
  await p.selectOption("#lanc-pag", "credito");
  await p.selectOption("#lanc-cartao", "cnu");
  console.log("PREV1", await T("#lanc-prev"));
  await p.check("#lanc-parcelado");
  await p.selectOption("#lanc-parc-n", "10");
  console.log("PREV2", await T("#lanc-prev"));
  await p.screenshot({ path: temp("f1.png"), fullPage: true });
  await p.uncheck("#lanc-parcelado");
  await p.check("#lanc-dif");
  console.log("PREV3", await T("#lanc-prev"));
  await p.uncheck("#lanc-dif");
  await p.click("#btn-save-lanc-outra");
  await p.waitForTimeout(250);
  console.log(
    "OUTRA aberto",
    await p.$eval("#dlg-lanc", (d) => d.open),
    "valor vazio",
    (await p.inputValue("#lanc-valor")) === "",
    "pag lembrado",
    await p.inputValue("#lanc-pag"),
    await p.inputValue("#lanc-cartao"),
    "data",
    await p.inputValue("#lanc-data"),
    "lembra",
    await p.isVisible("#lanc-pag-lembra"),
  );
  // segunda despesa parcelada
  await p.fill("#lanc-valor", "300,00");
  await p.fill("#lanc-desc", "Mercado Livre");
  await p.waitForTimeout(100);
  console.log("SUG2", await T("#lanc-cat-sug"));
  await p.check("#lanc-parcelado");
  await p.selectOption("#lanc-parc-n", "3");
  await p.click("#btn-save-lanc");
  await p.waitForTimeout(250);
  console.log("FECHOU", !(await p.$eval("#dlg-lanc", (d) => d.open)));
  console.log(
    "SALVOS",
    await p.evaluate(() =>
      JSON.parse(localStorage.getItem("financas-mvp-v2"))
        .lancamentos.filter((l) => l.id !== "h1")
        .map(
          (l) =>
            l.data +
            " " +
            l.cents +
            " " +
            l.pagamento +
            " " +
            l.cartaoId +
            " " +
            (l.parcela ? l.parcela.n + "/" + l.parcela.total : "") +
            " " +
            l.desc,
        )
        .join(" | "),
    ),
  );
  // editar não mostra "outra" e não sugere
  await p.click("[data-view=lancamentos]");
  await p.waitForTimeout(150);
  console.log("ERRS", errs);
  await b.close();
})();
