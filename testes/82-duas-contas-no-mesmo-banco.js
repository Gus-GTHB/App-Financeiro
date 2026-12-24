const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const run = async (contas, hist) => {
    const ctx = await b.newContext();
    const p = await ctx.newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(APP);
    await p.waitForTimeout(300);
    await p
      .evaluate((c) => {
        const d = JSON.parse(localStorage["financas-mvp-v2"] || "null");
        d.contas = c.map((x, i) => Object.assign({ id: "c" + i, saldoInicial: 0, dataSaldo: "2026-01-01", tipo: "corrente" }, x));
        localStorage["financas-mvp-v2"] = JSON.stringify(d);
      }, contas)
      .catch(async () => {});
    await p.reload();
    await p.waitForTimeout(300);
    await p.click("[data-view=contas]");
    await p.click("#btn-import-extrato");
    const ofx =
      "OFXHEADER:100\nDATA:OFXSGML\n\n<OFX><SIGNONMSGSRSV1><SONRS><FI><ORG>Banco do Brasil</FI></SONRS></SIGNONMSGSRSV1><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>001<ACCTID>000</BANKACCTFROM><BANKTRANLIST><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261201<TRNAMT>-10.00<FITID>1<MEMO>Teste</STMTTRN></BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>";
    await p.setInputFiles("#imp-file", { name: "x.ofx", mimeType: "application/x-ofx", buffer: Buffer.from(ofx) });
    await p.waitForTimeout(500);
    const r = [await p.inputValue("#imp-conta"), (await p.textContent("#dlg-import")).includes("conta nos totais")];
    await ctx.close();
    return r;
  };
  let r = await run([{ nome: "Trabalho BB", foraTotais: true }, { nome: "BB" }]);
  console.log("  ", r);
  ok("escolhe a minha", r[0] === "c1" && r[1]);
  r = await run([{ nome: "BB" }, { nome: "BB poupança" }]);
  console.log("  ", r);
  ok("duas minhas: não adivinha", r[0] === "");
  r = await run([{ nome: "BB" }, { nome: "Inter" }]);
  console.log("  ", r);
  ok("uma só do banco: como antes", r[0] === "c0" && !r[1]);
  console.log("ERRS", errs);
  await b.close();
})();
