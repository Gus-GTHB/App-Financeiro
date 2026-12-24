const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 2000 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.stack));
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    db.cartoes = [{ id: "cnu", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
    db.pessoas = [{ id: "pe1", nome: "Bia", saldoInicial: 0, dataSaldo: "2026-01-01" }];
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.waitForTimeout(150);
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  await p.setInputFiles("#imp-file", dado("faturas/pessoas-a.ofx"));
  await p.waitForTimeout(400);
  const row = (t) => p.locator("#imp-preview tbody tr", { hasText: t });
  // 1) Zyqx 40: tudo + lembrar
  const z40 = row("R$ 40,00");
  await z40.locator(".pc-btn").click();
  await z40.locator(".pc-seg button", { hasText: "Tudo" }).click();
  await z40.locator(".pc-panel input[type=checkbox]").check();
  console.log("Z40 cat", await z40.locator("select").first().inputValue());
  // 2) Zyqx 60: metade
  const z60 = row("R$ 60,00");
  await z60.locator(".pc-btn").click();
  console.log("Z60 chip", await z60.locator(".pc-chip").innerText());
  // 3) Qwvb 25: outro 10
  const q = row("R$ 25,00");
  await q.locator(".pc-btn").click();
  await q.locator(".pc-seg button", { hasText: "Outro" }).click();
  await q.locator(".pc-panel input[type=text]").fill("30,00");
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  console.log("ERRO outro invalido:", await T("#err-imp-geral"));
  await row("R$ 25,00").locator(".pc-panel input[type=text]").fill("10,00");
  // 4) parcela 1/3: metade
  const par = row("R$ 90,00");
  await par.locator(".pc-btn").click();
  console.log("PARC chip", await par.locator(".pc-chip").innerText());
  await p.click("#imp-go");
  await p.waitForTimeout(700);
  console.log("RES", (await T("#imp-result")).slice(0, 600));
  let D = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const L = D.lancamentos.filter((l) => l.importLote);
  const grupos = [...new Set(L.filter((l) => l.parcela).map((l) => l.parcela.grupo))];
  console.log(
    "LANCS",
    L.map(
      (l) =>
        `${l.desc}|${l.cents}|${l.catId ? "cat" : "-"}|${l.pessoaId || "-"}|${l.divisao ? "div" : "-"}|${l.parcela ? l.parcela.n + "/" + l.parcela.total + ":grupo " + grupos.indexOf(l.parcela.grupo) : "-"}`,
    ).join("\n  "),
  );
  console.log(
    "SOMA",
    L.reduce((s, l) => s + l.cents, 0),
    "LOJAS",
    JSON.stringify(D.config.pcLoja),
  );
  // 5) segunda fatura: parcela 2/3 deve casar com a prevista, sem duplicar
  await p.$eval("#imp-file", (i) => (i.value = ""));
  await p.setInputFiles("#imp-file", dado("faturas/pessoas-b.ofx"));
  await p.waitForTimeout(500);
  console.log("INFO2", (await T("#imp-info")).slice(0, 400));
  console.log("ROWS2", await p.$$eval("#imp-preview tbody tr", (trs) => trs.map((t) => t.innerText.replace(/\s+/g, " ").slice(0, 110)).join(" || ")));
  await p.click("#imp-go");
  await p.waitForTimeout(600);
  D = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  console.log(
    "PAR2",
    D.lancamentos
      .filter((l) => /Loja Par/.test(l.desc || ""))
      .map((l) => `${l.parcela.n}|${l.cents}|${l.pessoaId || "-"}|${l.data}`)
      .join(" ; "),
  );
  console.log("RES2", (await T("#imp-result")).slice(0, 400));
  // pendências da pessoa
  await p.keyboard.press("Escape");
  console.log("PEND", (await p.$eval("#view-pessoas", (e) => e.innerText.replace(/\s+/g, " "))).slice(0, 300));
  console.log("ERRS", errs);
  await b.close();
})();
