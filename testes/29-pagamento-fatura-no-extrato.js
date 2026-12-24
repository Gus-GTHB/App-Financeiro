const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1300 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(300);
  await p.click("[data-view=contas]");
  await p.click("#btn-new-conta");
  await p.waitForTimeout(80);
  await p.fill("#conta-nome", "BB");
  await p.fill("#conta-saldo", "5000,00");
  await p.fill("#conta-data", "2026-12-01");
  await p.click("#form-conta button[type=submit]");
  await p.waitForTimeout(100);
  await p.click("[data-view=categorias]");
  await p.click("#btn-new-cartao");
  await p.waitForTimeout(80);
  await p.fill("#cartao-nome", "Nubank");
  await p.click("#form-cartao button[type=submit]");
  await p.waitForTimeout(100);
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", { label: "BB" });
  await p.setInputFiles("#imp-file", dado("extratos/bb_fatura.ofx"));
  await p.waitForTimeout(300);
  const sels = await p.$$("#imp-preview tbody tr td:nth-child(5) select");
  await sels[0].selectOption({ label: "Manutenção do carro" });
  await sels[1].selectOption({ label: "Avulsas" });
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  await p.click("#imp-cancel");
  await p.waitForTimeout(150);
  await p.fill("#fat-mes", "2026-12");
  await p.dispatchEvent("#fat-mes", "change");
  await p.waitForTimeout(100);
  const s0 = await p.$$("#fat-tabela tbody tr td:nth-child(4) select");
  console.log("opts", await s0[0].$$eval("option", (o) => o.filter((x) => x.value.startsWith("fatura")).map((x) => x.textContent)));
  await s0[0].selectOption({ label: "Pagamento de fatura · Nubank" });
  await p.click("#fat-salvar");
  await p.waitForTimeout(200);
  console.log("ERR", await p.textContent("#err-fat"));
  console.log(
    "TAB",
    await p.$$eval("#fat-tabela tbody tr td:nth-child(4)", (t) =>
      t.map((x) => (x.querySelector("select") ? x.querySelector("select").selectedOptions[0].textContent : x.textContent)),
    ),
  );
  const st = JSON.parse(await p.evaluate(() => localStorage.getItem("financas-mvp-v2")));
  console.log("lancs", st.lancamentos.length, "faturas", JSON.stringify(st.faturas.map((f) => [f.cents, !!f.importLote, !!f.importId])));
  console.log("SALDO", (await p.textContent("#contas-list")).replace(/\s+/g, " ").slice(0, 20));
  console.log(errs);
  await b.close();
})();
