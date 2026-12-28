// Vários relatórios de investimentos numa importação só. Números inventados e leitor de PDF de mentira, como no 115.
const { chromium, APP, temp } = require("./apoio");
const fmt = (c) => (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
const MES = { "08": ["Agosto", 31], "09": ["Setembro", 30], 10: ["Outubro", 31], 11: ["Novembro", 30] };
// Um CDB e uma ação; o CDB rende "liq" centavos no mês.
const relatorio = (ym, ant, liq, provento, furo = 0) => {
  const [ano, m] = ym.split("-"), [nome, dia] = MES[m], cdb = ant + liq;
  return [
    `Relatório Consolidado - ${nome}/${ano}`, `Patrimônio em ${dia}/${m}/${ano} Aplicações no mês Resgates no mês`,
    `Liquidez ${Array(6).fill(fmt(liq)).join(" ")}`, `TOTAL ${Array(6).fill(fmt(liq + provento)).join(" ")}`, "Posição detalhada",
    `CDB LIQUIDEZ DIARIA ${fmt(ant)} 0,00 0,00 0,00 ${fmt(cdb)} 0,98 14,26 44,61 50,00`, `Sub-total Liquidez ${fmt(ant)} 0,00 0,00 0,00 ${fmt(cdb + furo)} - - - 50,00`,
    `ABCD4 1.000,00 0,00 0,00 ${fmt(provento)} 1.000,00 0,50 1,00 2,00 50,00`, `Sub-total Renda Variável 1.000,00 0,00 0,00 ${fmt(provento)} 1.000,00 - - - 50,00`,
    `Total ${fmt(ant + 100000)} 0,00 0,00 ${fmt(provento)} ${fmt(cdb + 100000)} 0,76 9,28 72,35 100,00`,
    "Movimentações no mês", `12 de ${nome} de ${ano}`, `Crédito Evento B3 * Prov * Dividendos 125 Abcd4 R$ ${fmt(provento)}`,
  ];
};
(async () => {
  const b = await chromium.launch(), errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await ctx.route("**/vendor/pdf.min.mjs", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      headers: { "access-control-allow-origin": "*" },
      body: `export const GlobalWorkerOptions = {};
        export const getDocument = ({ data }) => ({ promise: (async () => { const l = JSON.parse(new TextDecoder().decode(data)); return { numPages: 1, getPage: async () => ({
          getTextContent: async () => ({ items: l.map((str, i) => ({ str, transform: [1, 0, 0, 1, 10, 9000 - i * 10] })) }) }) }; })() });`,
    }),
  );
  const dados = () => p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const res = async () => (await p.innerText("#imp-result")).replace(/\s+/g, " ").trim();
  const status = () => p.innerText("#imp-foto-status");
  await p.goto(APP);
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    const receita = (id, data, cents) => ({ id, tipo: "receita", cents, data, contaId: "c", categoria: "Dividendos", desc: "Dividendos ABCD4" });
    Object.assign(d, {
      contas: [{ id: "c", nome: "Corrente", saldoInicial: 0, dataSaldo: "2026-01-01", tipo: "corrente" }, { id: "i", nome: "Investimentos Inter", saldoInicial: 0, dataSaldo: "2026-01-05", tipo: "investimento" }],
      transfs: [], lancamentos: [receita("p1", "2026-10-12", 1500), receita("p2", "2026-11-12", 1600), receita("p3", "2026-09-20", 7700)],
    });
    localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click(".nav-tab[data-view=investimentos]");
  await p.click("#btn-inv-importar");
  const ler = async (arqs) => {
    await p.setInputFiles("#imp-foto", arqs.map(([name, l]) => ({ name, mimeType: "application/pdf", buffer: Buffer.from(typeof l === "string" ? l : JSON.stringify(l)) })));
    await p.waitForFunction(() => !document.querySelector("#imp-foto").disabled && (document.querySelector("#imp-result").textContent || document.querySelector("#imp-foto-status").textContent));
  };
  const confirmar = () => p.locator("#imp-result .btn", { hasText: "Confirmar" }).click();
  const NOV = relatorio("2026-11", 1030000, 10300, 1600), OUT = relatorio("2026-10", 1020000, 10000, 1500), SET = relatorio("2026-09", 1010000, 10000, 1400), AGO = relatorio("2026-08", 1000000, 10000, 1300);

  // Fora de ordem, com um extrato comum e um arquivo quebrado no meio.
  await ler([["nov.pdf", NOV], ["extrato.pdf", ["Extrato de conta corrente", "Saldo anterior 10,00"]], ["ago.pdf", AGO], ["quebrado.pdf", "x"], ["out.pdf", OUT], ["set.pdf", SET]]);
  const t = await res();
  console.log("  ", t);
  await p.screenshot({ path: temp("119-varios.png") });
  ok("meses em ordem", /4 relatório.*Agosto.*Setembro.*Outubro.*Novembro/.test(t));
  ok("o que não é relatório fica de fora, com o nome", /extrato\.pdf, quebrado\.pdf/.test(t));
  ok("mês sem lançamentos no app não vira receita", /liquidez diária em 3 mês\(es\) R\$ 303,00/.test(t) && /Em 1 mês\(es\) sem outros lançamentos/.test(t));
  ok("nada gravado antes de confirmar", (await dados()).lancamentos.length === 3 && !(await dados()).contas[1].relatorios);
  await p.locator("#imp-result .rel-op", { hasText: "Setembro" }).locator("input").uncheck();
  await confirmar();
  let d = await dados(), inv = d.contas[1];
  ok("só os meses marcados entram", inv.relatorios.map((r) => r.data).sort().join() === "2026-08-31,2026-10-31,2026-11-30");
  ok("a carteira atual é a do mais novo", inv.carteira.data === "2026-11-30");
  ok("rendimento só nos meses marcados e já usados", d.lancamentos.filter((l) => l.rendMes).map((l) => l.rendMes + ":" + l.cents).sort().join() === "2026-10:10000,2026-11:10300");
  ok("provento só do relatório não vira receita", d.lancamentos.length === 5);

  // Tudo de novo, com o mês que faltava: nada dobra. Um relatório com soma errada entra só com o saldo.
  await ler([["set.pdf", SET], ["nov.pdf", NOV], ["nov (1).pdf", NOV], ["out.pdf", OUT], ["ago.pdf", relatorio("2026-08", 1000000, 10000, 1300, 500)]]);
  const t2 = await res();
  ok("o repetido conta uma vez e avisa", /4 relatório/.test(t2) && (t2.match(/Já importado/g) || []).length === 3 && /entra só o saldo/.test(t2));
  await confirmar();
  d = await dados(); inv = d.contas[1];
  ok("sem repetir", inv.relatorios.length === 4 && d.lancamentos.filter((l) => l.rendMes).length === 3 && new Set(inv.valores.map((v) => v.data)).size === inv.valores.length);
  ok("o saldo informado de setembro tem o ganho do mês", inv.valores.find((v) => v.data === "2026-09-30").ganho === 11400);

  await ler([["a.pdf", ["Extrato"]], ["b.pdf", ["Extrato"]]]);
  ok("nenhum relatório: explica", /Nenhum destes PDFs/.test(await status()));
  await p.selectOption("#imp-conta", "c");
  await ler([["nov.pdf", NOV], ["out.pdf", OUT]]);
  ok("com a corrente escolhida, acha a conta de investimentos", /Investimentos Inter/.test(await res()));
  await p.click("#imp-cancel");
  ok("a ficha mostra os quatro meses", (await p.locator(".inv-ficha, #inv-ficha").innerText()).match(/\b(ago|set|out|nov)\b/g).length === 4);
  ok("sem rolagem lateral", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("erros:", errs.length ? errs : "nenhum");
  await b.close();
})();
