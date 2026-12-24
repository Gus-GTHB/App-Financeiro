const { chromium, APP, dado, temp } = require("./apoio");
const fs = require("fs");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const K = "financas-mvp-v2";
  const linhas = [
    ["03", "12.50", 'Credito Evento B3: "* PROV * RENDIMENTO 100 ABCD11"', "JÁ"],
    ["04", "8.00", 'Credito Evento B3: "* PROV * JUROS S/CAPITAL 50 WXYZ4"'],
    ["05", "9.10", "credito de evento b3: prov. juros s/ cap 355 efgh4"],
    ["06", "3.00", 'Credito Evento B3: "* PROV * DIVIDENDOS 1.050 WXYZ4"'],
    ["07", "1.20", 'Credito Evento B3: "* PROV * AMORTIZACAO 10 ABCD11"'],
    ["08", "0.90", 'Credito Evento B3: "* PROV * FRACOES DE ACOES 1 WXYZ3"'],
    ["09", "5.00", 'Credito Evento B3: "* PROV * COISA NOVA 10 WXYZ4"'],
    ["10", "7.00", "Venda de algo WXYZ4"],
  ];
  fs.writeFileSync(
    dado("extratos/b3.ofx"),
    "OFXHEADER:100\n<OFX><SIGNONMSGSRSV1><SONRS><FI><ORG>Banco Intermedium S/A</ORG><FID>077</FID></FI></SONRS></SIGNONMSGSRSV1><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>077</BANKID><ACCTID>1</ACCTID></BANKACCTFROM><BANKTRANLIST>\n" +
      linhas
        .map(
          (l, i) =>
            `<STMTTRN>\n<TRNTYPE>CREDIT</TRNTYPE>\n<DTPOSTED>202612${l[0]}</DTPOSTED>\n<TRNAMT>${l[1]}</TRNAMT>\n<FITID>B${i}</FITID>\n<MEMO>${l[2]}</MEMO>\n</STMTTRN>`,
        )
        .join("\n") +
      "\n</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>",
  );
  const p = await (await b.newContext({ viewport: { width: 1300, height: 1100 } })).newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errs.push(e.message));
  const D = () => p.evaluate((k) => JSON.parse(localStorage[k]), K);
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(300);
  await p.evaluate((k) => {
    const d = JSON.parse(localStorage[k]);
    d.contas = [{ id: "c2", nome: "Inter", saldoInicial: 0, dataSaldo: "2026-01-01", tipo: "corrente" }];
    const c = d.categorias.find((c) => c.nome === "JCP") || d.categorias.find((c) => c.nome === "Dividendos");
    const L = (id, desc, cents, dia) => ({
      id,
      tipo: "receita",
      cents,
      data: "2026-11-" + dia,
      categoria: c.nome,
      catId: c.id,
      desc,
      contaId: "c2",
      importId: "ofx:" + id,
      importLote: "i0",
    });
    d.lancamentos = [
      L("v1", "Credito Evento B3: * PROV * JUROS S/CAPITAL 50 WXYZ4", 800, "04"),
      L("v2", "Meu JCP do banco", 700, "05"),
      L("v3", "Credito Evento B3: * PROV * JUROS S/CAPITAL 50 WXYZ4 reinvestido", 600, "06"),
    ];
    d.pulados = [
      {
        id: "p1",
        importLote: "i0",
        tipo: "receita",
        data: "2026-11-07",
        desc: "credito de evento b3: prov. juros s/ cap 355 efgh4",
        cents: 500,
        motivo: "nova",
        catId: "",
        contaId: "c2",
        importId: "ofx:p1",
      },
    ];
    localStorage[k] = JSON.stringify(d);
  }, K);
  await p.reload();
  await p.waitForTimeout(400);
  let d = await D();
  const g = (i) => d.lancamentos.find((l) => l.id === i);
  ok("já importado encurta e guarda original", g("v1").desc === "JCP WXYZ4" && /JUROS S\/CAPITAL 50/.test(g("v1").descBanco));
  ok("editado à mão fica", g("v2").desc === "Meu JCP do banco" && /reinvestido/.test(g("v3").desc) && !g("v3").descBanco);
  ok("não importado encurta", d.pulados[0].desc === "JCP EFGH4");
  const imp = async () => {
    await p.click("[data-view=contas]");
    await p.click("#btn-import-extrato");
    await p.selectOption("#imp-conta", "c2");
    await p.setInputFiles("#imp-file", dado("extratos/b3.ofx"));
    await p.waitForTimeout(300);
  };
  await imp();
  const rows = await p.$$eval("#imp-preview tbody tr", (t) =>
    t.map((r) => {
      const s = r.querySelector("select");
      return r.children[2].querySelector("input").value + " | " + s.options[s.selectedIndex].textContent + " | " + r.lastChild.textContent;
    }),
  );
  rows.forEach((r) => console.log("   ", r));
  ok(
    "textos",
    ["Rendimento ABCD11", "JCP WXYZ4", "JCP EFGH4", "Dividendos WXYZ4", "Amortização ABCD11", "Frações WXYZ3"].every((x, i) =>
      rows[i].startsWith(x + " |"),
    ),
  );
  ok("desconhecido fica inteiro", /COISA NOVA/.test(rows[6]));
  ok("categorias", /FII/.test(rows[0]) && /JCP \|/.test(rows[2]) && /Dividendos \|/.test(rows[3]));
  await p.screenshot({ path: temp("b1.png") });
  await p.click("#imp-go");
  await p.waitForTimeout(250);
  await p.click("#imp-cancel");
  d = await D();
  const j = d.lancamentos.find((l) => l.desc === "JCP EFGH4");
  ok("importou com original", !!j && /juros s\/ cap 355/.test(j.descBanco));
  await imp();
  const st = await p.$$eval("#imp-preview tbody tr", (t) => t.map((r) => r.lastChild.textContent));
  ok(
    "reimportar reconhece",
    st.every((x) => /Já importada/.test(x)),
  );
  await p.click("#imp-cancel");
  // editar mantém o original
  await p.click("[data-view=lancamentos]");
  await p.fill("#filtro-mes", "2026-12");
  await p.dispatchEvent("#filtro-mes", "input");
  await p.waitForTimeout(100);
  await p.locator("#lanc-table tr", { hasText: "JCP EFGH4" }).locator('button:has-text("Editar")').click();
  await p.waitForTimeout(150);
  console.log("   ", await T("#rec-desc-banco"));
  await p.screenshot({ path: temp("b2.png") });
  await p.fill("#rec-desc", "JCP da Efgh");
  await p.click("#form-rec button[type=submit]:not(#btn-save-rec-outra)");
  await p.waitForTimeout(150);
  await p.reload();
  await p.waitForTimeout(300);
  d = await D();
  const e = d.lancamentos.find((l) => l.id === j.id);
  ok("edição respeitada ao reabrir", e.desc === "JCP da Efgh" && !!e.descBanco && !!e.importId);
  // não importado -> adicionar pelo painel
  await p.click("[data-view=resumo]");
  await p.evaluate(() => {
    const i = document.querySelector("#resumo-mes");
    i.value = "2026-12";
    i.dispatchEvent(new Event("change"));
    i.dispatchEvent(new Event("input"));
  });
  await p.waitForTimeout(100);
  console.log("   ", await T("#income-by-cat"));
  await p.locator("#income-by-cat .cat-click", { hasText: "JCP" }).click();
  console.log("   ", await T("#drill-body .drill-table"));
  await p.screenshot({ path: temp("b3.png") });
  console.log("ERRS", errs);
  await b.close();
})();
