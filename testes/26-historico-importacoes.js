const { chromium, APP, dado, temp } = require("./apoio");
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
  await p.fill("#conta-data", "2026-11-01");
  await p.click("#form-conta button[type=submit]");
  await p.waitForTimeout(100);
  await p.click("[data-view=categorias]");
  await p.click("#btn-new-cartao");
  await p.waitForTimeout(80);
  await p.fill("#cartao-nome", "Nubank");
  await p.click("#form-cartao button[type=submit]");
  await p.waitForTimeout(100);
  await p.click("[data-view=contas]");
  // extrato BB
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", { label: "BB" });
  await p.setInputFiles("#imp-file", dado("extratos/bb_fatura.ofx"));
  await p.waitForTimeout(300);
  await p.selectOption("#imp-fill-cat", { label: "Avulsas" });
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  // fatura nubank
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  await p.setInputFiles("#imp-file", dado("extratos/nubank.csv"));
  await p.waitForTimeout(300);
  await p.selectOption("#imp-fill-cat", { label: "Avulsas" });
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  await p.click("#imp-cancel");
  await p.waitForTimeout(200);
  console.log("HIST " + (await p.textContent("#imp-hist")).replace(/\s+/g, " "));
  const rows = async () =>
    (
      await p.$$eval("#fat-tabela tbody tr", (trs) =>
        trs.map((tr) =>
          [...tr.querySelectorAll("td")]
            .slice(0, 4)
            .map((td) => {
              const i = td.querySelector("select") || td.querySelector("input");
              return i ? (i.tagName === "SELECT" ? i.options[i.selectedIndex].text : td.textContent.trim() + i.value) : td.textContent;
            })
            .join(" | "),
        ),
      )
    ).join("\n");
  console.log(
    "destinos",
    await p.$$eval("#fat-cartao option", (o) => o.map((x) => x.value.split(":")[0] + ":" + x.textContent).join(" / ")),
    "sel",
    await p.inputValue("#fat-cartao"),
    await p.inputValue("#fat-mes"),
  );
  console.log(await rows());
  console.log(await p.textContent("#fat-total"));
  // editar valor do pagamento de fatura, adicionar entrada
  const vals = await p.$$("#fat-tabela tbody tr td:nth-child(3) input");
  await vals[0].fill("1200,00");
  await p.click("#fat-add-rec");
  const last = "#fat-tabela tbody tr:last-child";
  await p.fill(last + " td:nth-child(2) input", "Venda de algo");
  await p.fill(last + " td:nth-child(3) input", "300,00");
  await p.selectOption(last + " td:nth-child(4) select", { index: 1 });
  await p.click("#fat-salvar");
  await p.waitForTimeout(200);
  console.log("ERR", await p.textContent("#err-fat"));
  console.log(await rows());
  console.log(await p.textContent("#fat-total"));
  console.log("CONTA " + (await p.textContent("#contas-list")).replace(/\s+/g, " ").slice(0, 120));
  // Ver da fatura (2a linha do histórico = mais antiga? ordem desc -> 1a é nubank)
  await (await p.$$("#imp-hist tbody tr button"))[0].click();
  await p.waitForTimeout(200);
  console.log("ver ->", await p.inputValue("#fat-cartao"), await p.inputValue("#fat-mes"));
  // desfazer importação nubank
  await (await p.$$("#imp-hist tbody tr button"))[1].click();
  await p.waitForTimeout(200);
  console.log("confirm: " + (await p.textContent("#dlg-confirm")));
  await p.click("#confirm-ok");
  await p.waitForTimeout(200);
  console.log("HIST2 " + (await p.textContent("#imp-hist")).replace(/\s+/g, " "));
  const st = JSON.parse(await p.evaluate(() => localStorage.getItem("financas-mvp-v2")));
  console.log(
    "lancs",
    st.lancamentos.length,
    "faturas",
    st.faturas.length,
    "imps",
    st.importacoes.length,
    "credito restantes",
    st.lancamentos.filter((l) => l.cartaoId).length,
  );
  await p.screenshot({ path: temp("hist.png"), fullPage: true });
  console.log(errs);
  await b.close();
})();
