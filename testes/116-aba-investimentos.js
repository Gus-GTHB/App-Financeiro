// Aba Investimentos: carteira, ficha do ativo, lançamentos e proventos, juntando os relatórios com o que já está no app.
// Os ativos e os valores são inventados.
const { chromium, APP, lerDado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch(), errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  const dados = () => p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const texto = async (q) => (await p.innerText(q)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(300);
  await p.evaluate((novo) => {
    localStorage.setItem("financas-mvp-v2", JSON.stringify(Object.assign(JSON.parse(localStorage.getItem("financas-mvp-v2")), novo)));
  }, JSON.parse(lerDado("investimentos.json")));
  await p.reload();
  await p.waitForTimeout(400);
  const antes = await dados();
  await p.click(".nav-tab[data-view=investimentos]");
  console.log("  ", await texto("#inv-tot"));
  const abrir = async (grupo, ativo) => {
    const g = p.locator(".inv-grupo", { hasText: grupo });
    if (!(await g.evaluate((d) => d.open))) await g.locator("summary").click();
    await g.locator(".inv-item", { hasText: ativo }).click();
    return texto("#inv-ficha");
  };
  const abcd = await abrir("Renda Variável", "ABCD4");
  console.log("  ", abcd);
  ok("nota de corretagem vai para a única compra do mês", /06\/11\/2026 Aplicação R\$ 964,32/.test(abcd));
  ok("compra não aparece duas vezes", (abcd.match(/Aplicação|Compra no mês/g) || []).length === 1);
  ok("quantidade vem do provento", /Quantidade 250/.test(abcd));
  ok("título que venceu fica fora da carteira, com entrada e saída", /12\/08\/2026 Resgate R\$ 10\.610,00 10\/02\/2026 Aplicação R\$ 10\.000,00/.test(await abrir("Fora da carteira hoje", "PRE 180")));
  await p.screenshot({ path: temp("116-ficha.png") });

  await p.click("[data-ia=movs]");
  await p.selectOption("[aria-label=Mês]", "10");
  const out = await texto("#inv-corpo .stack");
  ok("provento que só existe no relatório vem marcado", /IJKL4 Dividendos Só no relatório R\$ 43,50/.test(out));
  await p.selectOption("[aria-label=Mês]", "");
  await p.selectOption("[aria-label=Tipo]", "falta");
  ok("ativo achado só pelo valor pede confirmação", /LCI 540 DIAS Aplicação Provável, pelo valor/.test(await texto("#inv-corpo .stack")));
  await p.locator(".inv-escolha .btn").first().click();
  ok("depois de confirmar, nada falta", /Nenhum movimento/.test(await texto("#inv-corpo .stack")));
  ok("a escolha fica na aplicação", (await dados()).transfs.filter((t) => t.ativo === "lci 540 dias").length === 1);
  ok("abrir a aba não lança nada", (await dados()).lancamentos.length === antes.lancamentos.length);

  await p.click("[data-ia=prov]");
  ok("provento só do relatório entra na soma", /Total 2\.762,64/.test(await texto(".inv-matriz")));
  await p.locator("button.inv-col").last().click();
  ok("tocar no mês abre os lançamentos dele", (await p.locator(".inv-mes").allInnerTexts()).join() === "Novembro de 2026");
  ok("sem rolagem lateral", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("erros:", errs.length ? errs : "nenhum");
  await b.close();
})();
