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
      { id: "a", nome: "Velha", saldoInicial: 500, dataSaldo: "2020-01-01" },
      { id: "z", nome: "Nova", saldoInicial: 0, dataSaldo: "2020-01-01" },
    ];
    d.lancamentos = [{ id: "l", tipo: "despesa", cents: 100, data: "2026-12-01", catId: "c-sem-categoria", contaId: "a", desc: "x" }];
    d.transfs = [
      { id: "t1", origem: "a", destino: "z", cents: 10, data: "2026-12-01", desc: "" },
      { id: "t2", origem: "a", destino: "", cents: 20, data: "2026-12-01", desc: "" },
    ];
    localStorage["financas-mvp-v2"] = JSON.stringify(d);
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click("[data-view=contas]");
  const ler = () => p.evaluate(() => JSON.parse(localStorage["financas-mvp-v2"]));
  await p.evaluate(() => {
    const x = [...document.querySelectorAll("#contas-list button")]
      .filter((x) => x.textContent === "Excluir")
      .find((x) => {
        let e = x;
        while (e.parentElement && [...e.parentElement.querySelectorAll("button")].filter((y) => y.textContent === "Excluir").length === 1)
          e = e.parentElement;
        return e.textContent.includes("Velha");
      });
    x.click();
  });
  await p.waitForSelector("#dlg-ct[open]");
  console.log("  ", await p.textContent("#ct-dlg-p"));
  await p.click("#ct-dlg-ok");
  ok("pede o destino", (await ler()).contas.length === 2);
  await p.selectOption("#ct-dlg-v", "z");
  await p.click("#ct-dlg-ok");
  await p.waitForTimeout(300);
  let d = await ler();
  ok("move e exclui", d.contas.length === 1 && d.lancamentos[0].contaId === "z" && d.transfs.length === 1 && d.transfs[0].origem === "z");
  await p.click("#aviso-desfazer button");
  await p.waitForTimeout(300);
  d = await ler();
  ok("desfazer volta tudo", d.contas.length === 2 && d.lancamentos[0].contaId === "a" && d.transfs.length === 2);
  console.log("errs", errs);
  await b.close();
})();
