const { chromium, APP } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const p = await (await b.newContext()).newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const d = JSON.parse(localStorage["financas-mvp-v2"]);
    d.cartoes = [
      { id: "k1", nome: "Cartao Pago" },
      { id: "k2", nome: "Cartao Vazio" },
    ];
    d.contas = [
      { id: "ct", nome: "Conta Base", saldoInicial: 0, dataSaldo: "2026-01-01" },
      { id: "c2", nome: "Conta Vazia", saldoInicial: 0, dataSaldo: "2026-01-01" },
    ];
    d.faturas = [{ id: "f1", contaId: "ct", cartaoId: "k1", cents: 500, data: "2026-12-01", desc: "pg" }];
    d.pulados = [
      { id: "p1", importLote: "h1", cartaoId: "k2", tipo: "despesa", data: "2026-12-01", desc: "x", cents: 1 },
      { id: "p2", importLote: "h2", contaId: "c2", tipo: "despesa", data: "2026-12-01", desc: "y", cents: 2 },
    ];
    d.importacoes = [
      {
        id: "h1",
        quando: "2026-12-01",
        cartaoId: "k2",
        qtd: 0,
        de: "2026-12-01",
        ate: "2026-12-01",
        entradas: 0,
        saidas: 0,
        tipoArq: "csv",
        banco: "x",
      },
      {
        id: "h2",
        quando: "2026-12-01",
        contaId: "c2",
        qtd: 0,
        de: "2026-12-01",
        ate: "2026-12-01",
        entradas: 0,
        saidas: 0,
        tipoArq: "csv",
        banco: "x",
      },
    ];
    d.lancamentos = [{ id: "orf", tipo: "despesa", cents: 900, data: "2026-12-02", catId: "apagada", desc: "orfa" }];
    d.config.ultimoPag = { pagamento: "credito", cartaoId: "k2", contaId: "c2" };
    localStorage["financas-mvp-v2"] = JSON.stringify(d);
  });
  await p.reload();
  await p.waitForTimeout(300);
  const ler = () => p.evaluate(() => JSON.parse(localStorage["financas-mvp-v2"]));
  let d = await ler();
  ok("despesa de categoria apagada vai para Sem categoria", d.lancamentos[0].catId === "c-sem-categoria");
  const excluir = async (nome) => {
    await p.evaluate((n) => {
      const del = [...document.querySelectorAll("#cartao-list button,#contas-list button")]
        .filter((x) => x.textContent === "Excluir" && x.offsetParent)
        .find((x) => {
          let e = x;
          while (e.parentElement && [...e.parentElement.querySelectorAll("button")].filter((y) => y.textContent === "Excluir").length === 1)
            e = e.parentElement;
          return e.textContent.includes(n);
        });
      del.click();
    }, nome);
    await p.waitForSelector("#dlg-confirm[open]");
    const m = await p.textContent("#confirm-msg");
    const bloqueado = !(await p.isVisible("#confirm-ok"));
    await p.click(bloqueado ? "#confirm-cancel" : "#confirm-ok");
    await p.waitForTimeout(200);
    return { m, bloqueado };
  };
  await p.click("[data-view=categorias]");
  let r = await excluir("Cartao Pago");
  console.log("  ", r.m);
  ok("cartão com pagamento de fatura não sai", r.bloqueado && (await ler()).cartoes.length === 2);
  r = await excluir("Cartao Vazio");
  console.log("  ", r.m);
  d = await ler();
  ok(
    "cartão vazio sai e leva as linhas não importadas",
    d.cartoes.length === 1 &&
      !d.pulados.some((x) => x.cartaoId === "k2") &&
      !d.importacoes.some((x) => x.cartaoId === "k2") &&
      /não importada/.test(r.m),
  );
  await p.click("[data-view=contas]");
  r = await excluir("Conta Vazia");
  console.log("  ", r.m);
  d = await ler();
  ok("conta vazia sai e não deixa sobras", d.contas.length === 1 && !d.pulados.length && !d.importacoes.length);
  await p.click("[data-view=lancamentos]").catch(() => {});
  console.log("errs", errs);
  await b.close();
})();
