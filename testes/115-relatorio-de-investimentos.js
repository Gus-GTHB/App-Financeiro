// Relatório Consolidado do Inter (PDF): saldo e carteira dos investimentos, liquidez diária como receita e conferência dos proventos.
// Os números são inventados. No PDF de verdade, parênteses, menos e mais saem como o caractere 0: por isso o leitor de PDF aqui é de mentira.
const { chromium, APP, temp } = require("./apoio");
const Z = "\0";
const RELATORIO = [
  "Relatório Consolidado - Novembro/2026",
  "Patrimônio em 30/11/2026 Aplicações no mês Resgates no mês",
  "R$ 16.300,00 R$ 1.000,00 R$ 500,00",
  "Rentabilidade desde o início " + Z + " 04/01/2021 " + Z,
  `Estratégia No Mês ${Z} R$ ${Z} No Ano ${Z} R$ ${Z} Desde 04/01/2021 ${Z} R$ ${Z}`,
  "Liquidez 98,00 900,00 280,00 600,00 1.000,00 2.500,00",
  "Renda Variável - 48,00 - 100,00 0,00 0,00 0,00 50,00",
  "TOTAL 120,00 - 250,10 280,00 600,00 1.000,00 3.500,00",
  "Posição detalhada",
  "Saldo Anterior Aplicações Resgates Eventos Saldo Bruto",
  "Liquidez",
  "CDB LIQUIDEZ DIARIA 10.000,00 0,00 0,00 0,00 10.098,00 0,98 14,26 44,61 17,20",
  "Sub-total Liquidez 10.000,00 0,00 0,00 0,00 10.098,00 - - - 17,20",
  "Pós-fixado",
  `LCA EXEMPLO CDI ${Z} 23/11/2029 ${Z} Isento 0,00 1.000,00 0,00 0,00 1.020,00 0,28 0,28 0,28 1,86`,
  "FUNDO DE NOME COMPRIDO FIC FIRF",
  `2.500,00 0,00 500,00 0,00 2.050,00 ${Z} 0,47 7,75 90,22 1,43`,
  "CP",
  "Sub-total Pós-fixado 2.500,00 1.000,00 500,00 0,00 3.070,00 - - - 20,03",
  "Relatório Consolidado - Novembro/2026",
  "Renda Variável",
  `ABCD4 3.200,00 0,00 0,00 20,00 3.132,00 ${Z} 1,50 ${Z} 11,38 34,53 1,06`,
  "Sub-total Renda Variável 3.200,00 0,00 0,00 20,00 3.132,00 - - - 14,32",
  "Total 15.700,00 1.000,00 500,00 20,00 16.300,00 0,76 9,28 72,35 100,00",
  "Movimentações no mês",
  "23 de Novembro de 2026",
  "Débito Renda Fixa Lca Exemplo R$ 1.000,00",
  "12 de Novembro de 2026",
  "Crédito Evento B3 * Prov * Dividendos 125 Abcd4 R$ 15,00",
  `Pagamento / rec. Juros Lci Mensal ${Z} R$ 5,00`,
  "4 de Novembro de 2026",
  `Vencimento Renda Fixa Fundo ${Z} R$ 500,00`,
];
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  let linhas = RELATORIO;
  await ctx.route("**/vendor/pdf.min.mjs", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      headers: { "access-control-allow-origin": "*" },
      body: `export const GlobalWorkerOptions = {};
        export const getDocument = ({ data }) => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => ({
          getTextContent: async () => ({ items: JSON.parse(new TextDecoder().decode(data)).map((str, i) => ({ str, transform: [1, 0, 0, 1, 10, 9000 - i * 10] })) }) }) }) });`,
    }),
  );
  const dados = () => p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const res = async () => (await p.innerText("#imp-result")).replace(/\s+/g, " ").trim();
  const preparar = async (contas, lancamentos, transfs) => {
    await p.goto(APP);
    await p.waitForTimeout(300);
    await p.evaluate(([contas, lancamentos, transfs]) => {
      const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
      Object.assign(d, { contas, lancamentos, transfs });
      localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
    }, [contas, lancamentos, transfs]);
    await p.reload();
    await p.waitForTimeout(400);
    await p.click(".nav-tab[data-view=contas]");
  };
  const ler = async (conta) => {
    await p.click("#btn-import-extrato");
    await p.selectOption("#imp-conta", conta);
    await p.setInputFiles("#imp-foto", { name: "relatorio.pdf", mimeType: "application/pdf", buffer: Buffer.from(JSON.stringify(linhas)) });
    await p.waitForFunction(() => !document.querySelector("#imp-foto").disabled && (document.querySelector("#imp-result").textContent || document.querySelector("#imp-foto-status").textContent));
  };
  const fechar = () => p.click("#imp-cancel");
  const confirmar = () => p.locator("#imp-result .btn", { hasText: "Confirmar" }).click();
  const CC = { id: "c", nome: "Banco Inter - Corrente", saldoInicial: 0, dataSaldo: "2026-01-01", tipo: "corrente" };
  const INV = { id: "i", nome: "Investimentos Inter", saldoInicial: 0, dataSaldo: "2026-01-05", tipo: "investimento" };
  const PREV = { id: "v", nome: "Previdência", saldoInicial: 100, dataSaldo: "2026-01-05", tipo: "investimento", prev: { plano: "VGBL" } };
  const PROV = { id: "p1", tipo: "receita", cents: 1500, data: "2026-11-13", contaId: "c", categoria: "Dividendos", desc: "Dividendos ABCD4" };

  // Falta só o juro de 5,00; dividendo, aplicação e vencimento já vieram do OFX.
  await preparar([CC, INV, PREV], [PROV], [
    { id: "t1", origem: "c", destino: "i", cents: 100000, data: "2026-11-23", desc: "LCA" },
    { id: "t2", origem: "i", destino: "c", cents: 50000, data: "2026-11-04", desc: "Vencimento" },
  ]);
  await ler("c");
  console.log("  ", await res());
  await p.screenshot({ path: temp("115-relatorio.png") });
  ok("nada gravado antes de confirmar", (await dados()).lancamentos.length === 1 && !(await dados()).contas[1].valores);
  await confirmar();
  let d = await dados();
  const inv = d.contas.find((c) => c.id === "i"), receita = d.lancamentos.find((l) => l.rendMes);
  console.log("  ", JSON.stringify(inv.valores), JSON.stringify({ ...inv.carteira, itens: inv.carteira.itens.map((x) => [x.g, x.n, x.cents, x.ganho].join(" | ")) }, null, 1));
  ok("liquidez diária vira receita na conta de investimentos", receita.cents === 9800 && receita.data === "2026-11-30" && receita.contaId === "i");
  ok("proventos não são lançados", d.lancamentos.length === 2);
  await fechar();
  const card = async (n) => (await p.locator(".conta-card", { hasText: n }).innerText()).replace(/\s+/g, " ");
  console.log("  ", await card("Investimentos Inter"));
  ok("a receita não soma de novo no valor investido", /R\$ 16\.300,00/.test(await card("Investimentos Inter")) && /Investido: R\$ 16\.300,00/.test(await p.innerText("#contas-total")));
  ok("saldo da conta corrente não muda", /R\$ -?485,00|− R\$ 485,00/.test(await card("Corrente")));
  await p.click('#contas-mes [aria-label="Mês anterior"]');
  ok("ganho no mês do relatório", /Ganho em novembro de 2026, com proventos R\$ 120,00/.test(await card("Investimentos Inter")));

  // O mesmo relatório de novo: nada dobra.
  await ler("i");
  ok("já lançado", /Já lançado/.test(await res()));
  await confirmar();
  d = await dados();
  ok("sem repetir", d.lancamentos.length === 2 && d.contas.find((c) => c.id === "i").valores.length === 2);
  await fechar();

  // Rendimento já lançado à mão em outra conta: vem desmarcado.
  await preparar([CC, INV], [PROV, { id: "r1", tipo: "receita", cents: 9000, data: "2026-11-30", contaId: "c", categoria: "Rendimentos - Liquidez diária", catId: "rc-liquidezdiaria", desc: "" }], []);
  await ler("i");
  ok("avisa e desmarca", /Desmarcado: já há R\$ 90,00/.test(await res()) && !(await p.locator(".rel-op input").nth(1).isChecked()));
  await confirmar();
  ok("só o saldo entrou", (await dados()).lancamentos.length === 2 && (await dados()).contas[1].valores.length === 2);
  await fechar();

  // Soma que não fecha: guarda o saldo, sem a lista de ativos. Sem conta de investimentos: avisa.
  linhas = RELATORIO.filter((l) => !l.startsWith("ABCD4"));
  await preparar([CC, INV], [], []);
  await ler("i");
  ok("soma não fecha: avisa", /não bateu com o total/.test(await res()));
  await confirmar();
  d = await dados();
  ok("sem lista de ativos", d.contas[1].valores.length === 2 && !d.contas[1].carteira);
  await fechar();
  await preparar([CC], [], []);
  await ler("c");
  ok("sem conta de investimentos: pede para escolher", /Escolha em "Para onde" a conta de investimentos/.test(await p.innerText("#imp-foto-status")));
  ok("sem rolagem lateral", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("erros:", errs.length ? errs : "nenhum");
  await b.close();
})();
