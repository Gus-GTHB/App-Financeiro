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
    d.contas = [{ id: "c1", nome: "Banco do Brasil", saldoInicial: 0, dataSaldo: "2020-01-01" }];
    d.lancamentos = [];
    localStorage["financas-mvp-v2"] = JSON.stringify(d);
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click("[data-view=lancamentos]");
  const ler = () => p.evaluate(() => JSON.parse(localStorage["financas-mvp-v2"]));
  const nova = async (data, cat, extra) => {
    await p.click("#btn-new-rec");
    await p.waitForTimeout(100);
    await p.fill("#rec-valor", "10,00");
    await p.fill("#rec-data", data);
    await p.selectOption("#rec-cat", cat);
    if (extra) await extra();
    await p.click('#form-rec button[type=submit]:has-text("Salvar"):not(#btn-save-rec-outra)');
    await p.waitForTimeout(250);
    const l = (await ler()).lancamentos.at(-1);
    await p.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
    return l;
  };
  let l = await nova("2026-12-05", "Salário");
  ok("salário dia 5 vai para o mês anterior", l.competencia === "2026-11");
  l = await nova("2026-12-20", "Adiantamento");
  ok("adiantamento fica no mês", !l.competencia);
  l = await nova("2026-12-25", "Salário");
  ok("salário no fim do mês fica no mês", !l.competencia);
  l = await nova("2026-12-05", "Salário", () => p.click("[data-rref=data]"));
  ok("escolha à mão vale", !l.competencia);
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.setInputFiles("#imp-file", {
    name: "e.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Data;Historico;Valor\n05/11/2026;SALARIO EMPRESA;1000,00\n"),
  });
  await p.waitForSelector(".imp-table tbody tr");
  await p.selectOption("#imp-conta", "c1").catch(() => {});
  await p.waitForTimeout(200);
  await p.click("#imp-go");
  await p.waitForTimeout(400);
  const d = await ler();
  const i = d.lancamentos.find((x) => x.data === "2026-11-05");
  console.log("  ", i && i.categoria, i && i.competencia);
  ok("importado também", i && i.competencia === "2026-10");
  console.log("errs", errs);
  await b.close();
})();
