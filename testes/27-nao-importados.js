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
  await p.fill("#conta-saldo", "1000,00");
  await p.fill("#conta-data", "2026-12-01");
  await p.click("#form-conta button[type=submit]");
  await p.waitForTimeout(100);
  const imp = async () => {
    await p.click("#btn-import-extrato");
    await p.waitForTimeout(100);
    await p.setInputFiles("#imp-file", dado("extratos/bb_rende.ofx"));
    await p.waitForTimeout(300);
    await p.selectOption("#imp-fill-cat", { label: "Avulsas" });
    await p.click("#imp-go");
    await p.waitForTimeout(200);
    await p.click("#imp-cancel");
    await p.waitForTimeout(200);
  };
  await imp();
  const tx = async (s) => (await p.textContent(s)).replace(/\s+/g, " ");
  console.log("TAB " + (await tx("#fat-tabela")));
  console.log("SALDO " + (await tx("#contas-list")).slice(0, 30));
  await (await p.$$("#fat-tabela tbody tr button"))[2].click(); // Adicionar do resgate (2a linha dos pulados) -> buttons: Excluir(pix), Adicionar, Adicionar
  await p.waitForTimeout(100);
  console.log("TAB2 " + (await tx("#fat-tabela")));
  console.log(await p.textContent("#fat-total"));
  await p.click("#fat-salvar");
  await p.waitForTimeout(200);
  console.log("ERR", await p.textContent("#err-fat"));
  console.log("TAB3 " + (await tx("#fat-tabela")));
  console.log("SALDO " + (await tx("#contas-list")).slice(0, 30));
  console.log("HIST " + (await tx("#imp-hist tbody")));
  await p.click("#btn-import-extrato");
  await p.waitForTimeout(100);
  await p.setInputFiles("#imp-file", dado("extratos/bb_rende.ofx"));
  await p.waitForTimeout(300);
  console.log("REIMP " + (await tx("#imp-preview tbody")));
  await p.click("#imp-cancel");
  await p.waitForTimeout(150);
  const st = JSON.parse(await p.evaluate(() => localStorage.getItem("financas-mvp-v2")));
  console.log(
    "pulados",
    st.pulados.length,
    "lancs",
    st.lancamentos.length,
    "lote ok",
    st.lancamentos.every((l) => l.importLote),
  );
  await (await p.$$("#imp-hist tbody tr"))[0].$$("button").then((bs) => bs[1].click());
  await p.waitForTimeout(150);
  await p.click("#confirm-ok");
  await p.waitForTimeout(200);
  const st2 = JSON.parse(await p.evaluate(() => localStorage.getItem("financas-mvp-v2")));
  console.log("after undo: pulados", st2.pulados.length, "lancs", st2.lancamentos.length, "imps", st2.importacoes.length);
  console.log(errs);
  await b.close();
})();
