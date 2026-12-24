const { chromium, APP, temp, agora } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1000 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const hoje = agora().toISOString().slice(0, 10),
    ym = hoje.slice(0, 7);
  const seed = {
    grupos: [{ id: "g1", nome: "Casa", classif: "fixa" }],
    categorias: [
      { id: "c1", nome: "Seguro", tipo: "despesa", grupoId: "g1", budgetDefault: "fixa" },
      { id: "rc1", nome: "Salário", tipo: "receita", classeRec: "fixa" },
    ],
    lancamentos: [
      { id: "x1", tipo: "despesa", cents: 20000, data: ym + "-02", catId: "c1", desc: "mercado", budget: "fixa", pagamento: "pix", contaId: "a1" },
    ],
    cartoes: [{ id: "k1", nome: "Nu" }],
    contas: [{ id: "a1", nome: "BB", saldoInicial: 500000, dataSaldo: "2026-01-01", tipo: "corrente" }],
    faturas: [],
    importacoes: [],
    pulados: [],
    transfs: [],
    config: {},
    migracoes: { avulsas: true, classeRec: true, proventos: true },
  };
  await p.addInitScript((s) => {
    if (!localStorage.getItem("seeded")) {
      localStorage.setItem("financas-mvp-v2", s);
      localStorage.setItem("seeded", "1");
    }
  }, JSON.stringify(seed));
  await p.goto(APP);
  await p.waitForTimeout(400);
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  const kpis = async () => ({ rec: await T("#kpi-income").catch(() => "?"), desp: await T("#kpi-expense").catch(() => "?") });
  console.log("0 kpis", await kpis());
  // receita recebida da Mãe, cadastrando pela opção do select
  await p.click("text=Adicionar receita").catch(async () => {
    await p.click("#btn-new-rec");
    await p.waitForTimeout(80);
  });
  await p.waitForTimeout(200);
  await p.fill("#rec-valor", "1.200,00");
  await p.selectOption("#rec-conta", "a1");
  await p.selectOption("#rec-cat", "pes:novo");
  await p.waitForTimeout(200);
  console.log("1 dlg pessoa aberto", await p.$eval("#dlg-pessoa", (d) => d.open));
  await p.fill("#pessoa-nome", "Mãe");
  await p.click("#form-pessoa button[type=submit]");
  await p.waitForTimeout(200);
  console.log("2 rec-cat", await p.inputValue("#rec-cat"), "rec aberto", await p.$eval("#dlg-rec", (d) => d.open));
  await p.fill("#rec-desc", "seguro da mãe");
  await p.click("#form-rec button[type=submit]");
  await p.waitForTimeout(300);
  // despesa parcelada no cartão por conta da Mãe
  await p.click('.nav-tab[data-view="lancamentos"]');
  await p.click("#btn-new-lanc");
  await p.waitForTimeout(200);
  const opts = await p.$$eval("#lanc-cat option", (o) => o.map((x) => x.value + "=" + x.textContent));
  console.log(
    "3 opts",
    opts.filter((o) => o.startsWith("pes")),
  );
  const mae = opts.find((o) => o.includes("Mãe")).split("=")[0];
  await p.selectOption("#lanc-cat", mae);
  console.log("auto", await T("#lanc-auto"));
  await p.selectOption("#lanc-pag", "credito");
  await p.selectOption("#lanc-cartao", "k1");
  await p.check("#lanc-parcelado");
  await p.fill("#lanc-parc-total", "1.200,00");
  await p.selectOption("#lanc-parc-n", "12");
  await p.fill("#lanc-desc", "seguro");
  await p.click("#form-lanc button[type=submit]");
  await p.waitForTimeout(300);
  console.log("4 lanc fechou", !(await p.$eval("#dlg-lanc", (d) => d.open)), await T("#err-lanc-cat"));
  // pai: paguei por ele e ele me pagou de volta depois
  await p.click('.nav-tab[data-view="contas"]');
  await p.waitForTimeout(200);
  await p.click('.nav-tab[data-view="pessoas"]');
  await p.click("#btn-new-pessoa");
  await p.waitForTimeout(80);
  await p.fill("#pessoa-nome", "Pai");
  await p.selectOption("#pessoa-situacao", "receber");
  await p.fill("#pessoa-valor", "80,00");
  await p.click("#form-pessoa button[type=submit]");
  await p.waitForTimeout(200);
  console.log("5 aviso:", await T("#contas-terceiros"));
  console.log("6 pessoas:", await T("#pessoas-list"));
  await p.click('.nav-tab[data-view="resumo"]');
  await p.waitForTimeout(200);
  console.log("7 kpis", await kpis());
  await p.click('.nav-tab[data-view="patrimonio"]');
  await p.waitForTimeout(200);
  console.log("8 pat:", await T("#pat-total"));
  await p.click('.nav-tab[data-view="lancamentos"]');
  await p.waitForTimeout(200);
  console.log("9 lista:", (await T("#lanc-table")).slice(0, 400));
  // editor: converter "mercado" em por conta do Pai
  await p.click('.nav-tab[data-view="contas"]');
  await p.waitForTimeout(200);
  await p.selectOption("#fat-cartao", "conta:a1");
  await p.fill("#fat-mes", ym);
  await p.dispatchEvent("#fat-mes", "change");
  await p.waitForTimeout(200);
  const selects = await p.$$("#fat-tabela select");
  let alvo = null;
  for (const s of selects) {
    const v = await s.inputValue();
    if (v === "c1") alvo = s;
  }
  const pai = (await p.$$eval("#fat-tabela select option", (o) => o.map((x) => x.value + "=" + x.textContent)))
    .find((o) => o.includes("Por conta de · Pai"))
    .split("=")[0];
  await alvo.selectOption(pai);
  await p.click("#fat-salvar");
  await p.waitForTimeout(300);
  console.log("10 pai depois do editor:", await T("#pessoas-list"));
  await p.selectOption("#fat-cartao", "cartao:k1");
  await p.waitForTimeout(200);
  console.log("11 fatura:", (await T("#fat-tabela")).slice(0, 200));
  await p.click('.nav-tab[data-view="resumo"]');
  await p.waitForTimeout(200);
  console.log("12 kpis", await kpis());
  const ls = JSON.parse(await p.evaluate(() => localStorage.getItem("financas-mvp-v2")));
  console.log("13 pessoas salvas", ls.pessoas.length, "com pessoaId", ls.lancamentos.filter((l) => l.pessoaId).length);
  // editar receita mantém pessoa
  await p.click('.nav-tab[data-view="lancamentos"]');
  await p.waitForTimeout(200);
  await p.click('#lanc-table tr:has-text("seguro da mãe") button:has-text("Editar")');
  await p.waitForTimeout(200);
  console.log("14 rec-cat ao editar", await p.inputValue("#rec-cat"));
  await p.click("#dlg-rec [data-dialog-close]");
  await p.click('.nav-tab[data-view="contas"]');
  await p.waitForTimeout(200);
  await p.screenshot({ path: temp("pes.png"), fullPage: true });
  console.log("ERRS", errs);
  await b.close();
})();
