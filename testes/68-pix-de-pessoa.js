const { chromium, APP, dado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1600 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.stack));
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(400);
  // migração: base antiga com recebimento de pessoa sem acerto
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    delete db.migracoes.acerto57;
    db.contas = [{ id: "cbb", nome: "BB", saldoInicial: 100000, dataSaldo: "2026-01-01" }];
    db.pessoas = [{ id: "pa", nome: "Ana", saldoInicial: 0, dataSaldo: "2026-01-01" }];
    db.lancamentos.push(
      { id: "d1", tipo: "despesa", data: "2026-11-01", desc: "Luz", cents: 10000, catId: "", pessoaId: "pa" },
      { id: "r0", tipo: "receita", data: "2026-11-05", desc: "Pix Ana", cents: 10000, categoria: "", catId: null, pessoaId: "pa", contaId: "cbb" },
    );
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  console.log("MIGRA r0:", await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")).lancamentos.find((l) => l.id === "r0").acerto));
  console.log("BADGE0", await T("[data-view=pessoas]"));
  // importação com Pix da Ana
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.waitForTimeout(150);
  await p.selectOption("#imp-conta", "cbb");
  await p.setInputFiles("#imp-file", dado("extratos/pix-pessoa.ofx"));
  await p.waitForTimeout(500);
  console.log("LINHA", (await T("#imp-preview")).slice(0, 400));
  console.log("SEL", await p.$$eval("#imp-preview tbody tr select", (s) => s.map((x) => x.value).join("|")));
  //padaria ja sugerida
  await p.click("#imp-go");
  await p.waitForTimeout(700);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(200);
  console.log(
    "ANA",
    await p.evaluate(() =>
      JSON.parse(localStorage.getItem("financas-mvp-v2"))
        .lancamentos.filter((l) => l.pessoaId === "pa")
        .map((l) => l.tipo + ":" + l.cents + ":" + (l.acerto || "-"))
        .join(" "),
    ),
  );
  await p.click("[data-view=pessoas]");
  await p.waitForTimeout(200);
  console.log("BADGE1", await T("[data-view=pessoas]"));
  console.log("ALERTA", (await T("#pes-ficha .pes-alerta")).slice(0, 260));
  await p.click('#pes-ficha button:has-text("É algo novo")');
  await p.waitForTimeout(200);
  console.log("FICHA", (await T("#pes-ficha")).slice(0, 520));
  await p.click(".theme-toggle").catch(() => {});
  await p.waitForTimeout(200);
  await p.screenshot({ path: temp("s68.png") });
  console.log("ERRS", errs);
  await b.close();
})();
