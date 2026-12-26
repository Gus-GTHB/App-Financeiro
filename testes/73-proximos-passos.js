const { chromium, APP, dado, temp } = require("./apoio");
const fs = require("fs");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const c = await b.newContext({ viewport: { width: 1300, height: 1500 } });
  const p = await c.newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.setFixedTime(new Date("2026-12-22T12:00:00-03:00"));
  const abre = async (f) => {
    await p.goto(APP);
    await p.evaluate(
      ([d, f]) => {
        const db = JSON.parse(d);
        new Function("db", f)(db);
        localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
      },
      [fs.readFileSync(dado("demo.json"), "utf8"), f],
    );
    await p.reload();
    await p.waitForTimeout(400);
  };
  const itens = () => p.$$eval("#pend-lista .pend-item", (x) => x.map((i) => i.textContent));
  const badge = () => p.textContent("#badge-progress");
  const base = `db.config.virada={2026:{feitos:{}}};db.cartoes=[{id:'k1',nome:'Nubank',vencimento:1,fechaAntes:7}];db.contas=[{id:'c1',nome:'BB',saldoInicial:0,dataSaldo:'2026-01-01',tipo:'corrente'}];`;
  await abre(
    base +
      `const u=db.lancamentos.filter(l=>l.tipo==='despesa');u[0].catId='c-sem-categoria';db.categorias.push({id:'c-sem-categoria',nome:'Sem categoria',tipo:'despesa',grupoId:null});u[1].revisar=true;
 db.pessoas=[{id:'pa',nome:'Ana',saldoInicial:12345,dataSaldo:'2026-01-01'},{id:'pb',nome:'Bia',saldoInicial:-5000,dataSaldo:'2026-01-01'},{id:'pt',nome:'Obra',tipo:'trabalho',saldoInicial:999,dataSaldo:'2026-01-01'}];
 db.importacoes=[{id:'i1',quando:'2026-11-05T10:00:00Z',contaId:'c1',ate:'2026-11-04',de:'2026-10-01',qtd:1}];`,
  );
  let i = await itens();
  i.forEach((x) => console.log("   ", x));
  console.log("   ", await badge());
  ok(
    "sem categoria",
    i.some((x) => /1 despesa\(s\) sem categoria/.test(x)),
  );
  ok(
    "fatura vence dez",
    i.some((x) => /Importar a fatura Nubank/.test(x) && /24\/11\/2026/.test(x)),
  );
  ok(
    "extrato",
    i.some((x) => /extrato BB.*04\/11\/2026/.test(x)),
  );
  ok(
    "revisar",
    i.some((x) => /revisar/.test(x)),
  );
  ok("receber/pagar", i.some((x) => /Receber de Ana/.test(x)) && i.some((x) => /Pagar Bia/.test(x)) && !i.some((x) => /Obra/.test(x)));
  ok(
    "virada",
    i.some((x) => /Virada do ano 2026/.test(x)),
  );
  await p.locator("#pend-lista").scrollIntoViewIfNeeded();
  await p.screenshot({ path: temp("q1.png") });
  const clica = async (t) => {
    await p.click("[data-view=resumo]");
    await p.locator("#pend-lista .pend-item", { hasText: t }).locator("button").click();
    await p.waitForTimeout(200);
  };
  await clica("sem categoria");
  ok("abre classificar", (await p.innerText("#semcat-title")) === "Classificar despesas");
  await p.keyboard.press("Escape");
  await clica("fatura Nubank");
  ok("abre importar fatura", (await p.inputValue("#imp-conta")) === "cartao:k1");
  await p.click("#imp-cancel");
  await clica("extrato BB");
  ok("abre importar extrato", (await p.inputValue("#imp-conta")) === "c1");
  await p.click("#imp-cancel");
  await clica("Pagar Bia");
  ok("abre Bia", /Bia/.test(await p.textContent("#view-pessoas .pes-ficha, #view-pessoas")));
  await clica("revisar");
  ok("abre lançamentos", await p.isVisible("#view-lancamentos"));
  await clica("Virada");
  ok("abre virada", await p.isVisible("#view-virada"));
  await p.locator("#virada-lista .vir-item", { hasText: "Acertos com pessoas" }).locator("button").click();
  await p.waitForTimeout(200);
  ok("virada abre Pessoas", await p.isVisible("#view-pessoas"));
  await p.click("[data-view=resumo]");
  await p.click("#btn-olho");
  ok("olho esconde a lista", (await p.locator("#pend-lista .valor-bolinhas").count()) >= 3);
  await p.click("#btn-olho");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click("#theme-toggle");
  await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector("#badge-progress").scrollIntoView({ block: "start" }));
  await p.screenshot({ path: temp("q2.png") });
  ok("390", await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  await p.setViewportSize({ width: 1300, height: 1500 });
  // importada: some
  await abre(
    base +
      `db.lancamentos.push({id:'x1',tipo:'despesa',cents:100,data:'2026-11-10',catId:db.lancamentos.find(l=>l.tipo==='despesa').catId,desc:'x',pagamento:'credito',cartaoId:'k1',importId:'ofx:1',importLote:'i2'});db.importacoes=[{id:'i2',quando:'2026-12-05T10:00:00Z',cartaoId:'k1',de:'2026-11-10',ate:'2026-11-10'},{id:'i3',quando:'2026-12-05T10:00:00Z',contaId:'c1',de:'2026-11-01',ate:'2026-11-28'}];`,
  );
  i = await itens();
  ok("fatura e extrato importados não aparecem", !i.some((x) => /Importar/.test(x)));
  // à mão, sem importar nunca: não aparece
  await abre(
    base +
      `db.lancamentos.push({id:'x1',tipo:'despesa',cents:100,data:'2026-11-10',catId:db.lancamentos.find(l=>l.tipo==='despesa').catId,desc:'x',pagamento:'credito',cartaoId:'k1'});`,
  );
  ok("à mão não cobra importação", !(await itens()).some((x) => /Importar/.test(x)));
  await p.clock.setFixedTime(new Date("2026-06-10T12:00:00-03:00"));
  await abre("");
  ok("em dia", (await itens()).length === 0 && (await badge()) === "Em dia");
  console.log("   ", await p.textContent("#pend-lista"));
  console.log("ERRS", errs);
  await b.close();
})();
