const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1500 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.stack));
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    db.contas = [
      { id: "cc1", nome: "BB", saldoInicial: 0, dataSaldo: "2026-01-01" },
      { id: "cc2", nome: "Inter", saldoInicial: 0, dataSaldo: "2026-01-01" },
    ];
    db.cartoes = [{ id: "cnu", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
    db.pessoas = [{ id: "bia", nome: "Bia", saldoInicial: 0, dataSaldo: "2026-01-01" }];
    const sal = db.categorias.find((c) => c.nome === "Salário");
    db.lancamentos.push({
      id: "s1",
      tipo: "receita",
      cents: 650000,
      data: "2026-11-05",
      catId: sal.id,
      categoria: "Salário",
      desc: "Pagamento salário",
      budget: null,
    });
    const P = (id, d, c, o) => db.lancamentos.push({ id, tipo: "despesa", cents: c, data: d, pessoaId: "bia", desc: o, catId: "", pagamento: "pix" });
    P("p1", "2026-09-28", 20000, "Tag Exemplo");
    P("p2", "2026-10-27", 35000, "Tag Exemplo");
    P("p3", "2026-11-26", 40000, "Tag Exemplo");
    db.lancamentos.push({
      id: "q1",
      tipo: "receita",
      cents: 20000,
      data: "2026-10-15",
      pessoaId: "bia",
      desc: "Pix Bia",
      categoria: "",
      catId: null,
    });
    db.lancamentos.push({
      id: "q2",
      tipo: "receita",
      cents: 20000,
      data: "2026-11-20",
      pessoaId: "bia",
      desc: "Pix Bia",
      categoria: "",
      catId: null,
    });
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  // ---- pendências
  await p.click("[data-view=contas]");
  await p.waitForTimeout(150);
  console.log("PEND", await T("#pessoas-list"));
  // ---- despesa dividida (metade)
  await p.click("[data-view=lancamentos]");
  await p.click("#btn-new-lanc");
  await p.waitForTimeout(150);
  await p.fill("#lanc-valor", "200,00");
  await p.fill("#lanc-desc", "Lanches Exemplo");
  await p.waitForTimeout(100);
  await p.check("#lanc-pes-on");
  await p.click("[data-lpp=metade]");
  await p.waitForTimeout(100);
  console.log("PREV-D", await T("#lanc-prev"));
  await p.selectOption("#lanc-pag", "pix").catch(() => {});
  await p.click("#btn-save-lanc");
  await p.waitForTimeout(250);
  let D = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  console.log(
    "DIV",
    D.lancamentos.filter((l) => l.divisao).map((l) => [l.cents, l.pessoaId || "-", l.catId ? "cat" : "sem", l.divisao.length > 3]),
  );
  // ---- despesa tudo por conta de pessoa (sem categoria)
  await p.click("#btn-new-lanc");
  await p.waitForTimeout(150);
  await p.fill("#lanc-valor", "30,00");
  await p.fill("#lanc-desc", "Tag Exemplo dez");
  await p.check("#lanc-pes-on");
  await p.waitForTimeout(100);
  await p.click("#btn-save-lanc");
  await p.waitForTimeout(250);
  D = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  console.log(
    "TUDO",
    D.lancamentos.filter((l) => l.desc === "Tag Exemplo dez").map((l) => [l.cents, l.pessoaId, l.catId]),
    "ERRCAT",
    await T("#err-lanc-cat").catch(() => ""),
  );
  // ---- parcelado dividido
  await p.click("#btn-new-lanc");
  await p.waitForTimeout(150);
  await p.check("#lanc-parcelado");
  await p.fill("#lanc-parc-total", "300,00");
  await p.selectOption("#lanc-parc-n", "3");
  await p.fill("#lanc-desc", "Mercado Livre");
  const cat = await p.evaluate(() => [...document.querySelectorAll("#lanc-cat option")].find((o) => o.textContent === "Compras online")?.value);
  await p.selectOption("#lanc-cat", cat);
  await p.check("#lanc-pes-on");
  await p.click("[data-lpp=valor]");
  await p.fill("#lanc-pes-v", "90,00");
  await p.waitForTimeout(100);
  console.log("PREV-P", await T("#lanc-prev"));
  await p.click("#btn-save-lanc");
  await p.waitForTimeout(300);
  D = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const ml = D.lancamentos.filter((l) => l.desc === "Mercado Livre");
  const grupos = [...new Set(ml.map((l) => l.parcela.grupo))];
  console.log(
    "PARC",
    ml.map((l) => [l.cents, l.pessoaId ? "ela" : "eu", "grupo " + grupos.indexOf(l.parcela.grupo)]),
  );
  console.log("ERRS-1", errs.length);
  // ---- receita nova
  await p.click("#btn-new-rec");
  await p.waitForTimeout(150);
  console.log("REC favs", await T("#rec-favs"));
  await p.fill("#rec-valor", "6500,00");
  await p.fill("#rec-desc", "Pagamento salário");
  await p.waitForTimeout(120);
  console.log("REC sug", await T("#rec-cat-sug"), "| cat", await p.inputValue("#rec-cat"));
  await p.click("[data-rref=ant]");
  await p.waitForTimeout(80);
  console.log("REC ref", await p.inputValue("#rec-ref"), "| PREV-R", await T("#rec-prev"));
  await p.selectOption("#rec-conta", "cc1");
  await p.click("#btn-save-rec-outra");
  await p.waitForTimeout(300);
  D = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const r = D.lancamentos.filter((l) => l.desc === "Pagamento salário" && l.id !== "s1");
  console.log(
    "REC salvo",
    r.map((l) => [l.cents, l.categoria, l.competencia, l.contaId]),
    "ultima conta",
    D.config.ultimaContaRec,
  );
  console.log("REC reaberto", await p.isVisible("#dlg-rec"), "conta lembrada", await p.inputValue("#rec-conta"));
  // recebido da Bia abatendo p3
  await p.fill("#rec-valor", "150,00");
  await p.check("#rec-pes-on");
  await p.waitForTimeout(100);
  console.log("PEND-REC", await T("#rec-pend"));
  await p.check("#rec-pend input[value=p3]");
  await p.waitForTimeout(50);
  console.log("PREV-R2", await T("#rec-prev"));
  await p.click("#btn-save-rec");
  await p.waitForTimeout(300);
  await p.click("[data-view=contas]");
  await p.waitForTimeout(200);
  console.log("PEND2", await T("#pessoas-list"));
  await p.screenshot({ path: temp("g.png"), fullPage: true });
  console.log("ERRS", errs);
  await b.close();
})();
