// Loja classificada na fatura nova: o app sugere a mesma categoria para as despesas antigas em "Sem categoria".
const { chromium, APP, dado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 1100 } });
  p.setDefaultTimeout(5000);
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const T = async (s) => (await p.innerText(s)).replace(/\s+/g, " ").trim();
  const cats = async () => {
    const d = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
    return Object.fromEntries(d.lancamentos.map((l) => [l.id, d.categorias.find((c) => c.id === l.catId).nome]));
  };
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    db.cartoes = [{ id: "cnu", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
    if (!db.categorias.some((c) => c.id === "c-sem-categoria"))
      db.categorias.push({ id: "c-sem-categoria", nome: "Sem categoria", tipo: "despesa", grupoId: null, budgetDefault: null });
    const d = (id, data, desc, catId) =>
      db.lancamentos.push({ id, tipo: "despesa", cents: 1000, data, desc, catId, budget: null, pagamento: "credito", cartaoId: "cnu" });
    const sem = "c-sem-categoria";
    d("v1", "2026-09-05", "Zyqx Comercio Ltda", sem);
    d("v2", "2026-10-05", "Zyqx Comercio Ltda", sem);
    d("v3", "2026-10-06", "Zyqx Outra Filial", sem);
    d("v4", "2026-10-07", "Desconhecida Total", sem);
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  ok("sem nada classificado, não há sugestão", (await p.isVisible("#semcat-aviso")) && !(await p.isVisible("#semcat-sug")));

  // fatura mais nova: escolhe a categoria de Zyqx na importação
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.waitForTimeout(150);
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  await p.setInputFiles("#imp-file", dado("faturas/pessoas-a.ofx"));
  await p.waitForTimeout(400);
  await p.locator("#imp-preview tbody tr", { hasText: "R$ 40,00" }).locator("select").first().selectOption({ label: "Supermercado" });
  await p.click("#imp-go");
  await p.waitForTimeout(500);
  console.log("RESULTADO", await T("#imp-result"));
  ok("importar não muda as antigas", (await cats()).v1 === "Sem categoria");
  await p.locator("#imp-result button", { hasText: "Ver sugestões" }).click();
  console.log("LISTA", await p.locator(".semcat-linha label").allInnerTexts());
  await p.keyboard.press("Escape");
  await p.click("#imp-cancel");

  await p.click('.nav-tab[data-view="resumo"]');
  ok("aviso do Resumo conta as sugestões", /\(3\)/.test(await T("#semcat-sug")));
  await p.click("#semcat-sug");
  await p.waitForTimeout(150);
  await p.screenshot({ path: temp("sugestoes.png") });
  const exata = p.locator(".semcat-linha", { hasText: "Zyqx Comercio" });
  const parecida = p.locator(".semcat-linha", { hasText: "Zyqx Outra" });
  ok(
    "mesma loja vem marcada, com a categoria",
    (await exata.locator("input").isChecked()) && /Supermercado/.test(await exata.locator("select option:checked").innerText()),
  );
  ok("loja parecida vem desmarcada", !(await parecida.locator("input").isChecked()));
  ok("desconhecida não aparece", !/Desconhecida/.test(await T("#semcat-lista")));
  await p.click("#semcat-aplicar");
  await p.waitForTimeout(250);
  let c = await cats();
  ok(
    "classifica só o que estava marcado",
    c.v1 === "Supermercado" && c.v2 === "Supermercado" && c.v3 === "Sem categoria" && c.v4 === "Sem categoria",
  );
  await p.click("#aviso-desfazer button");
  await p.waitForTimeout(250);
  c = await cats();
  ok("desfazer volta tudo", c.v1 === "Sem categoria" && c.v2 === "Sem categoria");

  await p.setViewportSize({ width: 390, height: 800 });
  await p.click("#semcat-sug");
  ok("cabe no celular", await p.$eval("#dlg-semcat", (d) => d.scrollWidth <= d.clientWidth + 1));
  await p.screenshot({ path: temp("sugestoes-celular.png") });
  console.log("ERRS", errs);
  await b.close();
})();
