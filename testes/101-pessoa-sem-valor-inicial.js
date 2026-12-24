// Pessoa cadastrada só com o nome, a partir da fatura: o saldo sai do que ela pegou e do que devolveu.
const { chromium, APP, dado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1400 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const banco = () => p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const lista = async () => {
    await p.click('.nav-tab[data-view="pessoas"]');
    await p.waitForTimeout(150);
    return (await p.innerText("#view-pessoas")).replace(/\s+/g, " ");
  };
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    db.cartoes = [{ id: "cnu", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
    db.contas = [{ id: "cc1", nome: "BB", saldoInicial: 0, dataSaldo: "2026-01-01" }];
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);

  // fatura: a compra de R$ 100,00 é dela, e ela ainda não está cadastrada
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.waitForTimeout(150);
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  await p.setInputFiles("#imp-file", dado("faturas/pessoas-a.ofx"));
  await p.waitForTimeout(400);
  const linha = p.locator("#imp-preview tbody tr", { hasText: "R$ 100,00" });
  await linha.locator(".pc-btn").click();
  await p.waitForTimeout(80);
  ok("começa sem pedir valor", !(await p.isVisible("#pessoa-valor")));
  await p.fill("#pessoa-nome", "Bia");
  await p.selectOption("#pessoa-situacao", "receber");
  await p.screenshot({ path: temp("pessoa.png") });
  await p.fill("#pessoa-valor", "abc");
  await p.click("#form-pessoa [type=submit]");
  ok("valor inválido ainda avisa", /inválido/.test(await p.textContent("#err-pessoa-valor")));
  await p.fill("#pessoa-valor", "");
  await p.click("#form-pessoa [type=submit]");
  await p.waitForTimeout(200);
  let d = await banco();
  ok("salva só com o nome, saldo inicial zero", d.pessoas.length === 1 && d.pessoas[0].saldoInicial === 0);
  await linha.locator(".pc-seg button", { hasText: "Tudo" }).click();
  await p.click("#imp-go");
  await p.waitForTimeout(500);
  await p.click("#imp-cancel");
  ok("ela deve só o que está na fatura", /Bia te deve R\$ 100,00/.test(await lista()));

  // devolveu depois
  await p.click('.nav-tab[data-view="lancamentos"]');
  await p.click("#btn-new-rec");
  await p.waitForTimeout(80);
  await p.fill("#rec-valor", "100,00");
  await p.fill("#rec-desc", "Pix Bia");
  await p.check("#rec-pes-on");
  await p.selectOption("#rec-pes", d.pessoas[0].id);
  await p.click("#form-rec button[type=submit]:not(#btn-save-rec-outra)");
  await p.waitForTimeout(300);
  d = await banco();
  ok(
    "recebimento salvo",
    d.lancamentos.some((l) => l.tipo === "receita" && l.pessoaId === d.pessoas[0].id),
  );
  const fim = await lista();
  console.log("FIM", fim.slice(0, 500));
  ok("saldo zerado", !/te deve R\$ [1-9]|Você deve a Bia/.test(fim) && /Bia/.test(fim));
  console.log("ERRS", errs);
  await b.close();
})();
