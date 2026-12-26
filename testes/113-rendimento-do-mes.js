// Rendimento da aplicação automática: saldo do banco − saldo do app vira receita, e os meses antigos entram na lista "Mês a mês".
const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(5000);
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const dados = () => p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const rends = async () => (await dados()).lancamentos.filter((l) => l.rendMes).map((l) => `${l.data} ${l.cents} ${l.categoria}`).sort();
  const res = async () => (await p.innerText("#rm-res")).replace(/\s+/g, " ");
  const abrir = async (conta) => {
    await p.locator(".conta-card", { hasText: conta }).locator(".btn", { hasText: "Rendimento do mês" }).click();
    await p.waitForTimeout(80);
  };
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    d.contas = [
      { id: "a", nome: "Conta A", saldoInicial: 1000000, dataSaldo: "2026-11-01" },
      { id: "z", nome: "Conta Zerada", saldoInicial: 0, dataSaldo: "2026-12-19" },
      { id: "t", nome: "Trabalho", saldoInicial: 0, dataSaldo: "2026-09-01", foraTotais: true },
      { id: "i", nome: "Fundo", saldoInicial: 0, dataSaldo: "2026-09-01", tipo: "investimento" },
    ];
    d.lancamentos = [{ id: "x1", data: "2026-11-16", tipo: "despesa", cents: 100000, contaId: "a", desc: "x1", catId: d.categorias.find((c) => c.tipo === "despesa").id, pagamento: "pix" }];
    localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click(".nav-tab[data-view=contas]");
  ok("só nas contas bancárias dos totais", (await p.locator(".conta-card .btn", { hasText: "Rendimento do mês" }).count()) === 2);

  // Novembro fechado: 9.000,00 no app, 9.085,00 no banco (parte na conta, parte aplicada).
  await p.click('#contas-mes [aria-label="Mês anterior"]');
  await abrir("Conta A");
  ok("abre no mês da tela", (await p.innerText("#rm-saldo-lab")) === "Saldo no banco em 30/11/2026");
  await p.fill("#rm-saldo", "85,00");
  await p.fill("#rm-aplic", "9.000,00");
  console.log("  ", await res());
  await p.screenshot({ path: temp("113-calc.png") });
  await p.click("#rm-ok");
  console.log("  ", await rends());
  ok("aparece na conta", /Rendimento em novembro de 2026\s*R\$ 85,00/.test(await p.locator(".conta-card", { hasText: "Conta A" }).innerText()));

  // De novo no mesmo mês: atualiza, não duplica.
  await abrir("Conta A");
  await p.fill("#rm-saldo", "9.085,00");
  ok("mesmo saldo: já lançado", /já está lançado/.test(await res()) && (await p.isDisabled("#rm-ok")));
  await p.fill("#rm-saldo", "9.090,00");
  console.log("  ", await res());
  await p.click("#rm-ok");
  ok("continua um só lançamento", (await rends()).join() === "2026-11-30 9000 Rendimentos - Liquidez diária");

  // Dezembro em andamento; app com dinheiro a mais; valor inválido.
  await p.click('#contas-mes [aria-label="Próximo mês"]');
  await abrir("Conta A");
  ok("mês futuro não abre", await p.isDisabled("#rm-prox"));
  await p.fill("#rm-saldo", "9.150,00");
  console.log("  ", await res());
  await p.fill("#rm-saldo", "9.000,00");
  console.log("  ", await res());
  ok("app a mais não vira rendimento", await p.isDisabled("#rm-ok"));
  await p.fill("#rm-saldo", "abc");
  ok("valor inválido", /inválido/.test(await p.innerText("#err-rm")) && (await p.isDisabled("#rm-ok")));
  await p.click("#dlg-rendmes [data-dialog-close]");

  // Conta que começou zerada: a diferença é o saldo inteiro, não rendimento.
  await abrir("Conta Zerada");
  await p.fill("#rm-saldo", "5.000,00");
  console.log("  ", await res());
  await p.screenshot({ path: temp("113-grande.png") });
  ok("diferença alta avisa", (await p.innerText("#rm-ok")) === "Lançar mesmo assim");
  await p.click("#rm-partida");
  const z = (await dados()).contas.find((c) => c.id === "z");
  ok("saldo de partida", z.saldoInicial === 500000 && z.dataSaldo === "2026-12-25" && (await rends()).length === 1);
  await p.click("#aviso-desfazer .btn");
  ok("dá para desfazer", (await dados()).contas.find((c) => c.id === "z").saldoInicial === 0);

  // Meses antigos, de uma vez, em dois anos.
  await abrir("Conta A");
  await p.click("[data-rm=meses]");
  ok("novembro já preenchido", (await p.inputValue("#rm-2026-11")) === "90,00");
  await p.fill("#rm-2026-09", "71,20");
  await p.fill("#rm-2026-10", "1.080,55");
  await p.click("#rm-ano-ant");
  await p.fill("#rm-2025-12", "x");
  await p.click("#rm-ano-prox");
  ok("troca de ano guarda o digitado", (await p.inputValue("#rm-2026-09")) === "71,20");
  console.log("  ", (await p.innerText("#rm-total")).trim());
  await p.screenshot({ path: temp("113-meses.png") });
  await p.click("#rm-ok");
  ok("erro mostra o mês", /inválido/.test(await p.locator(".rm-mes", { hasText: "dezembro" }).innerText()) && (await rends()).length === 1);
  await p.fill("#rm-2025-12", "50");
  await p.click("#rm-ok");
  console.log("  ", await rends());
  const card = async () => (await p.locator(".conta-card", { hasText: "Conta A" }).locator(".saldo").first().innerText()).trim();
  ok("mês antes do saldo inicial não muda o saldo", (await card()) === "R$ 9.090,00");

  // Resumo: soma na receita do mês e na categoria.
  await p.click(".nav-tab[data-view=resumo]");
  await p.fill("#resumo-mes", "2026-10");
  await p.waitForTimeout(150);
  ok("receita no Resumo", /Rendimentos - Liquidez diária[\s\S]*1\.080,55/.test(await p.innerText("#view-resumo")));

  // Apagar o valor tira o lançamento.
  await p.click(".nav-tab[data-view=contas]");
  await abrir("Conta A");
  await p.click("[data-rm=meses]");
  await p.fill("#rm-2026-10", "");
  await p.click("#rm-ok");
  ok("apagar tira só aquele", (await rends()).length === 3);

  // Categoria criada pela pessoa é aproveitada, e lançamento dela no mês conta.
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    d.lancamentos = [{ id: "m1", tipo: "receita", cents: 3000, data: "2026-11-28", categoria: "Rendimento - Liquidez diária", catId: "minha", desc: "meu", contaId: "a", budget: null }];
    d.categorias = d.categorias.filter((c) => c.id !== "rc-liquidezdiaria").concat({ id: "minha", nome: "Rendimento - Liquidez diária", tipo: "receita", grupoId: null, budgetDefault: null });
    delete d.config.catRend;
    localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click(".nav-tab[data-view=contas]");
  await p.click('#contas-mes [aria-label="Mês anterior"]');
  await abrir("Conta A");
  await p.fill("#rm-saldo", "10.040,00");
  console.log("  ", await res());
  await p.click("#rm-ok");
  const d = await dados();
  ok("atualiza o lançamento dela, sem categoria repetida", d.lancamentos.length === 1 && d.lancamentos[0].cents === 4000 && d.lancamentos[0].data === "2026-11-28" && d.categorias.filter((c) => /liquidez/i.test(c.nome)).length === 1);

  // Virada do ano: atalho leva o saldo já informado.
  await p.click(".nav-tab[data-view=virada]");
  const item = p.locator(".vir-item", { hasText: "Conta A" });
  await item.locator("input.input").fill("10.090,00");
  await item.locator("input.input").blur();
  await p.locator(".vir-item", { hasText: "Conta A" }).locator(".btn", { hasText: "Calcular rendimento" }).click();
  ok("virada leva o saldo", (await p.inputValue("#rm-saldo")) === "10090,00" && /Diferença\s*R\$ 50,00/.test(await res()));
  ok("sem rolagem lateral", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("erros:", errs.length ? errs : "nenhum");
  await b.close();
})();
