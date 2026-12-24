const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 1000 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.click("[data-view=contas]");
  await p.click("#btn-new-conta");
  await p.waitForTimeout(80);
  await p.fill("#conta-nome", "BB");
  await p.fill("#conta-saldo", "1000,00");
  await p.fill("#conta-data", "2026-12-01");
  await p.click("#form-conta button[type=submit]");
  await p.waitForTimeout(100);
  await p.click("#btn-import-extrato");
  for (const f of ["bb_novo.csv", "bb_antigo.csv", "inter.csv", "inter.ofx", "extrato.ofx"]) {
    await p.setInputFiles("#imp-file", dado("extratos/" + f));
    await p.waitForTimeout(300);
    console.log("== " + f + ": " + (await p.textContent("#imp-info")));
    console.log(
      (
        await p.$$eval("#imp-preview tbody tr", (trs) =>
          trs.map((tr) => {
            const c = tr.querySelectorAll("td");
            const sel = c[4].querySelector("select");
            const pg = c[5].querySelector("select");
            return (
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
              (pg ? pg.options[pg.selectedIndex].text : "-")
            );
          }),
        )
      ).join("\n"),
    );
  }
  console.log(errs);
  await b.close();
})();
