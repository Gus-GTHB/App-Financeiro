// Preço de mercado na aba Investimentos: vem do banco do Artifact (indices/precos), gravado pela tarefa agendada.
// Os ativos, os valores e os preços são inventados.
const { chromium, APP, lerDado, temp } = require("./apoio");
const px = (preco, ref, mais) => Object.assign({ preco, ref, em: "2026-12-23", fonte: "Fonte X" }, mais);
const BOM = {
  atualizadoEm: "2026-12-24T12:00:00Z", relatorio: "2026-11-30",
  ativos: {
    IJKL4: px(15, 14.3413),                                                   // 215120 ÷ 14,3413 = 150 inteiro
    MNOP11: px(100, 95.2),                                                    // relatório 1% abaixo do preço: vale a quantidade do provento (100)
    UVWX11: px(90, 100.194, { virou: "QRST11", fator: 0.5 }),                 // 30 cotas, fundo incorporado
    ABCD4: px(5, 21.31604),                                                   // caiu mais de 40%: parece desdobramento
    "Tesouro Selic 2031": px(202, 200),                                       // sem quantidade: acompanha a variação (+1%)
    EFGH3: { preco: "<b>1</b>", ref: 1, em: "2026-12-23" },                   // estragado
  },
};
(async () => {
  const b = await chromium.launch(), errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const abrir = async (precos, viewport = { width: 390, height: 844 }) => {
    const ctx = await b.newContext({ viewport });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(APP);
    await p.waitForTimeout(300);
    await p.evaluate((novo) => localStorage.setItem("financas-mvp-v2", JSON.stringify(Object.assign(JSON.parse(localStorage.getItem("financas-mvp-v2")), novo))), JSON.parse(lerDado("investimentos.json")));
    // Só os índices respondem: os dados da pessoa ficam neste navegador, como fora do Claude.
    await ctx.addInitScript((precos) => {
      const snap = (d) => ({ exists: !!d, data: () => d, metadata: { fromCache: false, hasPendingWrites: false } });
      const docs = {};
      const doc = (q) => ({
        get: async () => snap(docs[q]),
        set: async (d) => { docs[q] = d; },
        delete: async () => { delete docs[q]; },
        onSnapshot: (cb) => {
          if (q === "indices/precos") window.__precos = (d) => cb(snap(d));
          setTimeout(() => cb(snap(q === "indices/precos" ? precos : docs[q] || null)));
          return () => {};
        },
      });
      const db = { doc, collection: (base) => ({ doc: (id) => doc(base + "/" + id) }) };
      window.claude = { use: async (k) => (k === "db" ? db : k === "user" ? { id: async () => "u1" } : null) };
    }, precos);
    await p.reload();
    await p.waitForTimeout(900);
    await p.click(".nav-tab[data-view=investimentos]");
    return p;
  };
  const texto = async (p, q) => (await p.innerText(q)).replace(/\s+/g, " ").trim();
  const ativo = async (p, grupo, nome) => {
    const g = p.locator(".inv-grupo", { hasText: grupo });
    if (!(await g.evaluate((d) => d.open))) await g.locator("summary").click();
    const i = g.locator(".inv-item", { hasText: nome }), linha = (await i.innerText()).replace(/\s+/g, " ").trim();
    await i.click();
    return linha + " | " + await texto(p, "#inv-ficha");
  };

  const p = await abrir(BOM);
  console.log("  ", await texto(p, "#inv-tot"));
  const ijkl = await ativo(p, "Renda Variável", "IJKL4");
  console.log("  ", ijkl);
  ok("quantidade sai do valor do relatório ÷ preço do dia", /IJKL4 150 × R\$ 15,00 R\$ 2\.250,00/.test(ijkl));
  ok("ficha diz o preço, o dia e a fonte", /Preço R\$ 15,00 23\/12\/2026 · Fonte X/.test(ijkl));
  ok("relatório que já descontou o provento usa a quantidade do provento", /MNOP11 100 × R\$ 100,00 R\$ 10\.000,00/.test(await ativo(p, "Fundos Listados", "MNOP11")));
  ok("fundo incorporado diz no que virou", /30 × R\$ 90,00 R\$ 2\.700,00.*Virou QRST11: 0,5 cota/.test(await ativo(p, "Fundos Listados", "UVWX11")));
  ok("salto que parece desdobramento fica com o relatório", /R\$ 5\.329,01/.test(await ativo(p, "Renda Variável", "ABCD4")));
  ok("preço estragado fica com o relatório", /R\$ 2\.993,73/.test(await ativo(p, "Renda Variável", "EFGH3")));
  const tes = await ativo(p, "Título Público", "Selic 2031");
  ok("Tesouro acompanha a variação, sem quantidade", /R\$ 5\.650,39/.test(tes) && !/Quantidade/.test(tes));
  ok("sem rolagem lateral", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await p.screenshot({ path: temp("117-precos.png"), fullPage: true });
  await p.evaluate((d) => __precos(d), { ...BOM, relatorio: "2026-10-31" });
  ok("preços de outro relatório não se misturam com este", !/Bolsa e Tesouro/i.test(await texto(p, "#inv-tot")) && !(await p.locator(".inv-preco").count()));
  await p.evaluate((d) => __precos(d), BOM);
  await p.evaluate(() => __precos(null));
  ok("documento que some não apaga os preços da tela", (await p.locator(".inv-preco").count()) > 0);
  const s = await abrir(null);
  ok("sem preços, a aba fica como antes", /pelo relatório do banco/.test(await texto(s, "#inv-tot")) && !(await s.locator(".inv-preco").count()));
  console.log("erros:", errs.length ? errs : "nenhum");
  await b.close();
})();
