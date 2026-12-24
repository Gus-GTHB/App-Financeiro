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
    db.config.pcLoja = { "zyqx comercio": { pes: "pe1", modo: "tudo" } };
    const sup = db.categorias.find((c) => c.nome === "Supermercado");
    db.lancamentos.push({
      id: "m1",
      tipo: "despesa",
      cents: 12000,
      data: "2026-12-05",
      catId: sup.id,
      desc: "Mercado Bom",
      budget: "variavel",
      pagamento: "credito",
      cartaoId: "cnu",
    });
    db.lancamentos.push({
      id: "m2",
      tipo: "despesa",
      cents: 8000,
      data: "2026-12-06",
      catId: sup.id,
      desc: "Padaria Boa",
      budget: "variavel",
      pagamento: "credito",
      cartaoId: "cnu",
    });
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click("[data-view=contas]");
  await p.waitForTimeout(200);
  await p.selectOption("#fat-cartao", "cartao:cnu");
  await p.fill("#fat-mes", "2027-01");
  await p.dispatchEvent("#fat-mes", "change");
  await p.waitForTimeout(200);
  console.log("TOTAL0", await T("#fat-total"));
  const row = (t) => p.locator("#fat-tabela tbody tr").nth(t === "Mercado Bom" ? 0 : 1);
  // metade
  await row("Mercado Bom").locator(".pc-btn").click();
  console.log("CHIP", await row("Mercado Bom").locator(".pc-chip").innerText());
  // padaria: outro valor inválido
  await row("Padaria Boa").locator(".pc-btn").click();
  await row("Padaria Boa").locator(".pc-seg button", { hasText: "Outro" }).click();
  await row("Padaria Boa").locator(".pc-panel input[type=text]").fill("90,00");
  await p.click("#fat-salvar");
  await p.waitForTimeout(200);
  console.log("ERR", await T("#err-fat"));
  await row("Padaria Boa").locator(".pc-panel input[type=text]").fill("20,00");
  await p.click("#fat-salvar");
  await p.waitForTimeout(400);
  console.log("ERR2", await T("#err-fat"), "| TOTAL", await T("#fat-total"));
  let D = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  console.log(
    "LANCS",
    D.lancamentos
      .filter((l) => /Mercado Bom|Padaria Boa/.test(l.desc || ""))
      .map((l) => `${l.desc}|${l.cents}|${l.catId ? "cat" : "-"}|${l.pessoaId || "-"}|${l.divisao ? "div" : "-"}`)
      .join(" ; "),
  );
  console.log(
    "LINHAS",
    await p.$$eval("#fat-tabela tbody tr", (t) =>
      t
        .map(
          (x) =>
            [...x.querySelectorAll("input.input")].map((i) => i.value).join(",") + " " + (x.querySelector(".pc-chip") || { innerText: "" }).innerText,
        )
        .join(" || "),
    ),
  );
  // importar outra fatura: loja lembrada vem sugerida
  await p.click("#btn-import-extrato");
  await p.waitForTimeout(150);
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  await p.setInputFiles("#imp-file", dado("faturas/pessoas-a.ofx"));
  await p.waitForTimeout(500);
  const z = p.locator("#imp-preview tbody tr", { hasText: "R$ 40,00" });
  console.log("SUG", await z.first().locator(".pc-chip").innerText(), "| cat", await z.first().locator("select").first().inputValue());
  // em massa: marcar tudo, só Posto como "tudo"
  await p.click("#imp-none");
  await p.locator("#imp-preview tbody tr", { hasText: "R$ 100,00" }).locator("input[type=checkbox]").check();
  await p.click("#imp-pc-bulk");
  await p.click('#imp-pc-bulk-panel button:has-text("Aplicar")');
  await p.waitForTimeout(200);
  console.log("BULK", await p.locator("#imp-preview tbody tr", { hasText: "R$ 100,00" }).locator("select").first().inputValue());
  console.log("ERRS", errs);
  await b.close();
})();
