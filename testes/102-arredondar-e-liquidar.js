// Conta feita por aproximação: o botão da ficha zera a sobra e deixa o arredondamento no histórico.
const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1000 } });
  p.setDefaultTimeout(5000);
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const T = async (s) => (await p.innerText(s)).replace(/\s+/g, " ").trim();
  const banco = () => p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const aba = async (v) => {
    await p.click(`.nav-tab[data-view="${v}"]`);
    await p.waitForTimeout(150);
  };
  const pessoa = async (nome) => {
    await aba("pessoas");
    await p.locator("#pessoas-list .pes-item", { hasText: nome }).click();
    await p.waitForTimeout(100);
  };
  const botao = p.locator("#pes-ficha button", { hasText: "Arredondar e liquidar" });
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    db.migracoes.acerto57 = true;
    db.contas = [{ id: "cc1", nome: "BB", saldoInicial: 100000, dataSaldo: "2026-01-01" }];
    db.pessoas = ["Bia", "Caio", "Duda"].map((nome, i) => ({ id: "p" + i, nome, saldoInicial: 0, dataSaldo: "2026-01-01" }));
    const l = (id, tipo, cents, data, pessoaId, acerto) =>
      db.lancamentos.push({ id, tipo, cents, data, pessoaId, desc: "Pix", catId: null, budget: null, contaId: "cc1", pagamento: "pix", acerto });
    l("a1", "despesa", 10050, "2026-12-01", "p0", "novo");
    l("a2", "receita", 10000, "2026-12-10", "p0", "anterior");
    l("b1", "receita", 5000, "2026-12-02", "p1", "novo");
    l("b2", "despesa", 4970, "2026-12-11", "p1", "anterior");
    l("c1", "despesa", 3000, "2026-12-03", "p2", "novo");
    l("c2", "receita", 2990, "2026-12-12", "p2");
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  const fora = async () => {
    await aba("contas");
    const contas = await T("#contas-list");
    await aba("resumo");
    return [contas, await T("#kpi-expense"), await T("#kpi-income")].join(" | ");
  };
  const antes = await fora();

  await pessoa("Bia");
  ok("mostra a sobra no botão", /R\$ 0,50/.test(await botao.innerText()));
  await botao.click();
  console.log("AVISO", await T("#dlg-confirm"));
  await p.keyboard.press("Escape");
  ok("cancelar não muda nada", (await banco()).lancamentos.length === 6);
  await botao.click();
  await p.click("#confirm-ok");
  await p.waitForTimeout(250);
  console.log("BIA", await T("#pes-ficha"));
  await p.screenshot({ path: temp("arredondar.png") });
  ok("quem devia fica quite", /Tudo acertado/.test(await T("#pes-ficha")) && !(await botao.count()));

  await pessoa("Caio");
  await botao.click();
  await p.click("#confirm-ok");
  await p.waitForTimeout(250);
  console.log("CAIO", await T("#pes-ficha"));
  ok("também liquida o que eu devia", /Tudo acertado/.test(await T("#pes-ficha")) && !(await botao.count()));

  await pessoa("Duda");
  await botao.click();
  await p.waitForTimeout(150);
  ok("com movimento a confirmar, não liquida", !(await p.isVisible("#dlg-confirm")) && (await banco()).lancamentos.length === 8);

  ok("contas, receitas e despesas iguais", (await fora()) === antes);
  await p.reload();
  await p.waitForTimeout(400);
  await pessoa("Bia");
  ok("continua depois de reabrir", /Tudo acertado/.test(await T("#pes-ficha")));

  await aba("lancamentos");
  const linha = p.locator("#lanc-table tr", { hasText: "Arredondamento com Bia" });
  ok("aparece em Lançamentos com o nome certo", (await linha.count()) === 1);
  await linha.locator("button", { hasText: "Editar" }).click();
  ok("editar oferece tirar", /Tirar o arredondamento/.test(await T("#dlg-confirm")));
  await p.keyboard.press("Escape");

  await pessoa("Bia");
  await p.locator("#pes-ficha tr.lin", { hasText: "Arredondamento" }).click();
  await p.click("#confirm-ok");
  await p.waitForTimeout(250);
  ok("tirar devolve a sobra", /Bia te deve R\$ 0,50/.test(await T("#pes-ficha")));
  console.log("ERRS", errs);
  await b.close();
})();
