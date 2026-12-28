// "Outros" do relatório vira FI-Infra e ETF, na Carteira e na aba Contas. Os valores são inventados.
const { chromium, APP, lerDado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch(), errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  const d = JSON.parse(lerDado("investimentos.json"));
  const inv = d.contas.find((c) => c.carteira), rel = inv.relatorios[inv.relatorios.length - 1];
  const novos = [["JURO11", "Outros", 100000], ["IMAB11", "Outros", 50000], ["BOVA11", "Renda Variável", 30000], ["ZZZZ11", "Outros", 20000]];
  novos.forEach(([n, g, cents]) => { [rel.itens, inv.carteira.itens].forEach((l) => l.push({ n, g, cents, ganho: 100, ant: cents - 100, apl: 0, res: 0, ev: 0 })); rel.cents += cents; });
  await p.goto(APP);
  await p.waitForTimeout(300);
  await p.evaluate((novo) => {
    localStorage.setItem("financas-mvp-v2", JSON.stringify(Object.assign(JSON.parse(localStorage.getItem("financas-mvp-v2")), novo)));
  }, d);
  await p.reload();
  await p.waitForTimeout(400);
  await p.click(".nav-tab[data-view=investimentos]");
  const grupo = async (t) => {
    const g = p.locator(".inv-grupo", { has: p.locator("summary b", { hasText: new RegExp("^" + t + "$") }) });
    if (!(await g.evaluate((x) => x.open))) await g.locator("summary").click();
    return (await g.innerText()).replace(/\s+/g, " ");
  };
  const etf = await grupo("ETF");
  ok("FI-Infra tem grupo próprio", /R\$ 1\.000,00.*JURO11/.test(await grupo("FI-Infra")));
  ok("ETFs juntos, inclusive o que vinha em Renda Variável", /R\$ 800,00/.test(etf) && /IMAB11/.test(etf) && /BOVA11/.test(etf));
  const acoes = await grupo("Renda Variável");
  ok("Renda Variável fica com as ações", /ABCD4/.test(acoes) && !/BOVA11/.test(acoes));
  const outros = await grupo("Outros");
  ok("código desconhecido continua no grupo do banco", /ZZZZ11/.test(outros) && !/JURO11|IMAB11/.test(outros));
  await p.screenshot({ path: temp("118-grupos.png"), fullPage: true });
  await p.click(".nav-tab[data-view=contas]");
  const conta = await p.locator(".carteira").evaluate((x) => x.textContent);
  ok("mesmos grupos na aba Contas", /FI-Infra · /.test(conta) && /ETF · /.test(conta));
  const g = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")).contas.find((c) => c.carteira).carteira.itens.find((x) => x.n === "JURO11").g);
  ok("o dado guardado não muda", g === "Outros");
  console.log("erros:", errs.length ? errs : "nenhum");
  await b.close();
})();
