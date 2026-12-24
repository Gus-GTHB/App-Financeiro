const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const p = await (await b.newContext()).newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const d = JSON.parse(localStorage["financas-mvp-v2"]);
    d.cartoes = [{ id: "k1", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
    d.lancamentos = [];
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
    buffer: Buffer.from("date,title,amount\n2026-12-05,Loja A,50.00\n2026-12-06,Loja B,70.00\n2026-09-10,Loja C - Parcela 3/4,30.00\n"),
  });
  await p.waitForSelector("#imp-vence");
  ok("sugere o mês pela compra nova", (await p.inputValue("#imp-vence")) === "2027-01");
  const datas = () =>
    p.$$eval("#dlg-import .imp-table tbody tr", (rs) =>
      rs.map(
        (r) => r.textContent.match(/\d\d\/\d\d\/\d{4}|\d{4}-\d\d-\d\d/)?.[0] || [...r.querySelectorAll("input[type=date]")].map((i) => i.value)[0],
      ),
    );
  console.log("  ", await datas());
  await p.fill("#imp-vence", "2027-02");
  await p.dispatchEvent("#imp-vence", "change");
  await p.waitForTimeout(300);
  ok("troca de mês mantém o campo", (await p.inputValue("#imp-vence")) === "2027-02");
  await p.fill("#imp-vence", "2027-01");
  await p.dispatchEvent("#imp-vence", "change");
  await p.waitForTimeout(300);
  await p.fill("#imp-total", "150,00");
  await p.click("#btn-go-none").catch(() => {});
  await p.click("#imp-go");
  await p.waitForTimeout(500);
  const r = await p.textContent("#imp-result");
  console.log("  ", r);
  ok("confere o total", /Fatura conferida/.test(r));
  const d = await p.evaluate(() => JSON.parse(localStorage["financas-mvp-v2"]));
  const pc = d.lancamentos.filter((l) => l.parcela).sort((a, b) => a.parcela.n - b.parcela.n);
  console.log(
    "  ",
    pc.map((l) => l.parcela.n + ":" + l.data),
  );
  ok("parcela 3 cai na fatura de janeiro", pc[0].data === "2026-11-24");
  console.log("errs", errs);
  await b.close();
})();
