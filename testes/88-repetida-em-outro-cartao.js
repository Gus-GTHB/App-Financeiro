const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const p = await (await b.newContext()).newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    const d = JSON.parse(localStorage["financas-mvp-v2"]);
    d.cartoes = [
      { id: "k1", nome: "Nubank", vencimento: 1, fechaAntes: 7 },
      { id: "k2", nome: "Outro" },
    ];
    d.lancamentos = [
      { id: "a", tipo: "despesa", cents: 5000, data: "2026-12-05", desc: "Mercado", catId: "", pagamento: "credito", cartaoId: "k2" },
      { id: "b", tipo: "despesa", cents: 7000, data: "2026-12-06", desc: "À mão sem cartão", catId: "", pagamento: "credito" },
      { id: "c", tipo: "despesa", cents: 9000, data: "2026-12-07", desc: "No mesmo", catId: "", pagamento: "credito", cartaoId: "k1" },
    ];
    localStorage["financas-mvp-v2"] = JSON.stringify(d);
  });
  await p.reload();
  await p.waitForTimeout(300);
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", "cartao:k1");
  await p.setInputFiles("#imp-file", {
    name: "n.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("date,title,amount\n2026-12-05,Loja A,50.00\n2026-12-06,Loja B,70.00\n2026-12-07,Loja C,90.00\n"),
  });
  await p.waitForTimeout(400);
  const st = await p.$$eval("#dlg-import .imp-table tbody tr", (rs) => rs.map((r) => r.lastElementChild.textContent));
  console.log("  ", st);
  ok("outro cartão não conta como repetida", st[0] === "Nova");
  ok("lançada à mão sem cartão ainda avisa", st[1] === "Possível duplicada");
  ok("mesmo cartão avisa", st[2] === "Possível duplicada");
  console.log("ERRS", errs);
  await b.close();
})();
