// saldo inicial → final por conta, na aba Contas
const { chromium, APP } = require("./apoio");
(async () => {
  const url = APP;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 800 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ok = (n, c) => console.log((c ? "ok " : "FAIL ") + n);
  await p.clock.install({ time: new Date("2026-12-24T14:00:00") });
  await p.goto(url);
  await p.clock.runFor(500);
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("financas-mvp-v2") || "{}");
    d.contas = [
      { id: "a", nome: "Conta A", saldoInicial: 100000, dataSaldo: "2026-10-10" },
      { id: "t", nome: "Trabalho", saldoInicial: 0, dataSaldo: "2026-09-01", foraTotais: true },
    ];
    const l = (id, data, tipo, cents, contaId) => ({
      id,
      data,
      tipo,
      cents,
      contaId,
      desc: id,
      catId: (d.categorias.find((c) => c.tipo !== "receita") || {}).id,
      pagamento: "pix",
    });
    d.lancamentos = [
      l("x1", "2026-10-05", "despesa", 999, "a"),
      l("x2", "2026-10-15", "receita", 50000, "a"),
      l("x3", "2026-11-03", "despesa", 20000, "a"),
      l("x4", "2026-12-02", "receita", 7000, "a"),
      l("x5", "2026-12-30", "despesa", 1000, "a"),
    ];
    localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
  });
  await p.reload();
  await p.clock.runFor(800);
  await p.click('.nav-tab[data-view="contas"]');
  await p.clock.runFor(300);
  const card = (n) => p.locator(".conta-card", { hasText: n }).first();
  const txt = async () => (await card("Conta A").locator(".saldo-mes").innerText()).replace(/\s+/g, " ");
  let t = await txt();
  ok("dez " + t, /01\/12 R\$ 1\.300,00 .*Hoje · 24\/12 R\$ 1\.370,00 .*\+ R\$ 70,00 − R\$ 0,00/.test(t));
  ok("fora dos totais sem quadro", (await card("Trabalho").locator(".saldo-mes").count()) === 0);
  ok("sem rolagem lateral", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  const ant = () => p.click('#contas-mes [aria-label="Mês anterior"]').then(() => p.clock.runFor(300));
  await ant();
  t = await txt();
  ok("nov " + t, /01\/11 R\$ 1\.500,00 .*Final · 30\/11 R\$ 1\.300,00 .*\+ R\$ 0,00 − R\$ 200,00/.test(t));
  await ant();
  t = await txt();
  ok("out começa no meio " + t, /10\/10 R\$ 1\.000,00 .*31\/10 R\$ 1\.500,00 .*\+ R\$ 500,00 − R\$ 0,00/.test(t));
  await ant();
  t = await txt();
  ok("set " + t, /Sem saldo antes de 10\/10\/2026/.test(t));
  await p.click('#contas-mes [aria-label="Próximo mês"]');
  await p.clock.runFor(300);
  ok("volta out", /out/i.test(await p.locator("#contas-mes strong").innerText()));
  ok("um só seletor", (await p.locator("#contas-mes").count()) === 1);
  const eye = await p.evaluate(() => {
    const b = [...document.querySelectorAll("header button")].find((x) =>
      /ocultar|mostrar|valores/i.test(x.getAttribute("aria-label") || x.title || ""),
    );
    b && b.click();
    return !!b;
  });
  await p.clock.runFor(400);
  t = await txt();
  ok("olho esconde " + t, eye && !/\d\.\d{3},\d\d/.test(t));
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    d.contas = [];
    localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
  });
  await p.reload();
  await p.clock.runFor(800);
  await p.click('.nav-tab[data-view="contas"]');
  await p.clock.runFor(300);
  ok("sem contas sem seletor", (await p.locator("#contas-mes").count()) === 0);
  console.log("errs", errs);
  await b.close();
})();
