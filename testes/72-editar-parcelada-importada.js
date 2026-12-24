const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const ini = async () => {
    const p = await (await b.newContext({ viewport: { width: 1300, height: 1500 } })).newPage();
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(APP);
    await p.waitForTimeout(300);
    await p.evaluate(() => {
      const d = JSON.parse(localStorage["financas-mvp-v2"]);
      d.cartoes = [{ id: "k1", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
      d.pessoas = [{ id: "pa", nome: "Ana", saldoInicial: 0, dataSaldo: "2026-01-01" }];
      d.lancamentos.push({
        id: "mao",
        tipo: "despesa",
        cents: 1000,
        data: "2026-11-10",
        catId: d.categorias.find((c) => c.nome === "Aluguel").id,
        desc: "A mao",
        pagamento: "pix",
      });
      localStorage["financas-mvp-v2"] = JSON.stringify(d);
    });
    await p.reload();
    await p.waitForTimeout(300);
    await imp(p, dado("faturas/fat1.ofx"));
    return p;
  };
  const imp = async (p, f) => {
    await p.click("[data-view=contas]");
    await p.click("#btn-import-extrato");
    await p.selectOption("#imp-conta", "cartao:k1");
    await p.setInputFiles("#imp-file", f);
    await p.waitForTimeout(300);
    if (await p.$eval("#imp-go", (g) => !g.disabled)) await p.click("#imp-go");
    await p.waitForTimeout(250);
    await p.click("#imp-cancel");
    await p.waitForTimeout(100);
  };
  const L = (p) => p.evaluate(() => JSON.parse(localStorage["financas-mvp-v2"]).lancamentos);
  const G = async (p, re) =>
    (await L(p)).filter((l) => l.parcela && re.test(l.desc)).sort((a, b) => a.parcela.n - b.parcela.n || (a.pessoaId ? 1 : -1));
  const editar = async (p, re, fn) => {
    const g = await G(p, re);
    await p.click("[data-view=lancamentos]");
    await p.fill("#filtro-mes", g[0].data.slice(0, 7));
    await p.dispatchEvent("#filtro-mes", "input");
    await p.waitForTimeout(100);
    await p.locator("#lanc-table tr", { hasText: g[0].desc }).first().locator('button:has-text("Editar")').click();
    await p.waitForTimeout(150);
    await fn(p);
    await p.click("#form-lanc button[type=submit]:not(#btn-save-lanc-outra)");
    await p.waitForTimeout(200);
  };
  const desfazer = async (p) => {
    await p.click("[data-view=contas]");
    await p.click('#imp-hist button:has-text("Desfazer")');
    await p.waitForTimeout(150);
    await p.click("#confirm-ok");
    await p.waitForTimeout(250);
    return (await L(p)).map((l) => l.id);
  };
  const curso = /Curso/,
    roupa = /Loja Roupa/;
  const chave = (l) => [l.id, l.parcela.n, l.data, l.cents, l.importId || "", l.importLote].join();
  // 1. trocar a categoria/descrição só: datas, valores e vínculos iguais
  let p = await ini();
  let a = await G(p, curso);
  console.log("    curso", a.length, "de", a[0].parcela.n, "a", a[a.length - 1].parcela.n, "importId", a.filter((x) => x.importId).length);
  await editar(p, curso, async (p) => {
    console.log("    nota:", await p.textContent("#lanc-group-note"));
    await p.fill("#lanc-desc", "Curso Exemplo B");
  });
  let d = await G(p, curso);
  ok(
    "mudou a descrição",
    d.every((x) => x.desc === "Curso Exemplo B"),
  );
  ok("mesmas parcelas, datas, valores e vínculo", JSON.stringify(a.map(chave)) === JSON.stringify(d.map(chave)));
  ok("Desfazer remove a compra editada", JSON.stringify(await desfazer(p)) === '["mao"]');
  // 2. valor, número de parcelas (mais) e reimportação
  p = await ini();
  a = await G(p, roupa);
  await editar(p, roupa, async (p) => {
    await p.fill("#lanc-parc-total", "600,00");
    await p.selectOption("#lanc-parc-n", "6");
  });
  d = await G(p, roupa);
  ok("6 parcelas de 100", d.length === 6 && d.every((x) => x.cents === 10000 && x.importLote === a[0].importLote) && d[0].importId === a[0].importId);
  const n0 = (await L(p)).length;
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", "cartao:k1");
  await p.setInputFiles("#imp-file", dado("faturas/fat1.ofx"));
  await p.waitForTimeout(300);
  const st = await p.$$eval("#imp-preview tbody tr", (t) => t.map((r) => r.lastChild.textContent));
  console.log("    reimportar:", st.join(" / "));
  ok("reimportar reconhece tudo", !st.includes("Nova"));
  await p.click("#imp-cancel");
  ok("Desfazer com 6", JSON.stringify(await desfazer(p)) === '["mao"]');
  // 3. menos parcelas que a primeira: recusa / diminuir
  p = await ini();
  await editar(p, curso, async (p) => {
    await p.selectOption("#lanc-parc-n", "8");
  });
  d = await G(p, curso);
  ok("diminuiu para 8, começa na 2", d.length === 7 && d[0].parcela.n === 2 && d[6].parcela.n === 8);
  ok("Desfazer com 8", (await desfazer(p)).length === 1);
  // 4. dividir com Ana e depois editar de novo
  p = await ini();
  a = await G(p, curso);
  await editar(p, curso, async (p) => {
    await p.check("#lanc-pes-on");
    await p.click('[data-parte=metade], #lanc-pes-fs button:has-text("Metade")');
  });
  d = await G(p, curso);
  const dela = d.filter((x) => x.pessoaId),
    meu = d.filter((x) => !x.pessoaId);
  ok(
    "dividiu em pares",
    dela.length === a.length &&
      meu.length === a.length &&
      dela.every((x) => !x.importId && x.importLote) &&
      meu.reduce((s, x) => s + x.cents, 0) + dela.reduce((s, x) => s + x.cents, 0) === a.reduce((s, x) => s + x.cents, 0),
  );
  await editar(p, curso, async (p) => {
    await p.fill("#lanc-desc", "Curso Exemplo C");
  });
  let e = await G(p, curso);
  ok("editar de novo não duplica", JSON.stringify(e.map(chave)) === JSON.stringify(d.map(chave)));
  ok("Desfazer com divisão", JSON.stringify(await desfazer(p)) === '["mao"]');
  // 5. fatura seguinte depois de editar reconhece a parcela
  p = await ini();
  await editar(p, curso, async (p) => {
    await p.fill("#lanc-desc", "Curso Exemplo");
  });
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", "cartao:k1");
  await p.setInputFiles("#imp-file", dado("faturas/fat2.ofx"));
  await p.waitForTimeout(300);
  console.log(
    "    fatura seguinte:",
    (await p.$$eval("#imp-preview tbody tr", (t) => t.map((r) => r.children[2].querySelector("input").value + "=" + r.lastChild.textContent))).join(
      " / ",
    ),
  );
  console.log("ERRS", errs);
  await b.close();
})();
