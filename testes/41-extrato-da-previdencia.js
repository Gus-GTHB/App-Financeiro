const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1800 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const txt = async (s) => (await p.textContent(s)).replace(/\s+/g, " ");
  await p.goto(APP);
  await p.waitForTimeout(300);
  await p.click("[data-view=contas]");
  await p.click("#btn-new-conta");
  await p.waitForTimeout(80);
  await p.fill("#conta-nome", "BB");
  await p.fill("#conta-saldo", "5000,00");
  await p.fill("#conta-data", "2026-11-01");
  await p.click("#form-conta button[type=submit]");
  await p.waitForTimeout(100);
  await p.click("#btn-new-conta");
  await p.waitForTimeout(80);
  await p.fill("#conta-nome", "Previdência Exemplo");
  await p.selectOption("#conta-tipo", "previdencia");
  await p.fill("#prev-inst", "Exemplo");
  await p.fill("#prev-inicio", "2019-03-15");
  await p.fill("#conta-saldo", "20000,00");
  await p.fill("#conta-data", "2026-11-01");
  await p.click("#form-conta button[type=submit]");
  await p.waitForTimeout(150);
  // extrato do BB com o aporte
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", { label: "BB" });
  await p.setInputFiles("#imp-file", dado("transferencias/previdencia.ofx"));
  await p.waitForTimeout(300);
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  await p.click("#imp-cancel");
  await p.waitForTimeout(150);
  // extrato da previdência
  const impPrev = async () => {
    await p.click("#btn-import-extrato");
    await p.selectOption("#imp-conta", { label: "Previdência Exemplo" });
    await p.$eval("#imp-file", (i) => (i.value = ""));
    await p.setInputFiles("#imp-file", dado("transferencias/previdencia.csv"));
    await p.waitForTimeout(300);
  };
  await impPrev();
  console.log("INFO", await txt("#imp-info"));
  const rows = await p.$$eval("#imp-preview tbody tr", (trs) =>
    trs.map((tr) => {
      const s = tr.querySelector("select");
      return [
        tr.children[1].textContent,
        tr.querySelector("input[type=checkbox]").checked,
        s.selectedOptions[0].textContent,
        tr.lastChild.textContent,
      ].join(" | ");
    }),
  );
  console.log(rows.join("\n"));
  console.log("map saldo", await p.inputValue("#imp-map-saldo"));
  await p.click("#imp-go");
  await p.waitForTimeout(250);
  console.log("RES", await txt("#imp-result"));
  await p.click("#imp-cancel");
  await p.waitForTimeout(150);
  const card = async () =>
    (await p.$$eval("#contas-list .conta-card", (cs) => cs.map((c) => c.textContent.replace(/\s+/g, " ")))).find((t) => t.includes("Exemplo"));
  console.log("CARD", (await card()).slice(0, 700));
  // reimportar: tudo já no app
  await impPrev();
  const st = await p.$$eval("#imp-preview tbody tr", (trs) => trs.map((tr) => tr.lastChild.textContent));
  console.log("REIMP", st.join(" / "));
  await p.click("#imp-cancel");
  await p.waitForTimeout(100);
  // lançar taxa à mão
  await p.click('#contas-list .conta-card:nth-child(2) button:has-text("Lançar rendimento")');
  await p.selectOption("#rend-tipo", "taxa");
  await p.fill("#rend-cents", "5,00");
  await p.fill("#rend-data", "2026-12-19");
  await p.fill("#rend-desc", "Carregamento");
  await p.click("#form-rend button[type=submit]");
  await p.waitForTimeout(150);
  console.log("APOS TAXA", (await card()).match(/Valor hoje[^R]*R\$ [\d.,]+|Rendimento em dezembro[^)]*\)|Já descontados[^R]*R\$ [\d.,-]+[^R]*/g));
  // valor inválido
  await p.click('#contas-list .conta-card:nth-child(2) button:has-text("Lançar rendimento")');
  await p.fill("#rend-cents", "abc");
  await p.click("#form-rend button[type=submit]");
  console.log("ERR", await txt("#err-rend-cents"));
  await p.click("#dlg-rend [data-dialog-close]");
  // patrimônio
  await p.click("[data-view=patrimonio]");
  await p.waitForTimeout(100);
  console.log("PAT", (await txt("#pat-total")).slice(0, 200));
  // desfazer importação da previdência
  await p.click("[data-view=contas]");
  await p.waitForTimeout(100);
  const hist = await p.$$eval("#imp-hist tbody tr", (trs) => trs.map((t) => t.textContent.replace(/\s+/g, " ")));
  console.log("HIST", hist);
  await p.click('#imp-hist tbody tr:has-text("Previdência") button:has-text("Desfazer")');
  await p.click("#confirm-ok");
  await p.waitForTimeout(200);
  console.log("DEPOIS DESFAZER", (await card()).match(/Valor hoje[^R]*R\$ [\d.,]+|Rendimentos, taxas e IR lançados \(\d+\)/g));
  const bb = (await p.$$eval("#contas-list .conta-card", (cs) => cs.map((c) => c.textContent.replace(/\s+/g, " ")))).find((t) => t.startsWith("BB"));
  console.log("BB", bb.slice(0, 120));
  // reload persiste
  await p.reload();
  await p.waitForTimeout(300);
  await p.click("[data-view=contas]");
  console.log("RELOAD", (await card()).match(/Rendimentos, taxas e IR lançados \(\d+\)/g));
  console.log("ERRS", errs);
  await b.close();
})();
