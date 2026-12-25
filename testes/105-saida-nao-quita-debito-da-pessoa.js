// Dinheiro que sai para quem já te deve aumenta o débito: a ficha não pode oferecer "Quita o débito anterior".
const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1200 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.stack));
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    db.contas = [{ id: "cbb", nome: "BB", saldoInicial: 100000, dataSaldo: "2026-01-01" }];
    const mov = (id, pessoaId, tipo, data, cents, extra) =>
      Object.assign({ id, pessoaId, tipo, data, cents, desc: "Pix " + id, catId: tipo === "despesa" ? "" : null, contaId: "cbb", pagamento: "pix" }, extra);
    db.pessoas = ["Ana", "Bia", "Caio", "Davi"].map((nome) => ({ id: nome, nome, saldoInicial: 0 }));
    db.migracoes = Object.assign({}, db.migracoes, { acerto57: true });
    db.lancamentos.push(
      // Ana te deve e sai mais dinheiro: soma
      mov("a1", "Ana", "despesa", "2026-10-01", 10000, { acerto: "novo" }),
      mov("a2", "Ana", "despesa", "2026-10-05", 25000),
      // você deve à Bia e entra mais dinheiro: soma
      mov("b1", "Bia", "receita", "2026-10-01", 10000, { acerto: "novo" }),
      mov("b2", "Bia", "receita", "2026-10-05", 25000),
      // você deve ao Caio e paga: quita
      mov("c1", "Caio", "receita", "2026-10-01", 10000, { acerto: "novo" }),
      mov("c2", "Caio", "despesa", "2026-10-05", 10000),
      // resposta "quita" gravada antes da correção
      mov("d1", "Davi", "despesa", "2026-10-01", 10000, { acerto: "novo" }),
      mov("d2", "Davi", "despesa", "2026-10-05", 25000, { acerto: "anterior" }),
    );
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click("[data-view=pessoas]");
  for (const nome of ["Ana", "Bia", "Caio", "Davi"]) {
    await p.click(`#pessoas-list button:has-text("${nome}")`);
    await p.waitForTimeout(100);
    console.log(nome, "| oferece quitar:", await p.locator('#pes-ficha button:has-text("Quita o débito anterior")').count());
    console.log(await T("#pes-ficha"));
  }
  await p.click('#pessoas-list button:has-text("Ana")');
  await p.click('#pes-ficha button:has-text("É algo novo")');
  await p.waitForTimeout(200);
  console.log("ANA CONFIRMADA", await T("#pes-ficha"));
  console.log("ERRS", errs);
  await b.close();
})();
