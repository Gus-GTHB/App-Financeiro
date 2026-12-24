const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1800 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.click("[data-view=categorias]");
  await p.click("#btn-new-cartao");
  await p.waitForTimeout(120);
  await p.fill("#cartao-nome", "Nubank");
  await p.click("#form-cartao button[type=submit]");
  await p.waitForTimeout(100);
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  const carrega = async (f) => {
    await p.$eval("#imp-file", (i) => (i.value = ""));
    await p.setInputFiles("#imp-file", f);
    await p.waitForTimeout(300);
  };
  const linhas = async () =>
    (
      await p.$$eval("#imp-preview tbody tr", (trs) =>
        trs.map((tr) =>
          [
            tr.children[1].textContent,
            tr.children[2].querySelector("input").value,
            tr.children[3].textContent,
            tr.querySelector("input[type=checkbox]").checked,
            tr.lastChild.textContent,
          ].join(" | "),
        ),
      )
    ).join("\n");
  await carrega(dado("faturas/fat1.ofx"));
  console.log("INFO1", await T("#imp-info"));
  console.log(await linhas());
  await p.click('#imp-info button:has-text("Informar fechamento")');
  await p.waitForTimeout(100);
  console.log("dlg fech", await p.inputValue("#cartao-fech-modo"), await p.inputValue("#cartao-fech"));
  await p.fill("#cartao-venc", "1");
  await p.click("#form-cartao button[type=submit]");
  await p.waitForTimeout(200);
  console.log("INFO1b", (await T("#imp-info")).slice(0, 160));
  const cat = await p.$eval("#imp-fill-cat", (s) => [...s.options].find((o) => o.value).value);
  await p.selectOption("#imp-fill-cat", cat);
  await p.click("#imp-go");
  await p.waitForTimeout(250);
  console.log("RES1", await T("#imp-result"));
  await carrega(dado("faturas/fat2.ofx"));
  console.log(await linhas());
  await p.selectOption("#imp-fill-cat", cat);
  await p.click("#imp-go");
  await p.waitForTimeout(250);
  console.log("RES2", await T("#imp-result"));
  await p.click("#imp-cancel");
  await p.waitForTimeout(100);
  await p.selectOption("#fat-cartao", { label: "Fatura · Nubank" });
  await p.fill("#fat-mes", "2026-12");
  await p.dispatchEvent("#fat-mes", "change");
  await p.waitForTimeout(150);
  console.log("PAINEL", await T("#fat-mes-label"), "|", await T("#fat-periodo"), "|", await T("#fat-total"));
  console.log("PAINEL linhas", (await T("#fat-tabela")).slice(0, 400));
  await p.fill("#fat-mes", "2027-03");
  await p.dispatchEvent("#fat-mes", "change");
  await p.waitForTimeout(150);
  console.log("MAR27", await T("#fat-total"), (await T("#fat-tabela")).slice(0, 200));
  await p.click("[data-view=resumo]");
  const mes = async (ym) => {
    await p.evaluate((ym) => {
      const i = document.querySelector("#resumo-mes");
      i.value = ym;
      i.dispatchEvent(new Event("change"));
      i.dispatchEvent(new Event("input"));
    }, ym);
    await p.waitForTimeout(150);
    return await T("#kpi-expense");
  };
  for (const ym of ["2026-11", "2026-12", "2027-01", "2027-02"]) console.log("caixa", ym, await mes(ym));
  console.log("NOTE", await T("#mode-note"));
  await p.click("#mode-competencia");
  for (const ym of ["2026-11", "2026-12"]) console.log("comp", ym, await mes(ym));
  await p.click("[data-view=patrimonio]");
  await p.waitForTimeout(150);
  console.log("PAT", (await T("#pat-total")).match(/Cartão[^O]*/));
  await p.click("[data-view=categorias]");
  console.log("CART", await T("#cartao-list"));
  await p.click("[data-view=contas]");
  await p.waitForTimeout(100);
  await p.click('#imp-hist tbody tr:nth-child(1) button:has-text("Desfazer")');
  await p.click("#confirm-ok");
  await p.waitForTimeout(200);
  await p.selectOption("#fat-cartao", { label: "Fatura · Nubank" });
  await p.fill("#fat-mes", "2027-01");
  await p.dispatchEvent("#fat-mes", "change");
  await p.waitForTimeout(150);
  console.log("JAN após desfazer fat2", await T("#fat-total"));
  console.log("ERRS", errs);
  await b.close();
})();
