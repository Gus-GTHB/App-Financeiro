const { chromium, APP } = require("./apoio");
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
  await p.fill("#conta-nome", "Previdência");
  await p.selectOption("#conta-tipo", "previdencia");
  await p.fill("#prev-inst", "Instituição X");
  await p.fill("#prev-inicio", "2022-05-02");
  await p.fill("#conta-saldo", "9000,00");
  await p.fill("#conta-data", "2026-12-01");
  await p.click("#form-conta button[type=submit]");
  await p.waitForTimeout(150);
  // texto sintético em formatos variados (data, descrição e valor em linhas separadas ou juntas)
  const T = `Extrato completo
10/09/2023
APORTE #123456789
R$ 3.000,00
15/03/2023 APORTE #987654321 R$ 2.000,00
02/05/2022
APORTE #111222333
R$ 4.000,00
20/06/2024
RESGATE #555666777
R$ 500,00
texto solto sem data
`;
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", { label: "Previdência" });
  await p.click("#imp-colar-box summary");
  await p.fill("#imp-texto", T);
  await p.click("#imp-ler");
  await p.waitForTimeout(200);
  console.log("INFO", await txt("#imp-info"));
  const linhas = async () =>
    (
      await p.$$eval("#imp-preview tbody tr", (trs) =>
        trs.map((tr) =>
          [
            tr.children[1].textContent,
            tr.children[2].querySelector("input").value,
            tr.children[3].textContent,
            tr.querySelector("input[type=checkbox]").checked,
            tr.querySelector("select").selectedOptions[0].textContent,
            tr.lastChild.textContent,
          ].join(" | "),
        ),
      )
    ).join("\n");
  console.log(await linhas());
  await p.click('#imp-info button:has-text("Começar a conta")');
  await p.waitForTimeout(250);
  console.log("INFO2", await txt("#imp-info"));
  await p.click("#imp-go");
  await p.waitForTimeout(250);
  console.log("RES", await txt("#imp-result"));
  await p.click("#imp-cancel");
  await p.waitForTimeout(150);
  const card = async () =>
    (await p.$$eval("#contas-list .conta-card", (cs) => cs.map((c) => c.textContent.replace(/\s+/g, " ")))).find((t) => t.startsWith("Previdência"));
  await p.click('#contas-list .conta-card:nth-child(2) button:has-text("Atualizar saldo")');
  await p.fill("#valor-cents", "11.900,00");
  await p.fill("#valor-data", "2026-12-16");
  await p.click("#form-valor button[type=submit]");
  await p.waitForTimeout(200);
  await p.click("#contas-list .conta-card:nth-child(2) details summary >> text=Aportes e imposto");
  await p.waitForTimeout(100);
  console.log("CARD", await card());
  const bb = (await p.$$eval("#contas-list .conta-card", (cs) => cs.map((c) => c.textContent.replace(/\s+/g, " ")))).find((t) => t.startsWith("BB"));
  console.log("BB", bb.slice(0, 60));
  // texto inválido
  await p.click("#btn-import-extrato");
  await p.click("#imp-colar-box summary");
  await p.fill("#imp-texto", "nada aqui");
  await p.click("#imp-ler");
  console.log("ERRTXT", await txt("#err-imp-file"));
  // reimportar o mesmo texto: tudo já importado
  await p.selectOption("#imp-conta", { label: "Previdência" });
  await p.fill("#imp-texto", T);
  await p.click("#imp-ler");
  await p.waitForTimeout(200);
  console.log("REIMP", (await p.$$eval("#imp-preview tbody tr", (trs) => trs.map((t) => t.lastChild.textContent))).join(" / "));
  console.log("ERRS", errs);
  await b.close();
})();
