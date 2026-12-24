const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 1000 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  // simula dados antigos com estrutura, sem Avulsas
  await p.goto(APP);
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    d.categorias = d.categorias.filter((c) => c.nome !== "Avulsas");
    delete d.migracoes;
    delete d.faturas;
    localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
  });
  await p.reload();
  await p.waitForTimeout(300);
  console.log(
    "avulsas:",
    await p.evaluate(() => {
      const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
      return (
        d.categorias
          .filter((c) => c.nome === "Avulsas")
          .map((c) => c.budgetDefault + " " + d.grupos.find((g) => g.id === c.grupoId).nome)
          .join() +
        " esqueci:" +
        d.categorias.some((c) => c.nome === "Esqueci") +
        " mig:" +
        JSON.stringify(d.migracoes)
      );
    }),
  );
  await p.click("[data-view=contas]");
  await p.click("#btn-new-conta");
  await p.waitForTimeout(80);
  await p.fill("#conta-nome", "BB");
  await p.fill("#conta-saldo", "5000,00");
  await p.fill("#conta-data", "2026-11-01");
  await p.click("#form-conta button[type=submit]");
  await p.waitForTimeout(100);
  await p.click("[data-view=categorias]");
  await p.click("#btn-new-cartao");
  await p.waitForTimeout(80);
  await p.fill("#cartao-nome", "Nubank");
  await p.click("#form-cartao button[type=submit]");
  await p.waitForTimeout(100);
  await p.click("#btn-new-cartao");
  await p.waitForTimeout(80);
  await p.fill("#cartao-nome", "Ourocard");
  await p.click("#form-cartao button[type=submit]");
  await p.waitForTimeout(100);
  await p.click("[data-view=contas]");
  const dump = async (t) => {
    console.log("== " + t + ": " + (await p.textContent("#imp-info")));
    console.log(
      (
        await p.$$eval("#imp-preview tbody tr", (trs) =>
          trs.map((tr) => {
            const c = tr.querySelectorAll("td");
            const sel = c[4].querySelector("select");
            return (
              (c[0].querySelector("input").checked ? "[x] " : "[ ] ") +
              c[6].textContent +
              " " +
              c[1].textContent +
              " | " +
              c[2].querySelector("input").value +
              " | " +
              c[3].textContent +
              " | " +
              sel.options[sel.selectedIndex].text +
              " | " +
              c[5].textContent.slice(0, 30)
            );
          }),
        )
      ).join("\n"),
    );
  };
  await p.click("#btn-import-extrato");
  console.log("destinos:", await p.$$eval("#imp-conta option", (o) => o.map((x) => x.textContent).join(" / ")));
  await p.selectOption("#imp-conta", { label: "BB" });
  await p.setInputFiles("#imp-file", dado("extratos/bb_fatura.ofx"));
  await p.waitForTimeout(300);
  await dump("bb conta");
  const pixSel = await p.$$("#imp-preview tbody tr td:nth-child(5) select");
  const v = await pixSel[1].$eval("option:nth-child(3)", (o) => o.value);
  await pixSel[1].selectOption(v);
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  console.log("RES " + (await p.textContent("#imp-result")) + " ERR " + (await p.textContent("#err-imp-geral")));
  // fatura nubank csv
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  await p.setInputFiles("#imp-file", dado("extratos/nubank.csv"));
  await p.waitForTimeout(300);
  await dump("nubank csv");
  await p.selectOption("#imp-fill-cat", { index: 2 });
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  console.log("RES " + (await p.textContent("#imp-result")) + " ERR " + (await p.textContent("#err-imp-geral")));
  await p.setInputFiles("#imp-file", dado("extratos/nubank.csv"));
  await p.waitForTimeout(300);
  await dump("nubank reimport");
  // card ofx com conta escolhida -> aviso
  await p.selectOption("#imp-conta", { label: "BB" });
  await p.setInputFiles("#imp-file", dado("extratos/card.ofx"));
  await p.waitForTimeout(300);
  await dump("card ofx p/ conta");
  await p.selectOption("#imp-conta", { label: "Fatura · Ourocard" });
  await p.waitForTimeout(200);
  await dump("card ofx p/ cartao");
  await p.click("#imp-cancel");
  await p.waitForTimeout(200);
  console.log("CONTAS " + (await p.textContent("#contas-list")).replace(/\s+/g, " "));
  console.log("FATURAS " + (await p.textContent("#faturas-list")).replace(/\s+/g, " "));
  const st = JSON.parse(await p.evaluate(() => localStorage.getItem("financas-mvp-v2")));
  console.log(
    "lanc:",
    st.lancamentos
      .filter((l) => l.cartaoId)
      .map((l) => l.data + " " + l.cents + " " + l.pagamento + " conta:" + (l.contaId || "-"))
      .join("; "),
  );
  console.log(errs);
  await b.close();
})();
