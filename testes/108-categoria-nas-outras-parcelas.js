// Categoria escolhida numa parcela vale para as outras parcelas da mesma compra (faturas anteriores e seguintes),
// sem mexer em outra compra da mesma loja.
const { chromium, APP, dado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 1100 } });
  p.setDefaultTimeout(5000);
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const T = async (s) => (await p.innerText(s)).replace(/\s+/g, " ").trim();
  // "50,00: 2 Vestuário, 3 Vestuário..." de cada compra parcelada
  const compras = () =>
    p.evaluate(() => {
      const d = JSON.parse(localStorage.getItem("financas-mvp-v2")),
        r = {};
      d.lancamentos
        .filter((l) => l.parcela)
        .sort((a, c) => a.parcela.n - c.parcela.n)
        .forEach((l) => {
          const nome = l.pessoaId ? "pessoa" : d.categorias.find((c) => c.id === l.catId).nome;
          (r[l.cents / 100 + "x" + l.parcela.total] = r[l.cents / 100 + "x" + l.parcela.total] || []).push(l.parcela.n + " " + nome);
        });
      return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.join(", ")]));
    });
  const abrir = async (arq) => {
    await p.click("[data-view=contas]");
    await p.click("#btn-import-extrato");
    await p.waitForTimeout(150);
    await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
    await p.setInputFiles("#imp-file", dado("faturas/" + arq));
    await p.waitForTimeout(400);
  };
  const linha = (v) => p.locator("#imp-preview tbody tr", { hasText: "R$ " + v });
  const escolher = (v, label) => linha(v).locator("select").first().selectOption({ label });
  const importar = async () => {
    await p.click("#imp-go");
    await p.waitForTimeout(400);
    console.log("RESULTADO", await T("#imp-result"));
    await p.click("#imp-cancel");
  };
  const mostrar = async (t) => console.log(t, JSON.stringify(await compras()));

  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    db.cartoes = [{ id: "cnu", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);

  // fatura do meio primeiro: uma compra em 4x e outra da mesma loja em 3x
  await abrir("parcelas-nov.ofx");
  await escolher("80,00", "Farmácia");
  await escolher("50,00", "Supermercado");
  await escolher("80,00", "Farmácia");
  await importar();
  await mostrar("NOVEMBRO");
  const base = await compras();
  ok("duas compras separadas", /Supermercado/.test(base["50x4"]) && !/Supermercado/.test(base["80x3"]) && /Farmácia/.test(base["80x3"]));

  // fatura seguinte: as parcelas já estavam previstas; trocar a categoria aqui muda a compra inteira
  await abrir("parcelas-dez.ofx");
  ok(
    "parcela prevista abre com a categoria da compra",
    (await linha("50,00").locator("select").first().locator("option:checked").innerText()).trim() === "Supermercado",
  );
  ok("nada a importar enquanto não troca", await p.isDisabled("#imp-go"));
  await escolher("50,00", "Academia");
  ok("a linha mostra o que muda", /Muda 3 parcela\(s\) desta compra já no app/.test(await linha("50,00").innerText()));
  ok("a outra compra da loja não vai junto", !/desta compra já no app/.test(await linha("80,00").innerText()));
  console.log("BOTÃO", await T("#imp-go"));
  await p.screenshot({ path: temp("parcelas-importar.png") });
  await importar();
  await mostrar("DEZEMBRO");
  let c = await compras();
  ok("a compra inteira mudou", c["50x4"] === "2 Academia, 3 Academia, 4 Academia");
  ok("a outra compra ficou igual", c["80x3"] === base["80x3"]);
  await p.click("#aviso-desfazer button");
  await p.waitForTimeout(300);
  ok("Desfazer volta a categoria", JSON.stringify(await compras()) === JSON.stringify(base));

  // fatura anterior importada depois: entra na compra, com a categoria dela
  await abrir("parcelas-out.ofx");
  console.log("ANTERIOR", (await linha("50,00").innerText()).split("\n").pop());
  ok(
    "fatura anterior já vem com a categoria da compra",
    (await linha("50,00").locator("select").first().locator("option:checked").innerText()).trim() === "Supermercado",
  );
  await escolher("50,00", "Academia");
  await importar();
  await mostrar("OUTUBRO");
  c = await compras();
  ok("a parcela anterior leva a categoria às seguintes", c["50x4"] === "1 Academia, 2 Academia, 3 Academia, 4 Academia" && c["80x3"] === base["80x3"]);

  // desfazer a importação pelo histórico devolve a categoria das parcelas que já estavam no app
  await p.locator("#imp-hist tbody tr").first().locator("button", { hasText: "Desfazer" }).click();
  await p.waitForTimeout(100);
  await p.click("#confirm-ok");
  await p.waitForTimeout(300);
  await mostrar("DESFEITA");
  ok("desfazer a importação devolve a categoria", JSON.stringify(await compras()) === JSON.stringify(base));

  // compra com parcelas misturadas: sugestão pela maioria, desmarcada; parcela por conta de pessoa não entra
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2")),
      id = (n) => db.categorias.find((x) => x.nome === n && x.tipo === "despesa").id;
    const mercado = id("Supermercado"),
      outra = id("Academia");
    db.config.lojaCat = {};
    db.pessoas = [{ id: "pe", nome: "Pessoa Exemplo" }];
    db.lancamentos = [1, 2, 3, 4].map((n) => ({
      id: "m" + n,
      tipo: "despesa",
      cents: 700,
      data: "2026-" + String(8 + n).padStart(2, "0") + "-02",
      desc: "Loja Mista",
      catId: n === 1 ? "" : n === 2 ? outra : mercado,
      ...(n === 1 ? { pessoaId: "pe" } : {}),
      budget: null,
      pagamento: "credito",
      cartaoId: "cnu",
      parcela: { grupo: "g1", n, total: 4, valorTotal: 2800, dataCompra: "2026-09-02" },
    }));
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.click('.nav-tab[data-view="resumo"]');
  await p.click("#semcat-sug");
  await p.waitForTimeout(150);
  console.log("SUGESTÃO", await p.locator(".semcat-linha label").allInnerTexts());
  ok("sugestão da compra vem desmarcada", (await p.locator(".semcat-linha input:checked").count()) === 0);
  await p.locator(".semcat-linha input").first().check();
  await p.click("#semcat-aplicar");
  await p.waitForTimeout(200);
  c = await compras();
  ok("parcelas iguais, a da pessoa fica", c["7x4"] === "1 pessoa, 2 Supermercado, 3 Supermercado, 4 Supermercado");
  ok("sem erros na página", !errs.length);
  if (errs.length) console.log(errs);
  await b.close();
})();
