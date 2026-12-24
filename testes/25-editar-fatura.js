const { chromium, APP, dado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(300);
  await p.click("[data-view=categorias]");
  await p.click("#btn-new-cartao");
  await p.waitForTimeout(80);
  await p.fill("#cartao-nome", "Nubank");
  await p.click("#form-cartao button[type=submit]");
  await p.waitForTimeout(100);
  await p.click("[data-view=contas]");
  console.log("panel hidden?", await p.$eval("#fatura-edit", (e) => e.hidden));
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  await p.setInputFiles("#imp-file", dado("extratos/nubank.csv"));
  await p.waitForTimeout(300);
  await p.selectOption("#imp-fill-cat", { index: 2 });
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  await p.click("#imp-cancel");
  await p.waitForTimeout(200);
  const rows = async () =>
    (
      await p.$$eval("#fat-tabela tbody tr", (trs) =>
        trs.map((tr) =>
          [...tr.querySelectorAll("td")]
            .slice(0, 4)
            .map((td) => {
              const i = td.querySelector("input,select");
              return i ? (i.tagName === "SELECT" ? i.options[i.selectedIndex].text : i.value) : td.textContent;
            })
            .join(" | "),
        ),
      )
    ).join("\n");
  await p.fill("#fat-mes", "2026-11");
  await p.dispatchEvent("#fat-mes", "change");
  await p.waitForTimeout(100);
  console.log("mes", await p.inputValue("#fat-mes"));
  console.log(await rows());
  console.log(await p.textContent("#fat-total"));
  // editar valor da 1a, excluir a 2a, adicionar uma
  const vals = await p.$$("#fat-tabela tbody tr td:nth-child(3) input");
  await vals[0].fill("160,00");
  await (await p.$$("#fat-tabela tbody tr td:nth-child(5) button"))[1].click();
  await p.click("#fat-add");
  const last = "#fat-tabela tbody tr:last-child";
  await p.fill(last + " td:nth-child(2) input", "Cafezinho");
  await p.fill(last + " td:nth-child(3) input", "8,50");
  console.log(await p.textContent("#fat-total"));
  await p.click("#fat-salvar");
  await p.waitForTimeout(100);
  console.log("ERR", await p.textContent("#err-fat"));
  await p.selectOption(last + " td:nth-child(4) select", { label: "Avulsas" });
  await p.click("#fat-salvar");
  await p.waitForTimeout(200);
  console.log("ERR", await p.textContent("#err-fat"));
  console.log(await rows());
  console.log(await p.textContent("#fat-total"));
  await p.fill("#fat-mes", "2026-12");
  await p.dispatchEvent("#fat-mes", "change");
  await p.waitForTimeout(100);
  console.log("dez:\n" + (await rows()));
  await p.screenshot({ path: temp("fat.png"), fullPage: true });
  console.log(errs);
  await b.close();
})();
