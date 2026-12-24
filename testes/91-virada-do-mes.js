const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const abrir = async () => {
    const p = await (await b.newContext()).newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.clock.install({ time: new Date("2026-12-31T23:58:00") });
    await p.goto(APP);
    await p.clock.runFor(500);
    return p;
  };
  const est = (p) =>
    p.evaluate(() => [
      document.querySelector("#resumo-mes-label").textContent,
      document.querySelector("#resumo-mes").value,
      document.querySelector("#filtro-mes").value,
    ]);
  const voltar = (p) => p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  let p = await abrir();
  console.log("  ", await est(p));
  await p.clock.fastForward("05:00");
  await voltar(p);
  await p.clock.runFor(300);
  let e = await est(p);
  console.log("  ", e);
  ok("voltar ao app no mês novo mostra janeiro", e[0] === "JAN/27" && e[1] === "2027-01");
  ok("lista de lançamentos acompanha", e[2] === "" || e[2] === "2027-01");
  p = await abrir();
  await p.clock.runFor("05:00");
  e = await est(p);
  ok("app parado na tela vira sozinho", e[0] === "JAN/27");
  p = await abrir();
  await p.click("#resumo-prev");
  await p.clock.fastForward("05:00");
  await voltar(p);
  await p.clock.runFor(300);
  e = await est(p);
  ok("mês escolhido à mão continua", e[0] === "NOV/26");
  p = await abrir();
  await p.click("#btn-go-novo").catch(async () => p.click("#btn-new-lanc"));
  await p.clock.runFor("05:00");
  ok("com formulário aberto não redesenha por baixo", (await est(p))[0] === "DEZ/26");
  await p.keyboard.press("Escape");
  await p.clock.runFor("02:00");
  ok("fechou o formulário, vira", (await est(p))[0] === "JAN/27");
  console.log("errs", errs);
  await b.close();
})();
