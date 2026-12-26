// Extrato de investimentos (PDF, texto ou foto): o rendimento líquido do resumo do mês vira receita, somando os fundos.
const { chromium, APP, temp } = require("./apoio");
const resumo = (produto, bruto, ir, iof, liq, saldo) => [
  `${produto} - CNPJ: 00.000.000/0001-00`,
  "Data Histórico Valor Valor IR Valor IOF Quantidade cotas",
  "31/10/2026 SALDO ANTERIOR 5.000,00 1.000,000000",
  "03/11/2026 RESGATE 788,28 0,00 0,00",
  "30/11/2026 SALDO ATUAL " + saldo + " 900,000000",
  "Resumo do mês",
  "SALDO ANTERIOR 5.000,00",
  "APLICAÇÕES (+) 1.000,00",
  "RESGATES (-) 788,28",
  `RENDIMENTO BRUTO (+) ${bruto}`,
  `IMPOSTO DE RENDA (-) ${ir}`,
  `IOF (-) ${iof}`,
  ...(liq ? [`RENDIMENTO LÍQUIDO ${liq}`] : []),
  `SALDO ATUAL = ${saldo}`,
];
const DOIS = ["Extrato de Investimentos", "Mês/ano referência NOVEMBRO/2026", ...resumo("BB RF FUNDO EXEMPLO", "60,00", "10,00", "0,50", "49,50", "5.261,22"), ...resumo("BB RENDE FÁCIL EXEMPLO", "12,00", "2,00", "1,00", "", "300,00")];
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const pdf = async (linhas) => {
    const q = await b.newPage();
    await q.setContent("<meta charset=utf-8>" + linhas.map((l) => `<div style="font:11px Arial">${l}</div>`).join(""));
    const buffer = await q.pdf();
    await q.close();
    return { name: "extrato.pdf", mimeType: "application/pdf", buffer };
  };
  const nova = async (resposta) => {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => errs.push(e.message));
    if (resposta)
      await p.addInitScript((resposta) => {
        const s = async () => ({ text: "" });
        s.limits = async () => ({ maxPromptBytes: 262144, images: { maxCount: 2, maxInputBytes: 5e6, mediaTypes: ["image/png"] } });
        s.json = async (prompt) => ((window.__prompt = prompt), resposta);
        window.claude = { use: async (n) => (n === "sample" ? s : null) };
      }, resposta);
    await p.goto(APP);
    await p.waitForTimeout(400);
    await p.evaluate(() => {
      const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
      d.contas = [{ id: "a", nome: "BB", saldoInicial: 0, dataSaldo: "2026-12-19" }];
      localStorage.setItem("financas-mvp-v2", JSON.stringify(d));
    });
    await p.reload();
    await p.waitForTimeout(400);
    await p.click(".nav-tab[data-view=contas]");
    await p.locator(".conta-card .btn", { hasText: "Rendimento do mês" }).click();
    await p.click("#rm-extrato");
    return p;
  };
  const lancs = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")).lancamentos.map((l) => `${l.data} ${l.tipo} ${l.cents} ${l.categoria}`));
  const res = async (p) => (await p.innerText("#imp-result")).replace(/\s+/g, " ").trim();
  const ler = async (p, arquivo) => {
    await p.setInputFiles("#imp-foto", arquivo);
    await p.waitForFunction(() => !document.querySelector("#imp-foto").disabled && (document.querySelector("#imp-result").textContent || document.querySelector("#imp-foto-status").textContent));
  };
  const lancar = (p) => p.locator("#imp-result .btn", { hasText: "Lançar rendimento" }).click();

  // PDF, sem o Claude: dois fundos no mesmo arquivo (um sem a linha de líquido).
  let p = await nova();
  ok("o atalho já escolhe a conta", (await p.inputValue("#imp-conta")) === "a");
  await ler(p, await pdf(DOIS));
  console.log("  ", await res(p));
  await p.screenshot({ path: temp("114-pdf.png") });
  ok("nada gravado antes de confirmar", (await lancs(p)).length === 0);
  await lancar(p);
  console.log("  ", await lancs(p));
  await ler(p, await pdf(DOIS));
  ok("mesmo extrato de novo não conta duas vezes", /já lançado/.test(await res(p)) && (await p.locator("#imp-result .btn").count()) === 0);
  // Outro fundo do mesmo mês, em outro arquivo: soma.
  await ler(p, await pdf(["Mês/ano referência NOVEMBRO/2026", ...resumo("BB RF OUTRO FUNDO", "5,00", "0,00", "0,00", "5,00", "80,00")]));
  console.log("  ", await res(p));
  await lancar(p);
  ok("soma no mesmo lançamento", (await lancs(p)).join() === "2026-11-30 receita 6350 Rendimentos - Liquidez diária");

  // Texto colado, com o valor na linha de baixo; mês com perda não vira receita.
  await p.click("#imp-colar-box summary");
  await p.fill("#imp-texto", "Mês/ano referência OUTUBRO/2026\nBB RF FUNDO EXEMPLO - CNPJ: 0\nRENDIMENTO LÍQUIDO\n33,10\nMês/ano referência SETEMBRO/2026\nBB RF FUNDO EXEMPLO - CNPJ: 0\nRENDIMENTO LÍQUIDO\n-4,00");
  await p.click("#imp-ler");
  console.log("  ", await res(p));
  await lancar(p);
  ok("só outubro entrou", (await lancs(p)).length === 2);
  // Texto de extrato comum segue o caminho de sempre.
  await p.fill("#imp-texto", "03/12/2026\nPix enviado Mercado\nR$ -45,90");
  await p.click("#imp-ler");
  ok("extrato comum continua igual", (await p.locator("#imp-preview tbody tr").count()) === 1);
  await p.close();

  // Foto, lida pelo Claude: usa os rendimentos conferidos e ignora o que não faz sentido.
  p = await nova({ banco: "Banco do Brasil", saldo: null, movimentos: [], rendimentos: [{ mes: "2026-11", produto: "BB Rende Fácil", valor: 21.37, saldo: 4779 }, { mes: "2026-13", produto: "x", valor: 1 }, { mes: "2027-05", produto: "futuro", valor: 9 }, { mes: "2026-11", produto: "y", valor: "9" }] });
  await ler(p, { name: "f.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgo=", "base64") });
  console.log("  ", await res(p));
  await lancar(p);
  ok("foto vira receita", (await lancs(p)).join() === "2026-11-30 receita 2137 Rendimentos - Liquidez diária");
  ok("o pedido ao Claude fala do rendimento", await p.evaluate(() => /rendimentos: só se o documento for um extrato de INVESTIMENTOS/.test(window.__prompt)));
  console.log("erros:", errs.length ? errs : "nenhum");
  await b.close();
})();
