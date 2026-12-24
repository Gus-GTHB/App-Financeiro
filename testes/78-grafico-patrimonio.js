const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const K = "financas-mvp-v2";
  const p = await (await b.newContext({ viewport: { width: 1100, height: 900 } })).newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(300);
  const run = async (contas, lancs) => {
    await p.evaluate(
      ([k, c, l]) => {
        const d = JSON.parse(localStorage[k]);
        d.contas = c;
        d.cartoes = [{ id: "k", nome: "Cartão" }];
        const cat = d.categorias.find((x) => x.tipo === "despesa").id;
        d.lancamentos = l.map((x, i) => ({
          id: "x" + i,
          tipo: "despesa",
          catId: cat,
          cents: x[1],
          data: x[0],
          desc: "t",
          pagamento: "credito",
          cartaoId: "k",
        }));
        localStorage[k] = JSON.stringify(d);
      },
      [K, contas, lancs],
    );
    await p.reload();
    await p.waitForTimeout(300);
    await p.click("[data-view=patrimonio]");
    await p.waitForTimeout(150);
    return p.evaluate(() => ({
      rot: [...document.querySelectorAll("#pat-chart .rot")].map((e) => e.textContent),
      neg: document.querySelectorAll("#pat-chart .neg .barra").length,
      cor: [...document.querySelectorAll("#pat-chart .pos .barra")].map((e) => getComputedStyle(e).backgroundColor)[0],
      t: document.querySelector("#pat-total").textContent.replace(/\s+/g, " "),
    }));
  };
  const lancs = [
    ["2026-08-10", 60000],
    ["2026-09-10", 70000],
    ["2026-10-10", 80000],
    ["2026-11-10", 50000],
    ["2026-12-10", 40000],
  ];
  let r = await run([{ id: "c", nome: "BB", saldoInicial: 900000, dataSaldo: "2026-11-01", tipo: "corrente" }], lancs);
  console.log("   ", r.rot.join(","), r.cor);
  ok("começa na primeira conta", r.rot.length === 2 && r.neg === 0);
  ok("barra verde, não rosa", r.cor === "rgb(4, 120, 87)");
  await p.screenshot({ path: temp("b5.png") });
  r = await run([{ id: "c", nome: "BB", saldoInicial: 0, dataSaldo: "2026-11-01", tipo: "corrente" }], lancs);
  ok("negativo de verdade continua aparecendo", r.neg === 2);
  r = await run([], lancs);
  ok("sem conta nem bem mostra o que há", r.rot.length === 5);
  console.log("ERRS", errs);
  await b.close();
})();
