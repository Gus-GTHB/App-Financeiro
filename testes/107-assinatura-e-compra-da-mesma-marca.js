// A mesma marca cobra assinatura e compra: uma não puxa a categoria da outra.
const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 1100 } });
  p.setDefaultTimeout(5000);
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ok = (n, c, x) => console.log(c ? "ok  " : "FAIL", n, c ? "" : x || "");
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    db.cartoes = [{ id: "cnu", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
    const cat = (n) => db.categorias.find((c) => c.nome === n && c.tipo === "despesa").id;
    let i = 0;
    const d = (data, desc, nome) =>
      db.lancamentos.push({
        id: "l" + ++i,
        tipo: "despesa",
        cents: 1000 + i,
        data,
        desc,
        catId: cat(nome),
        budget: null,
        pagamento: "credito",
        cartaoId: "cnu",
      });
    // as compras são maioria, e a assinatura já foi parar em Compras online em dois meses
    d("2026-09-03", "Amazon Prime Canais", "Streaming");
    d("2026-10-03", "Amazon Prime Canais", "Compras online");
    d("2026-11-03", "Amazon Prime Canais", "Compras online");
    ["2026-09-10", "2026-10-10", "2026-11-10"].forEach((x) => d(x, "Amazon Marketplace", "Compras online"));
    d("2026-11-12", "Uber *Trip", "Uber e Táxi");
    d("2026-11-15", "Anthropic Claude Sub", "Apps e clubes");
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);

  await p.click("#semcat-sug");
  await p.waitForTimeout(100);
  const sug = (await p.locator(".semcat-linha").allInnerTexts()).map((t) => t.replace(/\s+/g, " "));
  ok(
    "antigas: só a assinatura misturada vira sugestão",
    sug.length === 1 && /Prime Canais.*2 despesa.*Hoje em Compras online · sugestão: Streaming/.test(sug[0]),
    sug.join("\n"),
  );
  await p.keyboard.press("Escape");

  // fatura nova
  const linhas = [
    "Amazon Ad Free For Pri",
    "Amazon Prime Canais",
    "Amazon Br Digital",
    "Amazonmktplc*Lojaum",
    "Amazon",
    "Uber *One",
    "Uber *Trip",
    "Netflix.com",
    "Ifd*Ifood Club",
    "Ifd*Lojadois",
    "Anthropic* Claude Sub",
  ];
  const csv = "date,title,amount\n" + linhas.map((t, i) => `2026-12-${10 + i},${t},${20 + i}.00`).join("\n") + "\n";
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.waitForTimeout(150);
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  await p.setInputFiles("#imp-file", { name: "fatura.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await p.waitForTimeout(400);
  const ver = () =>
    p.$$eval("#imp-preview tbody tr", (rs) =>
      Object.fromEntries(rs.map((r) => [r.querySelector("input.input").value, r.querySelector("select").selectedOptions[0].textContent])),
    );
  const antes = await ver();
  Object.entries(antes).forEach(([k, v]) => console.log("SUGERIU", k, "→", v));
  // trocar uma compra leva só as compras; trocar um serviço mexe só nele
  const trocar = async (nome, cat) => {
    const i = linhas.indexOf(nome);
    await p.locator("#imp-preview tbody tr").nth(i).locator("select").first().selectOption({ label: cat });
  };
  const mudou = (a, d) =>
    Object.keys(a)
      .filter((k) => a[k] !== d[k])
      .join(", ");
  await trocar("Amazon", "Móveis");
  const d1 = await ver();
  ok("compra leva as compras da marca", mudou(antes, d1) === "Amazonmktplc*Lojaum, Amazon", mudou(antes, d1));
  await trocar("Amazon Ad Free For Pri", "Games");
  const d2 = await ver();
  ok("serviço mexe só nele", mudou(d1, d2) === "Amazon Ad Free For Pri", mudou(d1, d2));
  await p.screenshot({ path: temp("marcas.png") });
  await p.click("#imp-cancel");

  // detalhe do Resumo: a assinatura não fica na mesma linha das compras
  await p.click("[data-view=resumo]");
  await p.fill("#resumo-mes", "2026-12");
  await p.dispatchEvent("#resumo-mes", "change");
  await p.locator("#expense-by-cat button", { hasText: "Compras online" }).click();
  await p.waitForTimeout(150);
  const lojas = await p.locator("#dlg-drill tr.loja td:first-child").allInnerTexts();
  ok("detalhe separa assinatura e compra", lojas.sort().join() === "Amazon Marketplace ›,Amazon Prime Canais ›", lojas.join());
  console.log("ERRS", errs);
  await b.close();
})();
