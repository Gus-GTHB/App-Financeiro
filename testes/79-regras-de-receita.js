const { chromium, APP, dado } = require("./apoio");
const fs = require("fs");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const K = "financas-mvp-v2";
  const linhas = [
    ["05", "Recebimento de Proventos EMPRESA TESTE", "Salário"],
    ["20", "Recebimento de Proventos ADIANTAMENTO", "Adiantamento"],
    ["21", "Adto quinzenal EMPRESA TESTE", "Adiantamento"],
    ["10", "Proventos 13º SALARIO", "13º salário"],
    ["11", "Pagamento 13 SALARIO", "13º salário"],
    ["12", "Proventos DECIMO TERCEIRO", "13º salário"],
    ["13", "Adiantamento 13º", "13º salário"],
    ["14", "Proventos de Ferias", "Férias"],
    ["15", "Adiantamento de Ferias", "Férias"],
    ["16", "Proventos PLR", "PLR"],
    ["17", "Pagamento de salario", "Salário"],
    ["18", "Recebimento de Proventos ADIANT", "Adiantamento"],
    ["19", "Pix 1300 recebido de Fulano", "Outras Receitas"],
  ];
  fs.writeFileSync(
    dado("extratos/salario.ofx"),
    "OFXHEADER:100\n<OFX><SIGNONMSGSRSV1><SONRS><FI><ORG>Banco do Brasil</ORG><FID>1</FID></FI></SONRS></SIGNONMSGSRSV1><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>1</BANKID><ACCTID>1</ACCTID></BANKACCTFROM><BANKTRANLIST>\n" +
      linhas
        .map(
          (l, i) =>
            `<STMTTRN>\n<TRNTYPE>CREDIT</TRNTYPE>\n<DTPOSTED>202612${l[0]}</DTPOSTED>\n<TRNAMT>${100 + i}.00</TRNAMT>\n<FITID>S${i}</FITID>\n<MEMO>${l[1]}</MEMO>\n</STMTTRN>`,
        )
        .join("\n") +
      "\n</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>",
  );
  const p = await (await b.newContext({ viewport: { width: 1300, height: 1100 } })).newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(300);
  const run = async (hist) => {
    await p.evaluate(
      ([k, h]) => {
        const d = JSON.parse(localStorage[k]);
        d.contas = [{ id: "c1", nome: "BB", saldoInicial: 0, dataSaldo: "2026-01-01", tipo: "corrente" }];
        const id = (n) => d.categorias.find((c) => c.tipo === "receita" && c.nome === n).id;
        d.lancamentos = h.map((x, i) => ({
          id: "h" + i,
          tipo: "receita",
          cents: 5,
          data: "2026-11-05",
          desc: x[0],
          catId: id(x[1]),
          categoria: x[1],
          contaId: "c1",
        }));
        localStorage[k] = JSON.stringify(d);
      },
      [K, hist],
    );
    await p.reload();
    await p.waitForTimeout(300);
    await p.click("[data-view=contas]");
    await p.click("#btn-import-extrato");
    await p.selectOption("#imp-conta", "c1");
    await p.setInputFiles("#imp-file", dado("extratos/salario.ofx"));
    await p.waitForTimeout(300);
    return p.$$eval("#imp-preview tbody tr", (t) =>
      Object.fromEntries(
        t.map((r) => {
          const s = r.querySelector("select");
          return [r.children[2].querySelector("input").value, s.options[s.selectedIndex].textContent];
        }),
      ),
    );
  };
  const confere = (n, r, exc = {}) => {
    const e = linhas.filter((l) => r[l[1]] !== (exc[l[1]] || l[2]));
    e.forEach((l) => console.log("    ", l[1], "->", r[l[1]], "esperado", exc[l[1]] || l[2]));
    ok(n, !e.length);
  };
  confere("sem histórico", await run([]));
  confere(
    "histórico de Salário não engole os outros",
    await run([
      ["Recebimento de Proventos EMPRESA TESTE", "Salário"],
      ["Proventos EMPRESA", "Salário"],
      ["Adiantamento 13º", "Salário"],
    ]),
  );
  const r = await run([["Recebimento de Proventos ADIANTAMENTO", "Reembolso"]]);
  ok("escolha fora do trabalho é mantida", r["Recebimento de Proventos ADIANTAMENTO"] === "Reembolso");
  await p.click("#imp-cancel");
  await run([]);
  await p.click("#imp-go");
  await p.waitForTimeout(300);
  await p.click("#imp-cancel");
  await p.click("[data-view=resumo]");
  await p.evaluate(() => {
    const i = document.querySelector("#resumo-mes");
    i.value = "2026-12";
    i.dispatchEvent(new Event("change"));
  });
  await p.waitForTimeout(150);
  const t = (await p.textContent("#income-by-cat")).replace(/\s+/g, " ");
  console.log("   ", t);
  ok(
    "separados no Resumo",
    ["Salário", "Adiantamento", "13º salário", "Férias", "PLR"].every((x) => t.includes(x)),
  );
  console.log("ERRS", errs);
  await b.close();
})();
