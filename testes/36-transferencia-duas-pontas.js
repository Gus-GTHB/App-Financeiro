const { chromium, APP, dado } = require("./apoio");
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
  await conta("BB", "5000,00");
  await conta("Inter", "0,00");
  await conta("Carteira", "0,00");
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
  const saldos = async () =>
    (
      await p.$$eval("#contas-list .conta-card", (cs) =>
        cs.map((c) => c.querySelector(".font-semibold").textContent + " " + c.querySelector(".saldo").textContent),
      )
    ).join(" | ");
  // BB
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", { label: "BB" });
  await p.fill("#imp-meunome", "Fulano de Teste");
  await p.press("#imp-meunome", "Tab");
  await p.setInputFiles("#imp-file", dado("transferencias/bb.ofx"));
  await p.waitForTimeout(300);
  console.log("BB prévia:\n" + (await dump()));
  await p.selectOption("#imp-fill-cat", { label: "Avulsas" });
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  console.log("BB res:", (await p.textContent("#imp-result")).replace(/\s+/g, " ").slice(0, 200), "ERR", await p.textContent("#err-imp-geral"));
  await p.click("#imp-cancel");
  await p.waitForTimeout(150);
  console.log("saldos 1:", await saldos());
  // Inter
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", { label: "Inter" });
  await p.setInputFiles("#imp-file", dado("transferencias/inter.ofx"));
  await p.waitForTimeout(300);
  console.log("Inter prévia:\n" + (await dump()));
  // a linha de 80 (Ciclano) não é transferência: troca para categoria de receita
  const rows = await p.$$("#imp-preview tbody tr");
  for (const r of rows) {
    const t = await r.textContent();
    if (t.includes("80,00")) {
      const s = await r.$("td:nth-child(5) select");
      const v = await s.$$eval("option", (o) => o.find((x) => /Outras Receitas/.test(x.textContent)).value);
      await s.selectOption(v);
    }
  }
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  console.log("Inter res:", (await p.textContent("#imp-result")).replace(/\s+/g, " ").slice(0, 400), "ERR", await p.textContent("#err-imp-geral"));
  await p.click("#imp-cancel");
  await p.waitForTimeout(150);
  console.log("saldos 2:", await saldos());
  let ls = JSON.parse(await p.evaluate(() => localStorage.getItem("financas-mvp-v2")));
  console.log(
    "transfs",
    ls.transfs.map((t) => `${t.cents / 100} ${t.origem}->${t.destino} par=${t.importIdPar || ""}`),
    "lancs",
    ls.lancamentos.map((l) => `${l.tipo} ${l.cents / 100} ${l.desc}`),
  );
  // Reimportar os dois
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", { label: "Inter" });
  await p.setInputFiles("#imp-file", dado("transferencias/inter.ofx"));
  await p.waitForTimeout(300);
  console.log("Inter de novo:\n" + (await dump()));
  await p.selectOption("#imp-conta", { label: "BB" });
  await p.setInputFiles("#imp-file", dado("transferencias/bb.ofx"));
  await p.waitForTimeout(300);
  console.log("BB de novo:\n" + (await dump()));
  await p.click("#imp-cancel");
  await p.waitForTimeout(150);
  // Desfazer a importação do Inter (a mais recente)
  const show = async (t) => {
    const ls = JSON.parse(await p.evaluate(() => localStorage.getItem("financas-mvp-v2")));
    console.log(
      t,
      ls.transfs.map((t) => `${t.cents / 100} ${t.origem || "?"}->${t.destino || "?"} par=${t.importIdPar || ""}`),
      ls.lancamentos.map((l) => `${l.tipo} ${l.cents / 100} ${l.desc}`),
      "| saldos",
      await saldos(),
    );
  };
  let hist = await p.$$('#imp-hist button:has-text("Desfazer")');
  await hist[0].click();
  await p.waitForTimeout(150);
  await p.click("#confirm-ok");
  await p.waitForTimeout(200);
  await show("após desfazer Inter:");
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", { label: "Inter" });
  await p.setInputFiles("#imp-file", dado("transferencias/inter.ofx"));
  await p.waitForTimeout(300);
  console.log("Inter outra vez:\n" + (await dump()));
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  await p.click("#imp-cancel");
  await p.waitForTimeout(150);
  hist = await p.$$('#imp-hist button:has-text("Desfazer")');
  await hist[hist.length - 1].click();
  await p.waitForTimeout(150);
  await p.click("#confirm-ok");
  await p.waitForTimeout(200);
  await show("após desfazer BB:");
  console.log("ERRS", errs);
  await b.close();
})();
