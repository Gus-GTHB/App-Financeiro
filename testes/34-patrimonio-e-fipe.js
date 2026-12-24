const { chromium, APP, temp, agora } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1000 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => {
    // a tabela FIPE bloqueada no fim é de propósito
    if (m.type() === "error" && !m.location().url.includes("fipe.parallelum")) errs.push("console:" + m.text());
  });
  const hoje = agora().toISOString().slice(0, 10),
    ym = hoje.slice(0, 7);
  const seed = {
    grupos: [{ id: "g1", nome: "Transporte", classif: "variavel" }],
    categorias: [
      { id: "c1", nome: "IPVA", tipo: "despesa", grupoId: "g1", budgetDefault: "variavel" },
      { id: "rc1", nome: "Salário", tipo: "receita", classeRec: "fixa" },
    ],
    lancamentos: [
      {
        id: "x1",
        tipo: "despesa",
        cents: 30000,
        data: ym + "-05",
        catId: "c1",
        desc: "compra cartão",
        budget: "variavel",
        pagamento: "credito",
        cartaoId: "k1",
      },
    ],
    cartoes: [{ id: "k1", nome: "Nu" }],
    contas: [{ id: "a1", nome: "BB", saldoInicial: 10000000, dataSaldo: "2026-01-01", tipo: "corrente" }],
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
  // FIPE falsa
  let preco = "R$ 48.000,00";
  await p.route("https://fipe.parallelum.com.br/**", async (r) => {
    const u = r.request().url();
    let body;
    if (/brands$/.test(u)) body = [{ code: "21", name: "Fiat" }];
    else if (/models$/.test(u)) body = [{ code: "999", name: "Argo 1.0" }];
    else if (/years$/.test(u)) body = [{ code: "2022-1", name: "2022 Gasolina" }];
    else
      body = {
        brand: "Fiat",
        model: "Argo 1.0",
        modelYear: 2022,
        fuel: "Gasolina",
        price: preco,
        codeFipe: "001234-5",
        referenceMonth: "dezembro de 2026",
      };
    await r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
  });
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.click('.nav-tab[data-view="patrimonio"]');
  await p.waitForTimeout(200);
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  console.log("1 total:", (await T("#pat-total")).slice(0, 260));
  // bem carro pela FIPE + compra pela conta
  await p.click("#btn-new-bem");
  await p.waitForTimeout(80);
  await p.click("#btn-fipe-buscar");
  await p.waitForTimeout(300);
  await p.selectOption("#bem-fipe-marca", "21");
  await p.waitForTimeout(300);
  await p.selectOption("#bem-fipe-modelo", "999");
  await p.waitForTimeout(300);
  await p.selectOption("#bem-fipe-ano", "2022-1");
  await p.waitForTimeout(300);
  console.log(
    "2 fipe:",
    await T("#bem-fipe-msg"),
    "| nome",
    await p.inputValue("#bem-nome"),
    "| atual",
    await p.inputValue("#bem-atual-valor"),
    "| cod",
    await p.inputValue("#bem-fipe-codigo"),
  );
  await p.fill("#bem-nome", "Carro");
  await p.fill("#bem-compra-data", "2026-03-10");
  await p.fill("#bem-compra-valor", "50.000,00");
  await p.selectOption("#bem-pago-conta", "a1");
  await p.fill("#bem-pago-valor", "20.000,00");
  await p.click("#form-bem button[type=submit]");
  await p.waitForTimeout(300);
  console.log("3 dlg aberto?", await p.$eval("#dlg-bem", (d) => d.open), "| cards:", (await T("#bens-list")).slice(0, 300));
  // imóvel com correção
  await p.click("#btn-new-bem");
  await p.waitForTimeout(80);
  await p.fill("#bem-nome", "Apto");
  await p.selectOption("#bem-tipo", "imovel");
  console.log("fipe escondido p/ imóvel", await p.$eval("#bem-fipe-wrap", (e) => e.hidden));
  const umAno = Number(hoje.slice(0, 4)) - 1 + hoje.slice(4);
  await p.fill("#bem-compra-data", umAno);
  await p.fill("#bem-compra-valor", "300.000,00");
  await p.fill("#bem-correcao", "10");
  await p.click("#form-bem button[type=submit]");
  await p.waitForTimeout(300);
  // dívida
  await p.click("#btn-new-divida");
  await p.waitForTimeout(80);
  await p.fill("#divida-nome", "Financiamento");
  await p.selectOption("#divida-bem", { label: "Carro" });
  const doisMeses = agora();
  doisMeses.setMonth(doisMeses.getMonth() - 2);
  const dm = doisMeses.toISOString().slice(0, 7) + "-01";
  await p.fill("#divida-saldo", "30.000,00");
  await p.fill("#divida-data", dm);
  await p.fill("#divida-parcela", "1.000,00");
  await p.click("#form-divida button[type=submit]");
  await p.waitForTimeout(300);
  console.log("4 dividas:", await T("#dividas-list"));
  console.log("5 total:", await T("#pat-total"));
  console.log("6 grafico cols", await p.$$eval("#pat-chart .pat-col", (c) => c.length), await p.getAttribute("#pat-chart .pat-chart", "aria-label"));
  // despesa ligada ao bem
  await p.click('.nav-tab[data-view="lancamentos"]');
  await p.waitForTimeout(100);
  const btnNova = (await p.$("#btn-new-lanc")) || (await p.$("text=Nova despesa"));
  await btnNova.click();
  await p.waitForTimeout(200);
  console.log(
    "7 campo bem visivel",
    await p.$eval("#lanc-bem-wrap", (e) => !e.hidden),
    await p.$$eval("#lanc-bem option", (o) => o.map((x) => x.textContent)),
  );
  await p.selectOption("#lanc-cat", "c1");
  await p.fill("#lanc-valor", "2.000,00");
  await p.selectOption("#lanc-pag", "pix");
  await p.selectOption("#lanc-conta", "a1");
  await p.selectOption("#lanc-bem", { label: "Carro" });
  await p.click("#form-lanc button[type=submit]");
  await p.waitForTimeout(300);
  await p.click('.nav-tab[data-view="patrimonio"]');
  await p.waitForTimeout(200);
  await p.click('#bens-list .bem-card:first-child button:has-text("Ficha")');
  await p.waitForTimeout(200);
  console.log("8 ficha:", (await T("#bem-ficha")).slice(0, 500));
  // atualizar FIPE ok
  preco = "R$ 47.500,00";
  await p.click('#bens-list .bem-card:first-child button:has-text("Atualizar pela FIPE")');
  await p.waitForTimeout(400);
  console.log("9 após FIPE:", (await T("#bens-list .bem-card:first-child")).slice(0, 160));
  // FIPE bloqueada
  await p.unroute("https://fipe.parallelum.com.br/**");
  await p.route("https://fipe.parallelum.com.br/**", (r) => r.abort());
  await p.click('#bens-list .bem-card:first-child button:has-text("Atualizar pela FIPE")');
  await p.waitForTimeout(600);
  console.log("10 bloqueada abre manual?", await p.$eval("#dlg-valor", (d) => d.open), await T("#dlg-valor-msg"));
  await p.fill("#valor-cents", "46.000,00");
  await p.click("#form-valor button[type=submit]");
  await p.waitForTimeout(200);
  console.log("11 manual:", (await T("#bens-list .bem-card:first-child")).slice(0, 120));
  // editor de extrato: opção compra de bem e linha da compra
  await p.click('.nav-tab[data-view="contas"]');
  await p.waitForTimeout(200);
  console.log("12 conta BB:", (await T("#contas-list")).slice(0, 80));
  await p.selectOption("#fat-cartao", { index: 0 }).catch(() => {});
  const opts = await p.$$eval("#fat-cartao option", (o) => o.map((x) => x.value + "=" + x.textContent));
  console.log("fat-cartao", opts);
  const contaOpt = opts.find((o) => o.includes("BB"));
  if (contaOpt) {
    await p.selectOption("#fat-cartao", contaOpt.split("=")[0]);
    await p.fill("#fat-mes", "2026-03");
    await p.dispatchEvent("#fat-mes", "change");
    await p.waitForTimeout(200);
    console.log("13 extrato mar:", (await T("#fat-tabela")).slice(0, 200));
  }
  await p.fill("#fat-mes", ym);
  await p.dispatchEvent("#fat-mes", "change");
  await p.waitForTimeout(200);
  const selOpts = await p.$$eval("#fat-tabela select option", (o) => o.map((x) => x.textContent).filter((t) => t.includes("bem")));
  console.log("14 opções bem:", selOpts);
  const ls = JSON.parse(await p.evaluate(() => localStorage.getItem("financas-mvp-v2")));
  console.log(
    "15 salvo bens",
    ls.bens.length,
    "dividas",
    ls.dividas.length,
    "transfs",
    ls.transfs.map((t) => t.destino),
  );
  await p.click('.nav-tab[data-view="patrimonio"]');
  await p.waitForTimeout(200);
  await p.screenshot({ path: temp("pat.png"), fullPage: true });
  await p.setViewportSize({ width: 390, height: 900 });
  await p.waitForTimeout(200);
  await p.screenshot({ path: temp("pat_m.png"), fullPage: false });
  console.log("largura", await p.evaluate(() => document.documentElement.scrollWidth));
  console.log("ERRS", errs);
  await b.close();
})();
