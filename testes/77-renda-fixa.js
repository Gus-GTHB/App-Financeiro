const { chromium, APP, dado, temp } = require("./apoio");
const fs = require("fs");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const K = "financas-mvp-v2";
  const linhas = [
    ["03", "900.00", 'Resgate: "CDB POS DI LIQ. BANCO TESTE"'],
    ["04", "500.00", 'Vencimento Renda Fixa: "LCI PRE 98,5% BANCO EXEMPLO S.A."'],
    ["05", "-700.00", 'Aplicacao: "CDB POS DI LIQ. BANCO TESTE"'],
    ["06", "12.00", 'Pagamento / rec. Juros: "LCI IPCA MENSAL BANCO TESTE"'],
    ["07", "80.00", 'Resgate: "TESOURO SELIC 2029"'],
    ["08", "40.00", 'Credito Evento B3: "RESGATE CDB BTG 2027"'],
    ["09", "33.00", 'Resgate: "COISA DIFERENTE XYZ"'],
  ];
  fs.writeFileSync(
    dado("extratos/renda-fixa.ofx"),
    "OFXHEADER:100\n<OFX><SIGNONMSGSRSV1><SONRS><FI><ORG>Banco Intermedium S/A</ORG><FID>077</FID></FI></SONRS></SIGNONMSGSRSV1><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>077</BANKID><ACCTID>1</ACCTID></BANKACCTFROM><BANKTRANLIST>\n" +
      linhas
        .map(
          (l, i) =>
            `<STMTTRN>\n<TRNTYPE>OTHER</TRNTYPE>\n<DTPOSTED>202612${l[0]}</DTPOSTED>\n<TRNAMT>${l[1]}</TRNAMT>\n<FITID>R${i}</FITID>\n<MEMO>${l[2]}</MEMO>\n</STMTTRN>`,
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
    d.contas = [
      { id: "c2", nome: "Inter", saldoInicial: 0, dataSaldo: "2026-01-01", tipo: "corrente" },
      { id: "i1", nome: "Reserva", saldoInicial: 500000, dataSaldo: "2026-01-01", tipo: "investimento" },
    ];
    const t = (id, desc, imp) =>
      Object.assign({ id, origem: "i1", destino: "c2", cents: 1000, data: "2026-11-05", desc }, imp ? { importId: "ofx:" + id } : {});
    d.transfs = [
      t("a", "Resgate: CDB POS DI LIQ. BANCO TESTE", 1),
      t("b", "RESGATE CDB BANCO TESTE", 1),
      t("c", "Resgate CDB para a viagem", 1),
      t("e", "Resgate: CDB BANCO TESTE", 0),
      t("f", "BB Rende Fácil", 1),
    ];
    localStorage[k] = JSON.stringify(d);
  }, K);
  await p.reload();
  await p.waitForTimeout(400);
  let d = await D();
  const g = (i) => d.transfs.find((t) => t.id === i);
  ok(
    "já importado encurta",
    g("a").desc === "Resgate CDB · Banco Teste" && /POS DI/.test(g("a").descBanco) && g("b").desc === "Resgate CDB · Banco Teste",
  );
  ok(
    "escrito à mão fica",
    g("c").desc === "Resgate CDB para a viagem" && g("e").desc === "Resgate: CDB BANCO TESTE" && g("f").desc === "BB Rende Fácil",
  );
  const imp = async () => {
    await p.click("[data-view=contas]");
    await p.click("#btn-import-extrato");
    await p.selectOption("#imp-conta", "c2");
    await p.setInputFiles("#imp-file", dado("extratos/renda-fixa.ofx"));
    await p.waitForTimeout(300);
  };
  await imp();
  const rows = await p.$$eval("#imp-preview tbody tr", (t) =>
    t.map((r) => {
      const s = r.querySelector("select");
      return r.children[2].querySelector("input").value + " | " + (s ? s.options[s.selectedIndex].textContent : "") + " | " + r.lastChild.textContent;
    }),
  );
  rows.forEach((r) => console.log("   ", r));
  ok(
    "textos",
    [
      "Resgate CDB · Banco Teste",
      "Vencimento LCI · Banco Exemplo",
      "Aplicação CDB · Banco Teste",
      "Juros LCI · Banco Teste",
      "Resgate Tesouro Selic 2029",
      "Resgate CDB · BTG",
      "Resgate: COISA DIFERENTE XYZ",
    ].every((x, i) => rows[i].startsWith(x + " |")),
  );
  await p.click("#imp-go");
  await p.waitForTimeout(250);
  await p.click("#imp-cancel");
  d = await D();
  ok("viraram movimentos com original", d.transfs.filter((t) => /^ofx:R/.test(t.importId || "") && t.descBanco).length >= 4);
  await imp();
  const st = await p.$$eval("#imp-preview tbody tr", (t) => t.map((r) => r.lastChild.textContent));
  ok(
    "reimportar reconhece",
    st.every((x) => /Já importada|já registrada/i.test(x)),
  );
  console.log("   ", st.join(" / "));
  await p.click("#imp-cancel");
  await p.click("[data-view=resumo]");
  await p.evaluate(() => {
    const i = document.querySelector("#resumo-mes");
    i.value = "2026-12";
    i.dispatchEvent(new Event("change"));
  });
  await p.waitForTimeout(150);
  await p.locator("#res-por-conta .cat-click").first().click();
  console.log("   ", await T("#drill-body .drill-table"));
  await p.screenshot({ path: temp("b4.png") });
  console.log("ERRS", errs);
  await b.close();
})();
