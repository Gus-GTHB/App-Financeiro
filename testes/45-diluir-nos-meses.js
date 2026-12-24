const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1000 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const seed = {
    grupos: [{ id: "g1", nome: "Carro", classif: "fixa" }],
    categorias: [
      { id: "c1", nome: "IPVA", tipo: "despesa", grupoId: "g1", budgetDefault: "fixa", meta: 15000 },
      { id: "c2", nome: "Mercado", tipo: "despesa", grupoId: "g1", budgetDefault: "variavel" },
      { id: "rc1", nome: "Salário", tipo: "receita", classeRec: "fixa" },
    ],
    lancamentos: [{ id: "x1", tipo: "despesa", cents: 30000, data: "2027-02-05", catId: "c2", desc: "mercado", budget: "variavel" }],
    cartoes: [],
    contas: [],
    faturas: [],
    importacoes: [],
    pulados: [],
    transfs: [],
    config: {},
    migracoes: { avulsas: true, classeRec: true, proventos: true },
  };
  await p.addInitScript((s) => {
    if (!localStorage.getItem("seeded")) {
      localStorage.setItem("financas-mvp-v2", s);
      localStorage.setItem("seeded", "1");
    }
  }, JSON.stringify(seed));
  await p.goto(APP);
  await p.waitForTimeout(400);
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  const mes = async (ym) => {
    await p.evaluate((ym) => {
      const i = document.querySelector("#resumo-mes");
      i.value = ym;
      i.dispatchEvent(new Event("change"));
      i.dispatchEvent(new Event("input"));
    }, ym);
    await p.waitForTimeout(150);
    return { desp: await T("#kpi-expense"), rec: await T("#kpi-income") };
  };
  // despesa diluída pelo formulário
  await p.click("[data-view=lancamentos]");
  await p.click("#btn-new-lanc");
  await p.waitForTimeout(80);
  await p.fill("#lanc-data", "2027-01-10");
  await p.selectOption("#lanc-cat", "c1");
  await p.fill("#lanc-valor", "1.200,00");
  await p.check("#lanc-dif");
  console.log("PREV", await T("#lanc-dif-prev"));
  await p.check("#lanc-parcelado");
  console.log("parcelado esconde", await p.isHidden("#lanc-dif-box"));
  await p.uncheck("#lanc-parcelado");
  console.log("volta", await p.isVisible("#lanc-dif-box"), await p.isChecked("#lanc-dif"));
  await p.check("#lanc-dif");
  await p.selectOption("#lanc-dif-n", "12");
  console.log("ini", await p.inputValue("#lanc-dif-ini"));
  await p.click("#btn-save-lanc");
  await p.waitForTimeout(150);
  // receita 13º diluída
  await p.click("#btn-new-rec");
  await p.waitForTimeout(80);
  await p.fill("#rec-valor", "2.400,00");
  await p.fill("#rec-data", "2026-12-20");
  await p.selectOption("#rec-cat", { label: "Salário" });
  await p.check("#rec-dif");
  await p.fill("#rec-dif-ini", "2026-01");
  await p.selectOption("#rec-dif-n", "12");
  await p.click("#btn-save-rec");
  await p.waitForTimeout(150);
  await p.click("[data-view=resumo]");
  for (const ym of ["2026-12", "2027-01", "2027-02", "2027-12", "2028-01"]) console.log(ym, JSON.stringify(await mes(ym)));
  console.log("NOTE", await T("#mode-note"));
  await mes("2027-02");
  console.log("LISTA", (await T("#resumo-list")).slice(0, 300));
  await p.click("#mode-competencia");
  console.log("competência 2027-02", JSON.stringify(await mes("2027-02")));
  await p.click("#dil-off");
  console.log(
    "sem diluir 2027-01",
    JSON.stringify(await mes("2027-01")),
    "2027-02",
    JSON.stringify(await mes("2027-02")),
    "2026-12",
    JSON.stringify(await mes("2026-12")),
  );
  console.log("NOTE off", await T("#mode-note"));
  await p.click("#dil-on");
  await mes("2027-03");
  await p.click("[data-view=metas]");
  await p.waitForTimeout(150);
  console.log("METAS", (await T("#view-metas")).match(/IPVA.{0,80}/));
  // editar mantém
  await p.click("[data-view=lancamentos]");
  await p.evaluate(() => {
    const i = document.querySelector("#filtro-mes");
    if (i) {
      i.value = "2027-01";
      i.dispatchEvent(new Event("change"));
      i.dispatchEvent(new Event("input"));
    }
  });
  await p.waitForTimeout(150);
  const ed = p.locator('#view-lancamentos tr:has-text("IPVA") >> text=Editar').first();
  await ed.click();
  await p.waitForTimeout(100);
  console.log("EDIT", await p.isChecked("#lanc-dif"), await p.inputValue("#lanc-dif-n"), await p.inputValue("#lanc-dif-ini"));
  await p.uncheck("#lanc-dif");
  await p.click("#btn-save-lanc");
  await p.waitForTimeout(150);
  await p.click("[data-view=resumo]");
  console.log("sem dif 2027-02", JSON.stringify(await mes("2027-02")));
  const db = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("financas-mvp-v2")).lancamentos.map((l) =>
      [l.desc || l.categoria, l.cents, JSON.stringify(l.diferir || null)].join(" "),
    ),
  );
  console.log("DB", db);
  console.log("ERRS", errs);
  await b.close();
})();
