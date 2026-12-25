// Cheque depositado que voltou: desconta da receita do depósito e não conta como despesa.
const { chromium, APP, dado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c, x) => console.log(c ? "ok  " : "FAIL", n, c ? "" : x || "");
  // Cada parte usa um navegador limpo; "lancs" recebe [id, tipo, data, valor, descrição, categoria, outros campos].
  const abrir = async (lancs, tela) => {
    const c = await b.newContext({ viewport: tela || { width: 1200, height: 1100 } });
    const p = await c.newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(APP);
    await p.waitForTimeout(400);
    await p.evaluate((ls) => {
      const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
      db.contas = [{ id: "c1", nome: "Banco Exemplo", saldoInicial: 0, dataSaldo: "2026-01-01", tipo: "corrente" }];
      if (!db.categorias.some((x) => x.nome === "Aluguel a Receber"))
        db.categorias.push({ id: "rc-alug", nome: "Aluguel a Receber", tipo: "receita", grupoId: null, budgetDefault: null });
      ls.forEach(([id, tipo, data, cents, desc, cat, mais]) => {
        const k = db.categorias.find((x) => x.nome === cat && x.tipo === tipo);
        db.lancamentos.push({
          id,
          tipo,
          data,
          cents,
          desc,
          catId: k.id,
          budget: null,
          contaId: "c1",
          ...(tipo === "receita" ? { categoria: cat } : {}),
          ...mais,
        });
      });
      localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
    }, lancs);
    await p.reload();
    await p.waitForTimeout(400);
    return p;
  };
  const T = async (p, s) => (await p.innerText(s)).replace(/\s+/g, " ").trim();
  const banco = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const mes = async (p, ym) => {
    await p.fill("#resumo-mes", ym);
    await p.dispatchEvent("#resumo-mes", "change");
    await p.waitForTimeout(120);
    return [await T(p, "#kpi-income"), await T(p, "#kpi-expense"), await T(p, "#kpi-saldo")].join(" | ");
  };
  const D = (id, data, v, mais) => [id, "receita", data, v, "Dep cheque caixa agencia", "Aluguel a Receber", mais];
  const V = (id, data, v, mais) => [id, "despesa", data, v, "Assinatura divergente · Devoluç Cheque Depositado", "Padaria", mais];
  const S = ["s", "receita", "2026-12-05", 500000, "Salário Exemplo", "Salário"];

  const jaLancado = async () => {
    const p = await abrir([
      S,
      D("d", "2026-12-07", 200000),
      V("v", "2026-12-09", 200000),
      ["x", "despesa", "2026-12-10", 200000, "Devolução de roupa", "Padaria"],
    ]);
    ok("antes conta dos dois lados", (await mes(p, "2026-12")) === "R$ 7.000,00 | R$ 4.000,00 | R$ 3.000,00", await mes(p, "2026-12"));
    ok("aviso no Resumo", /^1 cheque devolvido está como despesa \(R\$ 2\.000,00\)/.test(await T(p, "#cheque-aviso")));
    await p.click("#cheque-ver");
    console.log("JANELA", await T(p, "#cheque-lista"));
    await p.click("#cheque-lista button >> nth=0");
    await p.waitForTimeout(150);
    ok("sobra não muda", (await mes(p, "2026-12")) === "R$ 5.000,00 | R$ 2.000,00 | R$ 3.000,00", await mes(p, "2026-12"));
    ok("aviso some", !(await p.isVisible("#cheque-aviso")) && !(await p.isVisible("#dlg-cheque")) && !(await p.isVisible("#semcat-aviso")));
    console.log("BARRA", await T(p, "#mov-bars"), "|", await T(p, "#kpi-income-det"));
    console.log("CATEGORIAS", await T(p, "#income-by-cat"));
    ok("barra listrada", (await p.locator("#mov-bars .volta").count()) === 1 && (await p.locator("#income-by-cat .volta").count()) === 1);
    await p.click("#aviso-desfazer button");
    await p.waitForTimeout(150);
    ok("desfazer volta", (await mes(p, "2026-12")) === "R$ 7.000,00 | R$ 4.000,00 | R$ 3.000,00");
    await p.click("#cheque-ver");
    await p.click("#cheque-lista button >> nth=1");
    await p.waitForTimeout(150);
    await p.reload();
    await p.waitForTimeout(400);
    ok("manter como despesa vale depois de recarregar", !(await p.isVisible("#cheque-aviso")) && (await mes(p, "2026-12")).startsWith("R$ 7.000,00"));
  };
  const outroMes = async () => {
    const lig = { devolucao: { de: "d" }, catId: "c-sem-categoria" };
    const p = await abrir([S, D("d", "2026-11-28", 200000), V("v", "2026-12-02", 200000, lig)]);
    ok(
      "caixa desconta quando voltou",
      (await mes(p, "2026-12")).startsWith("R$ 3.000,00 | R$ 0,00") && (await mes(p, "2026-11")).startsWith("R$ 2.000,00"),
    );
    await mes(p, "2026-12");
    console.log("OUTRO MES", await T(p, "#mov-bars"), "|", await T(p, "#income-by-cat"), "|", await T(p, "#income-by-classe"));
    await p.click("#mode-competencia");
    ok(
      "competência desconta no mês do depósito",
      (await mes(p, "2026-12")).startsWith("R$ 5.000,00") && (await mes(p, "2026-11")).startsWith("R$ 0,00"),
    );
    // sem o depósito, a devolução volta a ser despesa em vez de sumir
    await p.evaluate(() => {
      const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
      d.lancamentos = d.lancamentos.filter((l) => l.id !== "d");
      localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
    });
    await p.reload();
    await p.waitForTimeout(400);
    ok("sem o depósito vira despesa", (await mes(p, "2026-12")).startsWith("R$ 5.000,00 | R$ 2.000,00"));
  };
  const naoLiga = async () => {
    const p = await abrir([
      D("d1", "2026-12-01", 100000, { pessoaId: "pe" }),
      V("v1", "2026-12-03", 100000),
      D("d2", "2026-08-01", 90000),
      V("v2", "2026-12-03", 90000),
      D("d3", "2026-12-08", 80000),
      V("v3", "2026-12-03", 80000),
    ]);
    ok("não sugere depósito de pessoa, antigo ou posterior", !(await p.isVisible("#cheque-aviso")));
  };
  const importar = async () => {
    const p = await abrir([D("d", "2026-11-30", 70000)]);
    await p.click("[data-view=contas]");
    await p.click("#btn-import-extrato");
    await p.waitForTimeout(150);
    await p.selectOption("#imp-conta", "c1");
    await p.setInputFiles("#imp-file", dado("extratos/cheque.ofx"));
    await p.waitForTimeout(400);
    const linhas = await p.$$eval("#imp-preview tbody tr", (rs) =>
      rs.map((r) =>
        [r.querySelector("input.input").value, r.querySelector("select").selectedOptions[0].textContent, r.lastChild.textContent].join(" | "),
      ),
    );
    linhas.forEach((l) => console.log("LINHA", l));
    await p.screenshot({ path: temp("cheque-importar.png") });
    await p
      .locator("#imp-preview tbody tr", { hasText: "R$ 2.000,00" })
      .first()
      .locator("select")
      .first()
      .selectOption({ label: "Aluguel a Receber" });
    await p.click("#imp-go");
    await p.waitForTimeout(500);
    console.log("RESULTADO", await T(p, "#imp-result"));
    const ls = (await banco(p)).lancamentos,
      de = (c) => ls.find((l) => l.tipo === "despesa" && l.cents === c);
    ok("liga ao depósito do arquivo", de(200000).devolucao.de === ls.find((l) => l.tipo === "receita" && l.cents === 200000).id);
    ok("liga ao depósito que já estava no app", de(70000).devolucao.de === "d");
    ok("sem depósito fica como despesa", !de(33300).devolucao && de(33300).catId === "c-sem-categoria" && !de(1200).devolucao);
    await p.click("#imp-cancel");
    await p.click("[data-view=resumo]");
    ok("resumo", (await mes(p, "2026-12")) === "− R$ 700,00 | R$ 390,00 | -R$ 1.090,00", await mes(p, "2026-12"));
  };
  const formulario = async () => {
    const p = await abrir([S, D("d", "2026-12-07", 200000)]);
    await p.click('.nav-tab[data-view="lancamentos"]');
    await p.click("#btn-new-lanc");
    await p.waitForTimeout(80);
    await p.fill("#lanc-valor", "2000,00");
    await p.selectOption("#lanc-conta", "c1");
    await p.fill("#lanc-desc", "Padaria");
    ok("opção não aparece em despesa comum", !(await p.isVisible("#lanc-volta-wrap")));
    await p.fill("#lanc-desc", "Cheque voltou");
    ok("opção aparece quando combina", await p.isVisible("#lanc-volta-wrap"));
    await p.check("#lanc-volta");
    await p.screenshot({ path: temp("cheque-form.png") });
    await p.click("#btn-save-lanc");
    await p.waitForTimeout(300);
    const v = () => banco(p).then((d) => d.lancamentos.find((l) => l.tipo === "despesa"));
    ok("salva ligado ao depósito", (await v()).devolucao.de === "d");
    console.log("LISTA", await T(p, "#lanc-table tbody"));
    await p.locator("#lanc-table tr", { hasText: "Cheque voltou" }).locator("button", { hasText: "Editar" }).click();
    await p.waitForTimeout(80);
    ok("reabre marcado", await p.isChecked("#lanc-volta"));
    await p.uncheck("#lanc-volta");
    await p.selectOption("#lanc-cat", { label: "Padaria" });
    await p.click("#btn-save-lanc");
    await p.waitForTimeout(300);
    ok("desmarcar vira despesa comum", !(await v()).devolucao);
    await p.click("[data-view=resumo]");
    ok("resumo depois de desmarcar", (await mes(p, "2026-12")).startsWith("R$ 7.000,00 | R$ 2.000,00"));
  };
  const painel = async () => {
    const lig = { devolucao: { de: "d" }, catId: "c-sem-categoria" };
    const p = await abrir([S, D("d", "2026-12-07", 200000), V("v", "2026-12-09", 200000, lig)], { width: 390, height: 844 });
    ok("cabe no celular", (await p.evaluate(() => document.documentElement.scrollWidth)) <= 390);
    await p.click("[data-view=contas]");
    await p.selectOption("#fat-cartao", "conta:c1");
    await p.fill("#fat-mes", "2026-12");
    await p.dispatchEvent("#fat-mes", "change");
    await p.waitForTimeout(150);
    const sel = p.locator('#fat-tabela tr:has(input[value*="Devolu"]) select, #fat-tabela tr').locator("select");
    const vals = await sel.evaluateAll((ss) => ss.map((s) => s.selectedOptions[0].textContent));
    console.log("PAINEL", vals.join(" | "));
    const alvo = p.locator("#fat-tabela select", { has: p.locator('option[value="volta:"]') });
    await alvo.selectOption({ label: "Padaria" });
    await p.click("#fat-salvar");
    await p.waitForTimeout(250);
    ok("trocar a categoria no extrato desfaz a ligação", !(await banco(p)).lancamentos.find((l) => l.id === "v").devolucao);
  };
  for (const f of [jaLancado, outroMes, naoLiga, importar, formulario, painel]) await f().catch((e) => ok(f.name, false, e.message.slice(0, 400)));
  console.log("ERRS", errs);
  await b.close();
})();
