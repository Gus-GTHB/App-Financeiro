const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const p = await (await b.newContext()).newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const d = JSON.parse(localStorage["financas-mvp-v2"]);
    const h = new Date().toISOString().slice(0, 10);
    d.contas = [
      { id: "c1", nome: "Conta Um", saldoInicial: 0, dataSaldo: "2020-01-01" },
      { id: "c2", nome: "Conta Dois", saldoInicial: 0, dataSaldo: "2020-01-01" },
    ];
    d.lancamentos = [
      { id: "a", tipo: "despesa", cents: 1, data: h, catId: "c-sem-categoria", desc: "Padaria São João", contaId: "c1" },
      { id: "b", tipo: "despesa", cents: 2, data: h, catId: "c-sem-categoria", desc: "Posto Azul", contaId: "c2" },
      { id: "c", tipo: "despesa", cents: 3, data: "2020-03-03", catId: "c-sem-categoria", desc: "Padaria antiga", contaId: "c1" },
    ];
    localStorage["financas-mvp-v2"] = JSON.stringify(d);
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click("[data-view=lancamentos]");
  const t = () => p.$$eval("#lanc-table tbody tr", (r) => r.length);
  ok("sem filtro", (await t()) === 3);
  await p.fill("#filtro-busca", "padaria sao");
  ok("busca sem acento", (await t()) === 1);
  await p.fill("#filtro-busca", "padaria");
  await p.fill("#filtro-mes", "");
  ok("todos os meses", (await t()) === 2);
  await p.fill("#filtro-busca", "");
  await p.selectOption("#filtro-conta", "c2");
  ok("filtro por conta", (await t()) === 1);
  await p.fill("#filtro-busca", "nada");
  ok("vazio mostra aviso", /Nenhum lançamento/.test(await p.textContent("#lanc-empty")));
  await p.fill("#filtro-busca", "");
  await p.selectOption("#filtro-conta", "todas");
  ok("volta tudo", (await t()) === 3);
  for (const [w, h] of [
    [1200, 800],
    [390, 844],
  ]) {
    await p.setViewportSize({ width: w, height: h });
    await p.screenshot({ path: temp(`s93-${w}.png`) });
  }
  console.log("errs", errs);
  await b.close();
})();
