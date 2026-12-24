const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1400 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(300);
  const conta = async (n, v, fora, rep) => {
    await p.click("#btn-new-conta");
    await p.waitForTimeout(80);
    await p.fill("#conta-nome", n);
    await p.fill("#conta-saldo", v);
    await p.fill("#conta-data", "2026-12-01");
    if (fora) {
      await p.check("#conta-fora");
      console.log("repasses visível", await p.isVisible("#conta-repasses"));
      if (rep) await p.fill("#conta-repasses", rep);
    }
    await p.click("#form-conta button[type=submit]");
    await p.waitForTimeout(100);
  };
  await p.click("[data-view=contas]");
  await conta("BB", "5000,00");
  await conta("BB trabalho", "0,00", true, "empresax");
  await conta("Itaú trabalho", "0,00", true);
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
  await p.selectOption("#imp-conta", { label: "BB" });
  await p.fill("#imp-meunome", "Fulano de Teste");
  await p.press("#imp-meunome", "Tab");
  await p.setInputFiles("#imp-file", dado("transferencias/repasse.ofx"));
  await p.waitForTimeout(300);
  console.log(await dump());
  await p.selectOption("#imp-fill-cat", { label: "Avulsas" });
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  console.log("ERR sem escolher:", await p.textContent("#err-imp-geral"));
  const rows = await p.$$("#imp-preview tbody tr");
  for (const r of rows) {
    const t = await r.textContent();
    if (t.includes("300,00")) {
      const s = await r.$("td:nth-child(5) select");
      const v = await s.$$eval("option", (o) => o.find((x) => x.textContent.includes("de Itaú trabalho")).value);
      await s.selectOption(v);
    }
  }
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  console.log("ERR", await p.textContent("#err-imp-geral"));
  await p.click("#imp-cancel");
  await p.waitForTimeout(150);
  console.log("TOTAL", (await p.textContent("#contas-total")).replace(/\s+/g, " ").slice(0, 60));
  await p.click("[data-view=resumo]");
  await p.waitForTimeout(150);
  console.log("rec", await p.textContent("#kpi-income"), "desp", await p.textContent("#kpi-expense"));
  console.log("ERRS", errs);
  await b.close();
})();
