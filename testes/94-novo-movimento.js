const { chromium, APP } = require("./apoio");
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
    d.contas = [
      { id: "c1", nome: "Corrente", saldoInicial: 100000, dataSaldo: "2020-01-01" },
      { id: "i1", nome: "Invest", saldoInicial: 0, dataSaldo: "2020-01-01", tipo: "investimento" },
    ];
    localStorage["financas-mvp-v2"] = JSON.stringify(d);
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click("[data-view=contas]");
  const ler = () => p.evaluate(() => JSON.parse(localStorage["financas-mvp-v2"]));
  await p.click("#btn-new-mov");
  await p.waitForTimeout(100);
  ok("diz o tipo", /Aplicado/.test(await p.textContent("#mov-tipo")));
  await p.click("#form-mov [type=submit]");
  ok("sem valor não salva", (await ler()).transfs.length === 0);
  await p.fill("#mov-valor", "250,00");
  await p.click("#form-mov [type=submit]");
  await p.waitForTimeout(200);
  let d = await ler();
  ok(
    "salva aplicação",
    d.transfs.length === 1 &&
      d.transfs[0].cents === 25000 &&
      d.transfs[0].origem === "c1" &&
      d.transfs[0].destino === "i1" &&
      d.lancamentos.length === 0,
  );
  await p.click("#btn-new-mov");
  await p.waitForTimeout(80);
  await p.selectOption("#mov-para", "c1");
  await p.fill("#mov-valor", "1,00");
  await p.click("#form-mov [type=submit]");
  ok("mesma conta não salva", (await ler()).transfs.length === 1);
  await p.selectOption("#mov-para", "");
  await p.click("#form-mov [type=submit]");
  await p.waitForTimeout(200);
  ok("outra conta não cadastrada", (await ler()).transfs.length === 2);
  console.log("errs", errs);
  await b.close();
})();
