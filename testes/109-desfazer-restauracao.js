const { chromium, APP } = require("./apoio");
const K = "financas-mvp-v2";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const p = await (await b.newContext()).newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errs.push(e.message));
  const ler = () => p.evaluate((k) => JSON.parse(localStorage[k]), K);
  // A ordem das chaves não importa, só o conteúdo.
  const ordenar = (v) =>
    Array.isArray(v) ? v.map(ordenar) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v;
  const igual = (a, c) => JSON.stringify(ordenar(a)) === JSON.stringify(ordenar(c));
  const restaurar = async (obj) => {
    await p.setInputFiles("#input-import-backup", { name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(obj)) });
    await p.waitForSelector("#dlg-confirm[open]");
    await p.click("#confirm-ok");
    await p.waitForTimeout(300);
  };
  const desfazer = async () => {
    await p.click("#aviso-desfazer button");
    await p.waitForTimeout(200);
  };

  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate((k) => {
    const d = JSON.parse(localStorage[k]);
    d.pessoas = [{ id: "pe", nome: "Fulano", saldoInicial: 0, dataSaldo: "2026-01-01" }];
    d.lancamentos = [{ id: "a", tipo: "despesa", cents: 1000, data: "2026-12-10", catId: "c-sem-categoria", desc: "Alfa" }];
    d.config = {
      meuNome: "Nome Atual",
      cores: { light: { despesa: "#112233" }, dark: {} },
      lojaCat: { "loja atual": "c-sem-categoria" },
      virada: { 2026: { feitos: { backup: true } } },
    };
    localStorage[k] = JSON.stringify(d);
  }, K);
  await p.reload();
  await p.waitForTimeout(400);
  const antes = await ler();
  const colecoes = Object.fromEntries(Object.entries(antes).filter(([, v]) => Array.isArray(v)));
  const backup = {
    formato: "financas-pessoais-backup",
    versaoEsquema: 1,
    config: { meuNome: "Nome do Backup", cores: { light: { despesa: "#445566" }, dark: {} }, semSugestao: { "loja do backup": true } },
    migracoes: antes.migracoes,
    colecoes: { ...colecoes, pessoas: [], lancamentos: [{ ...antes.lancamentos[0], id: "b", desc: "Beta" }] },
  };

  await restaurar(backup);
  let d = await ler();
  ok("restaurar troca lançamentos e configurações", d.lancamentos[0].desc === "Beta" && igual(d.config, backup.config));
  await desfazer();
  d = await ler();
  ok("desfazer volta lançamentos e pessoas", igual(d.lancamentos, antes.lancamentos) && igual(d.pessoas, antes.pessoas));
  ok("desfazer volta as configurações", igual(d.config, antes.config));
  ok("tudo igual ao que era antes de restaurar", igual(d, antes));
  await p.reload();
  await p.waitForTimeout(400);
  ok("continua igual depois de reabrir", igual(await ler(), antes));

  // Só as configurações são diferentes: também dá para desfazer.
  await restaurar({ ...backup, colecoes });
  ok("só configurações mudaram: restaura", igual((await ler()).config, backup.config));
  await desfazer();
  ok("só configurações mudaram: desfaz", igual(await ler(), antes));

  // Desfazer outra coisa depois de restaurar não mexe nas configurações.
  await restaurar(backup);
  await p.click("[data-view=lancamentos]");
  await p.locator("#view-lancamentos button:visible", { hasText: /^Excluir$/ }).first().click();
  await p.click("#confirm-ok");
  await p.waitForTimeout(300);
  ok("excluiu um lançamento", (await ler()).lancamentos.length === 0);
  await desfazer();
  d = await ler();
  ok("desfazer a exclusão mantém as configurações do backup", d.lancamentos[0].desc === "Beta" && igual(d.config, backup.config));

  // Backup igual ao que está no app: nada a desfazer.
  await p.reload();
  await p.waitForTimeout(400);
  await restaurar(backup);
  ok("backup igual aos dados atuais não oferece desfazer", !(await p.$("#aviso-desfazer")));
  console.log("errs", errs);
  await b.close();
})();
