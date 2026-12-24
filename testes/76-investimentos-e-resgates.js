const { chromium, APP, lerDado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const SEED = lerDado("movimentos-investimento.json");
  const go = async (vp, scheme) => {
    const p = await (await b.newContext({ viewport: vp, colorScheme: scheme ? "dark" : "light" })).newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(APP);
    await p.evaluate((v) => {
      localStorage.setItem("financas-mvp-v2", v);
    }, SEED);
    await p.reload();
    await p.waitForTimeout(400);
    if (scheme) {
      await p.evaluate(() => localStorage.setItem("financas-theme", "dark"));
      await p.reload();
      await p.waitForTimeout(400);
    }
    return p;
  };
  const T = async (p, s) =>
    (await p.textContent(s))
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const p = await go({ width: 1300, height: 1500 });
  console.log(await T(p, "#mov-bars"), "|", await T(p, "#kpi-invest-det"));
  console.log(await T(p, "#inv-por-conta"));
  console.log(await T(p, "#res-por-conta"));
  console.log(await T(p, ".cat-mais"));
  ok(
    "sem automático no total",
    (await T(p, "#badge-inv-por-conta")).replace(/\s/g, " ") === "R$ 2.130,00" &&
      (await T(p, "#kpi-invest-det")).replace(/\s/g, " ").includes("Aplicado R$ 2.130,00"),
  );
  ok("10 + resto", (await p.$$eval("#expense-by-cat > .cat-click", (x) => x.length)) === 10);
  ok("resto inerte", await p.$eval("#cat-resto", (x) => x.inert));
  await p.locator("#expense-by-cat").scrollIntoViewIfNeeded();
  await p.evaluate(() => scrollTo(0, document.querySelector("#expense-by-cat").getBoundingClientRect().top + scrollY - 260));
  await p.screenshot({ path: temp("b1.png") });
  await p.click(".cat-mais");
  ok("expande", !(await p.$eval("#cat-resto", (x) => x.inert)) && /Mostrar só/.test(await T(p, ".cat-mais")));
  await p.click(".cat-mais");
  await p.emulateMedia({ media: "print" });
  ok("impressão mostra tudo", await p.$eval("#cat-resto", (x) => x.getBoundingClientRect().height > 150));
  await p.emulateMedia({ media: "screen" });
  await p.locator("#inv-por-conta .cat-click", { hasText: "Corretora" }).click();
  console.log(await T(p, "#dlg-drill"));
  await p.locator(".drill-table tr.loja", { hasText: "Alfa11" }).click();
  console.log((await T(p, "#dlg-drill")).slice(0, 400));
  await p.screenshot({ path: temp("b2.png") });
  await p.locator('#dlg-drill button:has-text("Ver no extrato")').first().click();
  await p.waitForTimeout(300);
  ok("vai ao extrato", (await p.$eval("#fat-cartao", (x) => x.value)) === "conta:c2" && (await p.$eval("#fat-mes", (x) => x.value)) === "2026-12");
  await p.click("[data-view=resumo]");
  await p.locator("#res-por-conta .cat-click").first().click();
  console.log(await T(p, "#dlg-drill"));
  const m = await go({ width: 390, height: 2600 }, true);
  await m.evaluate(() => scrollTo(0, document.querySelector("#expense-by-cat").getBoundingClientRect().top + scrollY - 300));
  await m.screenshot({ path: temp("b3.png") });
  ok("sem estouro no celular", await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("ERRS", errs);
  await b.close();
})();
