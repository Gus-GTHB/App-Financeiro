const { chromium, APP, dado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1400 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(300);
  const conta = async (n, v) => {
    await p.click("#btn-new-conta");
    await p.waitForTimeout(80);
    await p.fill("#conta-nome", n);
    await p.fill("#conta-saldo", v);
    await p.fill("#conta-data", "2026-12-01");
    await p.click("#form-conta button[type=submit]");
    await p.waitForTimeout(100);
  };
  await p.click("[data-view=contas]");
  await conta("BB", "1000,00");
  await conta("Inter", "1000,00");
  const dump = async () =>
    (
      await p.$$eval("#imp-preview tbody tr", (trs) =>
        trs.map((tr) => {
          const c = tr.querySelectorAll("td");
          const sel = c[4].querySelector("select");
          return (
            (c[0].querySelector("input").checked ? "[x] " : "[ ] ") +
            c[6].textContent +
            " | " +
            c[2].querySelector("input").value +
            " | " +
            c[3].textContent +
            " | " +
            sel.options[sel.selectedIndex].text
          );
        }),
      )
    ).join("\n");
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", { label: "Inter" });
  await p.fill("#imp-meunome", "Fulano de Teste");
  await p.press("#imp-meunome", "Tab");
  await p.setInputFiles("#imp-file", dado("extratos/inter_inv.ofx"));
  await p.waitForTimeout(300);
  console.log(await p.textContent("#imp-info"));
  console.log(await dump());
  console.log("fillopts", await p.$$eval("#imp-fill-cat option", (o) => o.length));
  await p.selectOption("#imp-fill-cat", { label: "Avulsas" });
  console.log("after", await p.$$eval("#imp-preview tbody tr td:nth-child(5) select", (s) => s.map((x) => x.value).join(",")));
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  console.log("RES", await p.textContent("#imp-result"), "ERR", await p.textContent("#err-imp-geral"));
  // BB
  await p.selectOption("#imp-conta", { label: "BB" });
  await p.setInputFiles("#imp-file", dado("extratos/bb_pix.ofx"));
  await p.waitForTimeout(300);
  console.log("BB:", await dump());
  await p.click("#imp-cancel");
  await p.waitForTimeout(150);
  console.log("TOTAL", (await p.textContent("#contas-total")).replace(/\s+/g, " "));
  console.log("CARDS", (await p.textContent("#contas-list")).replace(/\s+/g, " "));
  await p.selectOption("#fat-cartao", { label: "Inter" });
  await p.fill("#fat-mes", "2026-12");
  await p.dispatchEvent("#fat-mes", "change");
  await p.waitForTimeout(100);
  console.log(
    "EDIT",
    (
      await p.$$eval("#fat-tabela tbody tr td:nth-child(4)", (t) =>
        t.map((x) => (x.querySelector("select") ? x.querySelector("select").selectedOptions[0].textContent : x.textContent)),
      )
    ).join(" / "),
  );
  console.log(await p.textContent("#fat-total"));
  await p.click("[data-view=resumo]");
  await p.waitForTimeout(100);
  console.log("KPI", await p.textContent("#kpi-invest"), await p.textContent("#kpi-invest-det"));
  console.log("BARS", (await p.textContent("#mov-bars")).replace(/\s+/g, " "));
  await p.screenshot({ path: temp("resumo.png"), fullPage: false });
  await p.click("#btn-analisar-mes");
  await p.waitForTimeout(300);
  const t = await p.evaluate(() => document.body.innerText);
  console.log("ANAL", (t.match(/Investimentos\nR\$[\s\S]{0,198}/) || [""])[0].replace(/\s+/g, " "));
  console.log(errs);
  await b.close();
})();
