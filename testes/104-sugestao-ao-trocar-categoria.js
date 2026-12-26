// Trocar a categoria de uma loja sugere a troca para as despesas antigas dela que já têm outra categoria.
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
  const linha = (t) => p.locator(".semcat-linha", { hasText: t });
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    db.cartoes = [{ id: "cnu", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
    const cat = (n) => db.categorias.find((c) => c.nome === n).id;
    const d = (id, data, desc, nome) =>
      db.lancamentos.push({ id, tipo: "despesa", cents: 1000, data, desc, catId: cat(nome), budget: null, pagamento: "credito", cartaoId: "cnu" });
    // Zyqx: categoria antiga; Mista: duas categorias no mesmo mês; Certa: sempre igual; Nova: já mudou na compra mais recente
    d("z1", "2026-09-05", "Zyqx Comercio Ltda", "Padaria");
    d("z2", "2026-10-05", "Zyqx Comercio Ltda", "Padaria");
    d("m1", "2026-09-06", "Mista Loja", "Padaria");
    d("m2", "2026-10-06", "Mista Loja", "Farmácia");
    d("m3", "2026-10-08", "Mista Loja", "Supermercado");
    d("c1", "2026-09-07", "Certa Loja", "Farmácia");
    d("c2", "2026-10-07", "Certa Loja", "Farmácia");
    d("n1", "2026-09-08", "Nova Escolha", "Padaria");
    d("n2", "2026-10-08", "Nova Escolha", "Supermercado");
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);

  // o que já estava classificado de forma diferente na compra mais recente
  console.log("AVISO", await T("#semcat-aviso"));
  await p.click("#semcat-sug");
  await p.waitForTimeout(100);
  ok("só a loja que mudou aparece", (await p.locator(".semcat-linha").count()) === 1 && (await linha("Nova Escolha").count()) === 1);
  ok("mostra a atual e a nova", /Hoje em Padaria · sugestão: Supermercado/.test(await T(".semcat-linha")));
  ok("vem desmarcada", !(await p.isChecked(".semcat-linha input")) && (await p.isDisabled("#semcat-aplicar")));
  await p.click('.semcat-linha button:has-text("Manter como está")');
  await p.waitForTimeout(150);
  ok("manter como está tira a sugestão", !(await p.isVisible("#dlg-semcat")) && !(await p.isVisible("#semcat-aviso")));

  // troca na importação da fatura nova
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.waitForTimeout(150);
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  await p.setInputFiles("#imp-file", dado("faturas/pessoas-a.ofx"));
  await p.waitForTimeout(400);
  const z = p.locator("#imp-preview tbody tr", { hasText: "R$ 40,00" }).locator("select").first();
  ok("vem preenchida com a antiga", (await z.locator("option:checked").innerText()) === "Padaria");
  await z.selectOption({ label: "Supermercado" });
  await p.click("#imp-go");
  await p.waitForTimeout(500);
  ok("importar não muda as antigas", (await cats()).z1 === "Padaria");
  await p.locator("#imp-result button", { hasText: "Ver sugestões" }).click();
  await linha("Zyqx").locator("input").check();
  await p.screenshot({ path: temp("troca.png") });
  await p.click("#semcat-aplicar");
  await p.waitForTimeout(250);
  let c = await cats();
  ok("troca só o confirmado", c.z1 === "Supermercado" && c.z2 === "Supermercado" && c.m1 === "Padaria" && c.n1 === "Padaria");
  await p.click("#imp-cancel");

  // troca ao editar uma despesa antiga: vale a última escolha, não a data da compra
  await p.click('.nav-tab[data-view="lancamentos"]');
  await p.fill("#filtro-mes", "2026-09");
  await p.dispatchEvent("#filtro-mes", "input");
  await p.waitForTimeout(150);
  await p.locator("#lanc-table tr", { hasText: "Certa Loja" }).locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(80);
  await p.selectOption("#lanc-cat", { label: "Academia" });
  await p.click("#btn-save-lanc");
  await p.waitForTimeout(500);
  ok(
    "editar abre a sugestão só dessa loja",
    (await p.locator(".semcat-linha").count()) === 1 && /Hoje em Farmácia · sugestão: Academia/.test(await T(".semcat-linha")),
  );
  await p.keyboard.press("Escape");
  c = await cats();
  ok("fechar não muda nada", c.c1 === "Academia" && c.c2 === "Farmácia");
  await p.reload();
  await p.waitForTimeout(400);
  ok("a sugestão continua no Resumo", /\(1\)/.test(await T("#semcat-sug")));
  console.log("ERRS", errs);
  await b.close();
})();
