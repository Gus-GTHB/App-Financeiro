const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 2200 } });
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
  // cadastrar o trabalho pelo botão do painel
  await p.click("[data-view=pessoas]");
  await p.click("#btn-new-pessoa");
  await p.waitForTimeout(80);
  await p.fill("#pessoa-nome", "Empresax");
  await p.selectOption("#pessoa-tipo", "trabalho");
  console.log("SIT oculta", await p.isHidden("#pessoa-situacao-wrap"), await T("#pessoa-tipo-dica"));
  await p.click("#form-pessoa button[type=submit]");
  await p.waitForTimeout(300);
  // importar fatura e marcar linha como trabalho
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.waitForTimeout(150);
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  await p.setInputFiles("#imp-file", dado("faturas/pessoas-a.ofx"));
  await p.waitForTimeout(500);
  const row = (t) => p.locator("#imp-preview tbody tr", { hasText: t });
  const r = row("R$ 100,00");
  await r.locator(".pc-btn").click();
  await r.locator(".pc-panel select").selectOption({ label: "Empresax (trabalho, não cobrar)" });
  await r.locator(".pc-seg button", { hasText: "Tudo" }).click();
  console.log(
    "TXT",
    await r
      .locator(".pc-panel")
      .innerText()
      .then((t) => t.replace(/\s+/g, " ")),
  );
  await p.click("#imp-go");
  await p.waitForTimeout(700);
  console.log("RES", (await T("#imp-result")).slice(0, 420));
  await p.keyboard.press("Escape");
  await p.waitForTimeout(200);
  const D = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const pt = D.pessoas.find((x) => x.nome === "Empresax");
  console.log(
    "PESSOA",
    pt.tipo,
    pt.saldoInicial,
    "| lanc",
    D.lancamentos
      .filter((l) => l.pessoaId === pt.id)
      .map((l) => l.desc + ":" + l.cents)
      .join(),
  );
  await p.click("[data-view=pessoas]");
  await p.click("#pes-filtro [data-pf=trab]");
  console.log("PAINEL", (await T("#pes-ficha")).slice(0, 500));
  console.log("AVISO terceiros hidden", await p.isHidden("#contas-terceiros"));
  // opções de receita não incluem trabalho
  await p.click("[data-view=lancamentos]");
  await p.click("#btn-new-rec");
  await p.waitForTimeout(150);
  console.log("REC opts", await p.$$eval("#rec-cat option", (o) => o.map((x) => x.textContent).filter((t) => /Empresax/.test(t))));
  await p.keyboard.press("Escape");
  // Analisar mês
  await p.click("[data-view=resumo]");
  await p.evaluate(() => {
    const i = document.querySelector("#resumo-mes");
    i.value = "2026-12";
    i.dispatchEvent(new Event("change"));
  });
  await p.click("#btn-analisar-mes");
  await p.waitForTimeout(300);
  console.log("ANALISE", (await T("#analise-body")).match(/Gastos do trabalho[^R]*R\$ [\d.,]+/));
  console.log("ERRS", errs);
  await b.close();
})();
