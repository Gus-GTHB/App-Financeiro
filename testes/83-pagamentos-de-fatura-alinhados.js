const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  for (const w of [1200, 390]) {
    const p = await (await b.newContext({ viewport: { width: w, height: 900 } })).newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(APP);
    await p.waitForTimeout(300);
    await p.evaluate(() => {
      const d = JSON.parse(localStorage["financas-mvp-v2"]);
      d.contas = [{ id: "c1", nome: "Banco do Brasil", saldoInicial: 0, dataSaldo: "2026-01-01", tipo: "corrente" }];
      d.cartoes = [{ id: "k1", nome: "Cartão Exemplo" }];
      d.faturas = [
        { id: "f1", contaId: "c1", cartaoId: "k1", cents: 123456, data: "2026-12-01" },
        { id: "f2", contaId: "c1", cartaoId: "k1", cents: 9900, data: "2026-11-01" },
      ];
      d.importacoes = [
        {
          id: "i1",
          quando: "2026-12-01T10:00:00",
          tipoArq: "OFX",
          banco: "BB",
          contaId: "c1",
          de: "2026-11-01",
          ate: "2026-11-30",
          qtd: 3,
          entradas: 100000,
          saidas: 2000,
        },
      ];
      localStorage["financas-mvp-v2"] = JSON.stringify(d);
    });
    await p.reload();
    await p.waitForTimeout(400);
    await p.click("[data-view=contas]");
    await p.waitForTimeout(200);
    const t = p.locator("table", { has: p.locator('th:text-is("Cartão")') });
    await t.scrollIntoViewIfNeeded();
    const d = await t.evaluate((e) => {
      const h = e.querySelectorAll("th")[3],
        c = e.querySelector("tbody tr").children[3];
      const f = (x) => {
        const r = document.createRange();
        r.selectNodeContents(x);
        return Math.round(r.getBoundingClientRect().right);
      };
      return [f(h), f(c)];
    });
    ok(w + " cabeçalho alinhado com o valor " + d, Math.abs(d[0] - d[1]) <= 1);
    await t.screenshot({ path: temp(`v${w}.png`) });
    const imp = p.locator("table", { has: p.locator('th:text-is("Importado em")') });
    if (await imp.count()) await imp.screenshot({ path: temp(`i${w}.png`) });
  }
  console.log("ERRS", errs);
  await b.close();
})();
