const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 2200 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.stack));
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    const cat = db.categorias.find((c) => c.tipo === "despesa" && c.id !== "c-sem-categoria");
    window._cat = cat.id;
    db.pessoas = [{ id: "pa", nome: "Ana", saldoInicial: 0, dataSaldo: "2026-01-01" }];
    const base = { tipo: "despesa", data: "2026-12-10", desc: "Jantar", pagamento: "pix", budget: null };
    db.lancamentos.push(
      Object.assign({}, base, { id: "m1", cents: 6000, catId: cat.id, divisao: "v1", importLote: "L1", importId: "ofx:1" }),
      Object.assign({}, base, { id: "m1e", cents: 6000, catId: "", pessoaId: "pa", divisao: "v1", importLote: "L1" }),
    );
    for (let i = 1; i <= 3; i++) {
      const d = "2026-" + String(9 + i).padStart(2, "0") + "-05";
      db.lancamentos.push(
        {
          id: "g" + i,
          tipo: "despesa",
          data: d,
          desc: "Geladeira",
          pagamento: "pix",
          budget: null,
          catId: cat.id,
          cents: 10000,
          divisao: "v2",
          parcela: { grupo: "pG", n: i, total: 3, valorTotal: 30000, dataCompra: "2026-10-05" },
        },
        {
          id: "g" + i + "e",
          tipo: "despesa",
          data: d,
          desc: "Geladeira",
          pagamento: "pix",
          budget: null,
          catId: "",
          pessoaId: "pa",
          cents: 5000,
          divisao: "v2",
          parcela: { grupo: "pGe", n: i, total: 3, valorTotal: 15000, dataCompra: "2026-10-05" },
        },
      );
    }
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  const D = () =>
    p.evaluate(() =>
      JSON.parse(localStorage.getItem("financas-mvp-v2"))
        .lancamentos.filter((l) => /Jantar|Geladeira/.test(l.desc))
        .map(
          (l) =>
            `${l.id}:${l.cents}:${l.pessoaId || "-"}:${l.divisao || "-"}:${l.parcela ? l.parcela.grupo + "/" + l.parcela.n : ""}:${l.importLote || ""}`,
        )
        .join(" "),
    );
  const mes = async (ym) => {
    await p.evaluate((ym) => {
      const i = document.querySelector("#filtro-mes");
      i.value = ym;
      i.dispatchEvent(new Event("change"));
      i.dispatchEvent(new Event("input"));
    }, ym);
    await p.waitForTimeout(200);
  };
  await p.click("[data-view=lancamentos]");
  await mes("2026-12");
  // 1) abrir pela parte da Ana: deve abrir a compra inteira com a divisão
  await p.locator("tr", { hasText: "Jantar" }).filter({ hasText: "Ana" }).locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(200);
  console.log(
    "ABRE",
    await p.inputValue("#lanc-valor"),
    await p.isChecked("#lanc-pes-on"),
    await p.inputValue("#lanc-pes"),
    await p.getAttribute("[data-lpp=metade]", "aria-pressed"),
  );
  // mudar total para 150, metade
  await p.fill("#lanc-valor", "150,00");
  await p.click("#form-lanc button[type=submit]");
  await p.waitForTimeout(300);
  console.log("EDIT1", await D());
  // 2) outro valor 40
  await p.locator("tr", { hasText: "Jantar" }).filter({ hasNotText: "Ana" }).locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(200);
  await p.click("[data-lpp=valor]");
  await p.fill("#lanc-pes-v", "40,00");
  await p.click("#form-lanc button[type=submit]");
  await p.waitForTimeout(300);
  console.log("EDIT2", await D());
  // pendência da Ana
  await p.click("[data-view=contas]");
  await p.waitForTimeout(200);
  console.log("PEND", (await p.textContent("#pessoas-list")).replace(/\s+/g, " ").slice(0, 200));
  // 3) compra parcelada: abrir pela parte da Ana
  await p.click("[data-view=lancamentos]");
  await mes("2026-11");
  await p.locator("tr", { hasText: "Geladeira" }).filter({ hasText: "Ana" }).locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(200);
  console.log(
    "GRUPO",
    await p.textContent("#dlg-lanc-title"),
    await p.inputValue("#lanc-parc-total"),
    await p.isChecked("#lanc-pes-on"),
    await p.inputValue("#lanc-pes-v"),
    await p.getAttribute("[data-lpp=valor]", "aria-pressed"),
  );
  await p.fill("#lanc-parc-total", "600,00");
  await p.click("[data-lpp=metade]");
  await p.click("#form-lanc button[type=submit]");
  await p.waitForTimeout(300);
  console.log("EDIT3", await D());
  // 4) excluir uma parcela da Ana: sai a minha junto
  await mes("2026-11");
  await p.locator("tr", { hasText: "Geladeira" }).filter({ hasText: "Ana" }).locator("button", { hasText: "Excluir" }).click();
  await p.waitForTimeout(200);
  console.log("MSG", (await p.textContent("#parc-del-msg")).slice(-90));
  await p.click("#parc-del-one");
  await p.waitForTimeout(300);
  console.log("DEL1", await D());
  // 5) excluir o jantar (minha parte): Ana sai junto
  await mes("2026-12");
  await p.locator("tr", { hasText: "Jantar" }).filter({ hasNotText: "Ana" }).locator("button", { hasText: "Excluir" }).click();
  await p.waitForTimeout(200);
  console.log("CONF", (await p.textContent("#dlg-confirm")).replace(/\s+/g, " ").slice(0, 260));
  await p.click("#confirm-ok");
  await p.waitForTimeout(300);
  console.log("DEL2", await D());
  // 6) excluir compra parcelada inteira
  await mes("2026-10");
  await p.locator("tr", { hasText: "Geladeira" }).filter({ hasNotText: "Ana" }).locator("button", { hasText: "Excluir" }).click();
  await p.waitForTimeout(200);
  await p.click("#parc-del-all");
  await p.waitForTimeout(300);
  console.log("DEL3", await D());
  console.log("ERRS", errs);
  await b.close();
})();
