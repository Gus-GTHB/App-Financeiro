const { chromium, APP, lerDado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  let f = 0;
  const ok = (n, c) => {
    if (!c) f++;
    console.log(c ? "ok  " : "FAIL", n);
  };
  const ctx = await b.newContext({ viewport: { width: 1200, height: 1000 } });
  await ctx.addInitScript((d) => {
    if (!localStorage.getItem("financas-mvp-v2")) localStorage.setItem("financas-mvp-v2", d);
  }, lerDado("receita-dividida.json"));
  const p = await ctx.newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(500);
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  const D = () => p.evaluate(() => JSON.parse(localStorage["financas-mvp-v2"]));
  const salvar = async () => {
    await p.click("#form-rec button[type=submit]:not(#btn-save-rec-outra)");
    await p.waitForTimeout(250);
  };
  const lista = async () => {
    await p.click("[data-view=lancamentos]");
    await p.fill("#filtro-mes", "2026-12");
    await p.dispatchEvent("#filtro-mes", "input");
    await p.dispatchEvent("#filtro-mes", "change");
    await p.waitForTimeout(150);
  };
  const editar = async (t) => {
    await p.locator("#lanc-table tr", { hasText: t }).locator('button:has-text("Editar")').click();
    await p.waitForTimeout(150);
  };
  const rows = p.locator("#rec-split-linhas .split-linha");
  await lista();
  await editar("misturado");
  await p.check("#rec-split-on");
  await rows.nth(0).locator("input").fill("2200,00");
  await rows.nth(1).locator("select").first().selectOption({ label: "13º salário" });
  await rows.nth(1).locator("input").fill("2000,00");
  await salvar();
  ok("não salva se não fecha", /soma/.test(await T("#err-rec-split")));
  await rows.nth(1).locator("input").fill("2550,00");
  await rows.nth(1).locator("select").nth(1).selectOption("ant");
  await salvar();
  let l = (await D()).lancamentos.find((x) => x.id === "sp2");
  ok("um lançamento com duas partes", l.cents === 475000 && l.partes.length === 2 && l.partes[1].competencia === "2026-11" && !l.competencia);
  ok("lista mostra as partes", /dividido: Adiantamento R\$ 2\.200,00 \+ 13º salário R\$ 2\.550,00/.test(await T("#lanc-table")));
  await editar("misturado");
  ok("reabre com as partes", (await rows.count()) === 2 && (await rows.nth(1).locator("select").nth(1).inputValue()) === "ant");
  await p.click("#rec-split-mais");
  await rows.nth(2).locator("button").click();
  ok("remove parte", (await rows.count()) === 2);
  await p.click('#dlg-rec button:has-text("Cancelar")');
  await p.click("[data-view=resumo]");
  await p.waitForTimeout(150);
  let t = await T("#income-by-cat");
  console.log("  ", t);
  ok("caixa: cada parte na categoria", /13º salárioR\$\s2\.550/.test(t) && /AdiantamentoR\$\s2\.200/.test(t));
  await p.locator("#income-by-cat button, #income-by-cat [role=button]", { hasText: "13º" }).first().click();
  await p.waitForTimeout(200);
  ok("detalhe mostra só a parte", /2\.550/.test(await T("#drill-body")) && !/4\.750/.test(await T("#drill-body")));
  await p.keyboard.press("Escape");
  // categorias: juntar leva a parte, sem trocar a principal; desfazer volta
  await lista();
  await editar("misturado");
  await p.uncheck("#rec-split-on");
  await salvar();
  l = (await D()).lancamentos.find((x) => x.id === "sp2");
  ok("desfaz a divisão", !l.partes && l.cents === 475000);
  // pessoa marcada esconde a divisão
  await editar("misturado");
  await p.check("#rec-pes-on");
  ok("com pessoa não divide", !(await p.isVisible("#rec-split-fs")));
  if (await p.isVisible("#dlg-pessoa")) await p.keyboard.press("Escape");
  await p.waitForTimeout(150);
  await p.click('#dlg-rec button:has-text("Cancelar")');
  // importação
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.waitForTimeout(200);
  await p.setInputFiles("#imp-file", {
    name: "x.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Data;Histórico;Valor\n21/12/2026;Deposito Exemplo Folha;6000,00\n"),
  });
  await p.waitForTimeout(600);
  if (await p.isVisible("#imp-conta")) await p.selectOption("#imp-conta", { index: 1 }).catch(() => {});
  await p.waitForTimeout(300);
  await p.click('#dlg-import button:has-text("Dividir em partes")');
  const ir = p.locator("#dlg-import .split-linha");
  await ir.nth(0).locator("select").first().selectOption({ label: "Salário" });
  await ir.nth(0).locator("input").fill("4000,00");
  await ir.nth(1).locator("select").first().selectOption({ label: "Férias" });
  await ir.nth(1).locator("input").fill("1000,00");
  await p.screenshot({ path: temp("b8.png") });
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  ok("importação barra soma errada", /soma/.test(await T("#err-imp-geral")));
  await ir.nth(1).locator("input").fill("2000,00");
  await p.click("#imp-go");
  await p.waitForTimeout(500);
  let d = await D();
  l = d.lancamentos.find((x) => x.cents === 600000);
  ok("importado dividido", l && l.partes && l.partes.length === 2 && l.importId);
  ok("um só crédito", d.lancamentos.filter((x) => x.importLote && x.importLote === l.importLote).length === 1);
  await p.screenshot({ path: temp("b9.png") });
  console.log("ERRS", errs, "falhas", f);
  await b.close();
})();
