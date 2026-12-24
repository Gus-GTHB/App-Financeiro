const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1600 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.stack));
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    const cat = db.categorias.find((c) => c.tipo === "despesa" && c.id !== "c-sem-categoria");
    db.cartoes = [{ id: "cnu", nome: "Nubank" }];
    db.contas = [
      { id: "cbb", nome: "BB", saldoInicial: 100000, dataSaldo: "2026-01-01" },
      { id: "ctr", nome: "BB Trabalho", saldoInicial: 0, dataSaldo: "2026-01-01", foraTotais: true, repasses: ["empresax"] },
    ];
    db.pessoas = [
      { id: "pa", nome: "Ana", saldoInicial: 0, dataSaldo: "2026-01-01" },
      { id: "pj", nome: "João", saldoInicial: 0, dataSaldo: "2026-01-01" },
      { id: "pt", nome: "Empresax", tipo: "trabalho", saldoInicial: 0, dataSaldo: "2026-01-01" },
    ];
    const L = db.lancamentos;
    L.push(
      {
        id: "j1",
        tipo: "despesa",
        data: "2026-11-08",
        desc: "Jantar",
        cents: 12000,
        catId: cat.id,
        divisao: "v1",
        pagamento: "credito",
        cartaoId: "cnu",
      },
      {
        id: "j1e",
        tipo: "despesa",
        data: "2026-11-08",
        desc: "Jantar",
        cents: 12000,
        catId: "",
        pessoaId: "pa",
        divisao: "v1",
        pagamento: "credito",
        cartaoId: "cnu",
      },
    );
    L.push({
      id: "r1",
      tipo: "receita",
      data: "2026-12-03",
      desc: "Pix recebido Ana Souza",
      cents: 4000,
      categoria: "",
      catId: null,
      pessoaId: "pa",
      contaId: "cbb",
      importId: "ofx:x",
    });
    L.push({
      id: "t1",
      tipo: "despesa",
      data: "2026-11-10",
      desc: "Posto",
      cents: 15000,
      catId: "",
      pessoaId: "pt",
      pagamento: "credito",
      cartaoId: "cnu",
    });
    db.transfs = (db.transfs || []).concat(
      { id: "tr1", origem: "ctr", destino: "cbb", cents: 200000, data: "2026-11-05", desc: "empresax" },
      { id: "tr2", origem: "cbb", destino: "ctr", cents: 200000, data: "2026-11-06", desc: "devolvido" },
    );
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
    window.__cat = cat.id;
  });
  await p.reload();
  await p.waitForTimeout(400);
  const CAT = await p.evaluate(
    () => JSON.parse(localStorage.getItem("financas-mvp-v2")).categorias.find((c) => c.tipo === "despesa" && c.id !== "c-sem-categoria").id,
  );
  console.log(
    "MIGROU acerto r1:",
    await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")).lancamentos.find((l) => l.id === "r1").acerto),
  );
  // tira o acerto migrado para simular Pix novo importado depois
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    delete db.lancamentos.find((l) => l.id === "r1").acerto;
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  console.log("BADGE", await T("[data-view=pessoas]"));
  await p.click("[data-view=pessoas]");
  await p.waitForTimeout(200);
  console.log("TOT", await T("#pes-tot"));
  console.log("GERAL", await T("#pes-geral"));
  console.log("LISTA", await T("#pessoas-list"));
  console.log("FICHA", (await T("#pes-ficha")).slice(0, 700));
  await p.screenshot({ path: temp("s67a.png") });
  // confbiar parcial
  await p.fill("#pes-ficha .pes-alerta input", "parte do jantar");
  await p.click('#pes-ficha button:has-text("Quita o débito anterior")');
  await p.waitForTimeout(250);
  console.log("POS", (await T("#pes-ficha")).slice(0, 500));
  console.log("BADGE2", await T("[data-view=pessoas]"));
  // pagou por mim (João)
  await p.click('#pessoas-list button:has-text("João")');
  await p.click('#pes-ficha button:has-text("pagou algo por mim")');
  await p.waitForTimeout(150);
  await p.fill("#pormim-valor", "180,00");
  await p.fill("#pormim-desc", "Ingresso show");
  await p.selectOption("#pormim-cat", CAT);
  await p.click("#form-pormim button[type=submit]");
  await p.waitForTimeout(250);
  console.log("JOAO", (await T("#pes-ficha")).slice(0, 300));
  console.log("TOT2", await T("#pes-tot"));
  // paguei ao João
  await p.click('#pes-ficha button:has-text("Paguei a João")');
  await p.waitForTimeout(200);
  await p.fill("#lanc-valor", "180,00");
  await p.selectOption("#lanc-conta", "cbb").catch(() => {});
  await p.click("#form-lanc button[type=submit]");
  await p.waitForTimeout(300);
  const e = await p.$$eval("#dlg-lanc .field-error", (x) => x.map((y) => y.textContent).filter(Boolean));
  if (e.length) console.log("ERRFORM", e);
  console.log("JOAO2", (await T("#pes-ficha")).slice(0, 600));
  await p.click('#pes-ficha button:has-text("Quita o débito anterior")').catch((e) => console.log("sem alerta joao"));
  await p.waitForTimeout(200);
  console.log("JOAO3", (await T("#pes-ficha")).slice(0, 400));
  // trabalho
  await p.click("#pes-filtro [data-pf=trab]");
  await p.waitForTimeout(150);
  console.log("TRAB", (await T("#pes-ficha")).slice(0, 500));
  // clicar linha abre lançamento
  await p.click("#pes-ficha tr.lin >> nth=0");
  await p.waitForTimeout(200);
  console.log("ABRIU", await p.isVisible("#dlg-lanc"), await p.textContent("#dlg-lanc-title"));
  await p.keyboard.press("Escape");
  // excluir despesa do pagou por mim leva a dívida junto
  await p.click("#pes-filtro [data-pf=todos]");
  await p.click("[data-view=lancamentos]");
  await p.evaluate(() => {
    const i = document.querySelector("#filtro-mes");
    i.value = "";
    i.dispatchEvent(new Event("input"));
    i.dispatchEvent(new Event("change"));
  });
  await p.waitForTimeout(200);
  await p.locator("#view-lancamentos tr", { hasText: "Ingresso show" }).first().locator("button", { hasText: "Excluir" }).click();
  await p.waitForTimeout(150);
  console.log("CONF", (await T("#dlg-confirm")).slice(0, 200));
  await p.click("#confirm-ok");
  await p.waitForTimeout(200);
  console.log(
    "RESTA",
    await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")).lancamentos.filter((l) => /Ingresso|pagou/.test(l.desc)).length),
  );
  await p.click("[data-view=contas]");
  console.log("CONTAS sem painel", await p.locator("#view-contas #pessoas-list").count());
  console.log("ERRS", errs);
  await b.close();
})();
