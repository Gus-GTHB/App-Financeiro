const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  for (const w of [320, 390, 1200]) {
    const p = await (
      await b.newContext({ viewport: { width: w, height: 780 }, hasTouch: w < 600, isMobile: w < 600, acceptDownloads: true })
    ).newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(APP);
    await p.waitForTimeout(400);
    const m = await p.evaluate(() => {
      const h = document.querySelector(".app-header").getBoundingClientRect().height,
        t = [...document.querySelectorAll(".nav-tab")].map((e) => Math.round(e.getBoundingClientRect().top));
      const q = (id) => document.querySelector(id).getBoundingClientRect();
      return {
        h: Math.round(h),
        linhas: new Set(t).size,
        w: document.documentElement.scrollWidth,
        ctl: ["h1", "#btn-cores", "#btn-olho", "#theme-toggle"].map((i) => Math.round(q(i).top + q(i).height / 2)),
      };
    });
    console.log("  ", w, JSON.stringify(m));
    ok(w + " sem rolagem lateral da página", m.w <= w);
    if (w < 600) {
      ok(w + " cabeçalho curto", m.h < 150);
      ok(w + " abas numa linha", m.linhas === 1);
      ok(w + " botões na linha do título", Math.max(...m.ctl) - Math.min(...m.ctl) < 8);
    }
    for (const v of ["virada", "resumo", "metas"]) {
      await p.click(`[data-view=${v}]`);
      await p.waitForTimeout(150);
      ok(
        w + " aba " + v + " abre e fica visível",
        await p.evaluate((v) => {
          const r = document.querySelector(`[data-view=${v}]`).getBoundingClientRect();
          return document.getElementById("view-" + v).classList.contains("active") && r.left >= -1 && r.right <= innerWidth + 1;
        }, v),
      );
    }
    await p.click("[data-view=resumo]");
    await p.evaluate(() => scrollTo(0, 0));
    await p.screenshot({ path: temp(`m${w}.png`) });
    const [d] = await Promise.all([p.waitForEvent("download", { timeout: 4000 }).catch(() => null), p.click("#btn-export-backup")]);
    await p.waitForTimeout(300);
    console.log(
      "   backup:",
      (await p.textContent("#backup-status")).slice(0, 60),
      "| dialogo:",
      await p.evaluate(() => [...document.querySelectorAll("dialog[open]")].map((x) => x.id).join()),
    );
  }
  console.log("ERRS", errs);
  await b.close();
})();
