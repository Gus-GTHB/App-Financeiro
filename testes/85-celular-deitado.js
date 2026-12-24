const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  for (const [w, h, m] of [
    [844, 390, 1],
    [667, 375, 1],
    [932, 430, 1],
    [390, 780, 0],
    [1200, 800, 0],
  ]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 1000, hasTouch: w < 1000 })).newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(APP);
    await p.waitForTimeout(600);
    const r = await p.evaluate(() => ({
      h: Math.round(document.querySelector(".app-header").getBoundingClientRect().height),
      w: document.documentElement.scrollWidth,
      b: Math.round(document.querySelector("#btn-analisar-mes").getBoundingClientRect().height),
    }));
    console.log("  ", w, h, JSON.stringify(r));
    if (m) {
      ok(w + " barra numa linha", r.h <= 50);
      ok(w + " botões menores", r.b <= 30);
    } else ok(w + " não mudou", r.h > 100 && r.b > 30);
    ok(w + " sem rolagem lateral", r.w <= w);
    for (const v of ["virada", "metas", "lancamentos", "resumo"]) {
      await p.click(`[data-view=${v}]`);
      await p.waitForTimeout(100);
    }
  }
  console.log("ERRS", errs);
  await b.close();
})();
