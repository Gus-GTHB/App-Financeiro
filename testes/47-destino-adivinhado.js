const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1800 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(500);
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.setInputFiles("#imp-file", dado("faturas/fat3.ofx"));
  await p.waitForTimeout(400);
  console.log("INFO", (await T("#imp-info")).slice(0, 330));
  await p.click('#imp-info button:has-text("Cadastrar o cartão Nubank")');
  await p.waitForTimeout(200);
  console.log(
    "DLG",
    await p.inputValue("#cartao-nome"),
    await p.inputValue("#cartao-fech-modo"),
    await p.inputValue("#cartao-fech"),
    await p.inputValue("#cartao-venc"),
  );
  await p.click("#form-cartao button[type=submit]");
  await p.waitForTimeout(300);
  console.log("DEST", await p.$eval("#imp-conta", (s) => s.selectedOptions[0].textContent));
  const rows = async () =>
    p.$$eval("#imp-preview tbody tr", (trs) =>
      trs
        .map(
          (tr) => tr.children[2].querySelector("input").value + "=" + (tr.children[4].querySelector("select").selectedOptions[0] || {}).textContent,
        )
        .join(" | "),
    );
  console.log("ROWS", await rows());
  const cat = await p.$eval(
    "#imp-preview tbody tr:nth-child(1) td:nth-child(5) select",
    (s) => [...s.options].find((o) => o.textContent === "Presentes").value,
  );
  await p.selectOption("#imp-preview tbody tr:nth-child(1) td:nth-child(5) select", cat);
  await p.waitForTimeout(100);
  console.log("PROP", await rows());
  await p.selectOption("#imp-fill-cat", cat);
  await p.click("#imp-go");
  await p.waitForTimeout(300);
  await p.$eval("#imp-file", (i) => (i.value = ""));
  await p.selectOption("#imp-conta", "");
  await p.setInputFiles("#imp-file", dado("faturas/fat4.ofx"));
  await p.waitForTimeout(400);
  console.log("INFO2", (await T("#imp-info")).slice(0, 330));
  console.log("ROWS2", await rows());
  console.log("ERRS", errs);
  await b.close();
})();
