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
  const semear = () =>
    p.evaluate(() => {
      const d = JSON.parse(localStorage["financas-mvp-v2"]);
      d.contas = [{ id: "ct", nome: "Conta atual", saldoInicial: 100000, dataSaldo: "2026-01-01" }];
      d.pessoas = [{ id: "pe", nome: "Fulano", saldoInicial: 5000, dataSaldo: "2026-01-01" }];
      d.bens = [{ id: "bm", nome: "Carro teste", tipo: "veiculo", dataCompra: "2026-01-01", valorCompra: 100, valores: [] }];
      d.transfs = [{ id: "t1", origem: "ct", destino: "", cents: 700, data: "2026-12-01", desc: "x" }];
      localStorage["financas-mvp-v2"] = JSON.stringify(d);
    });
  const ler = () => p.evaluate(() => JSON.parse(localStorage["financas-mvp-v2"]));
  const restaurar = async (obj, confbiar) => {
    await p.setInputFiles("#input-import-backup", { name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(obj)) });
    await p.waitForSelector("#dlg-confirm[open]");
    const msg = await p.textContent("#confirm-msg");
    await p.click(confbiar ? "#confirm-ok" : "#confirm-cancel");
    await p.waitForTimeout(300);
    return msg;
  };
  await semear();
  await p.reload();
  await p.waitForTimeout(300);
  // backup antigo: só o que existia na primeira versão
  const velho = {
    formato: "financas-pessoais-backup",
    versaoEsquema: 1,
    exportadoEm: "2026-12-18T12:00:00Z",
    colecoes: {
      grupos: [],
      categorias: [{ id: "c1", nome: "Mercado", tipo: "despesa" }],
      lancamentos: [
        { id: "old", tipo: "despesa", cents: 1234, data: "2026-12-02", catId: "sumiu", desc: "antigo" },
        { id: "old2", tipo: "despesa", cents: 100, data: "2026-12-02", desc: "sem cat" },
      ],
    },
  };
  let msg = await restaurar(velho, false);
  let d = await ler();
  ok("cancelar não muda nada", d.contas.length === 1 && d.pessoas.length === 1 && d.lancamentos.every((l) => l.id !== "old"));
  ok("aviso lista o que sai", /conta/i.test(msg) && /pessoa/i.test(msg) && /bens|bem/i.test(msg) && /transfer/i.test(msg));
  console.log(msg);
  await restaurar(velho, true);
  d = await ler();
  console.log("  depois:", d.lancamentos.length, d.contas.length, d.pessoas.length, d.bens.length, d.transfs.length);
  ok("lançamentos do backup", d.lancamentos.length === 2);
  ok("contas, pessoas, bens e transferências atuais não se misturam", !d.contas.length && !d.pessoas.length && !d.bens.length && !d.transfs.length);
  ok(
    "despesa antiga sem categoria vai para a fila",
    d.lancamentos.every((l) => l.catId === "c-sem-categoria"),
  );
  // backup completo: nada a avisar
  await semear();
  await p.reload();
  await p.waitForTimeout(300);
  const full = await ler();
  const novo = { formato: "financas-pessoais-backup", versaoEsquema: 1, config: full.config, migracoes: full.migracoes, colecoes: {} };
  [
    "grupos",
    "categorias",
    "lancamentos",
    "cartoes",
    "contas",
    "faturas",
    "importacoes",
    "pulados",
    "transfs",
    "bens",
    "dividas",
    "pessoas",
    "rendimentos",
  ].forEach((k) => (novo.colecoes[k] = full[k]));
  msg = await restaurar(novo, true);
  d = await ler();
  ok(
    "backup completo sem aviso extra e restaura tudo",
    !/não tem/.test(msg) && d.contas.length === 1 && d.pessoas.length === 1 && d.bens.length === 1,
  );
  console.log("errs", errs);
  await b.close();
})();
