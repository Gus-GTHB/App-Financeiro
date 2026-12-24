const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1500 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(500);
  // dados sintéticos: assinaturas mensais, parcelas e uma loja nova
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    const cat = db.categorias.find((c) => c.nome === "Streaming");
    const sup = db.categorias.find((c) => c.nome === "Supermercado");
    const L = [];
    let n = 0;
    const add = (data, desc, cents, c, extra) =>
      L.push(Object.assign({ id: "t" + n++, tipo: "despesa", cents, data, catId: c.id, desc, budget: "variavel", pagamento: "pix" }, extra || {}));
    for (let m = 3; m <= 12; m++) {
      const mm = String(m).padStart(2, "0");
      add(`2026-${mm}-05`, "Netflix.Com", 5590, cat);
      add(`2026-${mm}-08`, "Spotify Premium", 2190, cat);
    }
    add("2026-12-10", "Amazon Prime Canais", 3490, cat);
    add("2026-11-15", "Globoplay", 2490, cat);
    for (let k = 1; k <= 3; k++)
      add(`2026-${String(9 + k).padStart(2, "0")}-02`, "Mercado Bom", 10000, sup, {
        parcela: { grupo: "g1", n: k, total: 3, valorTotal: 30000, dataCompra: "2026-10-02" },
      });
    db.lancamentos = db.lancamentos.concat(L);
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const i = document.querySelector("#resumo-mes");
    i.value = "2026-12";
    i.dispatchEvent(new Event("change"));
    i.dispatchEvent(new Event("input"));
  });
  await p.waitForTimeout(200);
  console.log("CATS", (await T("#expense-by-cat")).slice(0, 200));
  await p.click('#expense-by-cat button:has-text("Streaming")');
  await p.waitForTimeout(200);
  console.log("SUB", await T("#drill-sub"));
  console.log("BODY", (await T("#drill-body")).slice(0, 600));
  await p.click('#drill-body tr.loja:has-text("Netflix")');
  await p.waitForTimeout(200);
  console.log("LOJA", await T("#drill-sub"));
  console.log("LB", (await T("#drill-body")).slice(0, 500));
  await p.click('#drill-body button:has-text("Revisar")');
  await p.waitForTimeout(200);
  console.log("REV", (await T("#drill-body")).includes("revisar"));
  await p.click('#drill-body button:has-text("Voltar")');
  await p.waitForTimeout(100);
  await p.selectOption("#drill-body select", "2026-06");
  await p.waitForTimeout(100);
  console.log("COMP", (await T("#drill-body")).slice(0, 300));
  await p.screenshot({ path: temp("drill0.png") });
  await p.click('#drill-body tr.loja:has-text("Netflix")');
  await p.waitForTimeout(150);
  await p.screenshot({ path: temp("drill1.png") });
  await p.click('#drill-body button:has-text("Editar")');
  await p.waitForTimeout(200);
  console.log("EDIT open", await p.$eval("#dlg-lanc", (d) => d.open).catch(() => "?"));

  await p.keyboard.press("Escape");
  await p.waitForTimeout(100);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(100);
  await p.click('#expense-by-cat button:has-text("Supermercado")');
  await p.waitForTimeout(150);
  await p.click("#drill-body tr.loja");
  await p.waitForTimeout(150);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(100);
  await p.click('#expense-by-budget summary:has-text("Assinaturas") button');
  await p.waitForTimeout(150);
  console.log("GRUPO", await T("#drill-title"), (await T("#drill-body")).slice(0, 200));
  await p.keyboard.press("Escape");
  await p.waitForTimeout(100);
  await p.click('#expense-by-budget button.cat-click:has-text("Supermercado")');
  await p.waitForTimeout(150);
  await p.click("#drill-body tr.loja");
  await p.waitForTimeout(150);
  console.log("PARC", (await T("#drill-body")).match(/Compra parcelada[^.]*\./));
  await p.screenshot({ path: temp("drill2.png") });
  console.log("ERRS", errs);
  await b.close();
})();
