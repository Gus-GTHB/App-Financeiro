const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const p = await (await b.newContext({ viewport: { width: 1100, height: 900 } })).newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.click("[data-view=metas]");
  ok("vazio explica o filtro", /Nenhuma categoria com meta ou gasto recente/.test(await p.textContent("#metas-list")));
  await p.evaluate(() => {
    const d = JSON.parse(localStorage["financas-mvp-v2"]),
      c = d.categorias.filter((c) => c.tipo === "despesa");
    const h = new Date(),
      m = (n) => {
        const x = new Date(h.getFullYear(), h.getMonth() - n, 10);
        return x.toISOString().slice(0, 10);
      };
    d.lancamentos.push(
      { id: "a", tipo: "despesa", cents: 5000, data: m(0), catId: c[0].id, desc: "x" },
      { id: "b", tipo: "despesa", cents: 7000, data: m(1), catId: c[1].id, desc: "y" },
    );
    c[2].meta = 10000;
    localStorage["financas-mvp-v2"] = JSON.stringify(d);
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click("[data-view=metas]");
  const n = () => p.locator("#metas-list .meta-row").count();
  const curta = await n();
  console.log("  ", curta, (await p.textContent("#metas-list p.text-xs.m-0")).slice(0, 60));
  ok("só meta, gasto do mês e histórico", curta === 3);
  await p.uncheck("#metas-so-com");
  const todas = await n();
  ok("mostra todas", todas > 10);
  await p.reload();
  await p.waitForTimeout(400);
  await p.click("[data-view=metas]");
  ok("lembra a escolha", !(await p.isChecked("#metas-so-com")) && (await n()) === todas);
  await p.check("#metas-so-com");
  ok("volta a enxugar", (await n()) === 3);
  console.log("ERRS", errs);
  await b.close();
})();
