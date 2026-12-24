const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 900, height: 1400 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem("financas-theme", "light"));
  await p.goto(APP);
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    const cats = d.categorias.filter((c) => c.tipo === "despesa" && c.id !== "c-sem-categoria");
    const L = (id, cents, data, catId, desc, extra) => Object.assign({ id, tipo: "despesa", cents, data, catId, desc, budget: null }, extra);
    const R = (id, cents, data) => ({ id, tipo: "receita", cents, data, desc: "Salário", categoria: "Salário", catId: "rc-salario", budget: null });
    d.lancamentos = [];
    const A = d.lancamentos;
    ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12"].forEach((m, i) => {
      A.push(R("r" + i, 1100000, m + "-05"));
      A.push(L("al" + i, 220000, m + "-06", cats[0].id, "Aluguel casa"));
      A.push(L("nf" + i, i < 4 ? 4590 : 5990, m + "-10", cats[1].id, "Netflix Streaming"));
      A.push(L("mk" + i, 60000 + i * 3000, m + "-12", cats[2].id, "Mercado Bom Preço"));
      A.push(L("mk2" + i, 30000, m + "-18", cats[2].id, "Mercado Bom Preço"));
    });
    A.push(L("hv", 200300, "2026-11-14", cats[3].id, "Hotel Viagem Resort"));
    A.push(L("nv", 9900, "2026-11-20", cats[3].id, "Loja Nova Coisa"));
    A.push(L("sc", 12500, "2026-11-22", "c-sem-categoria", "Zyqx comercio"));
    A.push(L("sc2", 8000, "2026-12-12", "c-sem-categoria", "Outro lugar"));
    for (let k = 0; k < 6; k++) {
      const n = k + 1,
        m = ["2026-11", "2026-12", "2027-01", "2027-02", "2027-03", "2027-04"][k];
      A.push(
        L("pp" + k, 21000, m + "-15", cats[3].id, "Moto Peças " + n + "/6", {
          parcela: { grupo: "gg", n, total: 6, valorTotal: 126000, dataCompra: "2026-11-15" },
        }),
      );
    }
    d.pessoas = [{ id: "pe1", nome: "Bia", saldoInicial: 0, dataSaldo: "2026-01-01" }];
    A.push(L("ir", 35000, "2026-11-25", cats[3].id, "Tag Exemplo", { pessoaId: "pe1" }));
    localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
  });
  await p.reload();
  await p.waitForTimeout(600);
  for (const m of ["2026-11", "2026-12"]) {
    await p.evaluate((m) => {
      const e = document.querySelector("#resumo-mes");
      e.value = m;
      e.dispatchEvent(new Event("change", { bubbles: true }));
    }, m);
    await p.click("#btn-analisar-mes");
    await p.waitForTimeout(300);
    console.log("=== " + m + "\n" + (await p.$eval("#analise-body", (e) => e.innerText)).split("Números e comparação")[0]);
    await (await p.$("#dlg-analise")).screenshot({ path: temp("an_" + m + ".png") });
    await p.click("#dlg-analise [data-dialog-close]");
  }
  console.log("errs", errs);
  await b.close();
})();
