const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1000 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(300);
  const cor = async (sel) => p.$eval(sel, (e) => getComputedStyle(e).color);
  console.log("antes", await cor("#kpi-expense"), await cor("#kpi-invest"));
  await p.click("#btn-cores");
  await p.waitForTimeout(100);
  const ins = await p.$$("#cores-grid input");
  console.log("inputs", ins.length);
  await ins[0].evaluate((e) => {
    e.value = "#ff8800";
    e.dispatchEvent(new Event("input"));
    e.dispatchEvent(new Event("change"));
  });
  await ins[4].evaluate((e) => {
    e.value = "#00aaaa";
    e.dispatchEvent(new Event("input"));
    e.dispatchEvent(new Event("change"));
  });
  console.log("depois", await cor("#kpi-expense"), await cor("#kpi-invest"));
  await p.screenshot({ path: temp("cores.png") });
  await p.reload();
  await p.waitForTimeout(300);
  console.log("reload", await cor("#kpi-expense"), await cor("#kpi-invest"));
  await p.click("#theme-toggle");
  await p.waitForTimeout(100);
  console.log("dark", await cor("#kpi-expense"));
  await p.click("#btn-cores");
  await p.click("#cores-padrao");
  await p.waitForTimeout(100);
  console.log("padrao", await cor("#kpi-expense"), await cor("#kpi-invest"));
  console.log(errs);
  await b.close();
})();
