const { chromium, APP, dado, temp } = require("./apoio");
const fs = require("fs");
(async () => {
  const b = await chromium.launch();
  const K = "financas-mvp-v2";
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const errs = [];
  const d = JSON.parse(fs.readFileSync(dado("demo.json"), "utf8"));
  const cfg = {
    virada: { 2026: { feitos: { trabalho: true, backup: true }, saldos: { c1: 12345 } } },
    meuNome: "Fulano Teste",
    pcLoja: { "loja x": { pessoaId: "pa", modo: "metade" } },
    ultimoPag: { pagamento: "pix" },
    ultimaContaRec: "c1",
    cores: { light: { despesa: "#112233" }, dark: {} },
  };
  d.config = Object.assign({}, d.config, cfg);
  const nova = async (txt) => {
    const x = await b.newContext({ acceptDownloads: true, viewport: { width: 1300, height: 900 } });
    const p = await x.newPage();
    p.on("pageerror", (e) => errs.push(e.message));
    if (txt)
      await p.addInitScript(
        ([k, v]) => {
          if (!localStorage.semeado) {
            localStorage.setItem(k, v);
            localStorage.semeado = 1;
          }
        },
        [K, txt],
      );
    await p.goto(APP);
    await p.waitForTimeout(500);
    return p;
  };
  const ler = async (p) => JSON.parse(await p.evaluate((k) => localStorage.getItem(k), K));
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const rest = async (p, f, senha) => {
    await p.evaluate(() => {
      document.querySelector("#input-import-backup").value = "";
    });
    await p.setInputFiles("#input-import-backup", f);
    await p.waitForTimeout(400);
    if (senha) {
      await p.fill("#senha-1", senha);
      await p.click("#senha-ok");
      await p.waitForTimeout(1500);
    }
    await p.click("#confirm-ok");
    await p.waitForTimeout(500);
  };
  let p = await nova(JSON.stringify(d));
  const orig = await ler(p);
  const [dl] = await Promise.all([
    p.waitForEvent("download"),
    (async () => {
      await p.click("#btn-export-backup");
      await p.waitForTimeout(200);
      await p.fill("#senha-1", "segredo123");
      await p.fill("#senha-2", "segredo123");
      await p.click("#senha-ok");
    })(),
  ]);
  await dl.saveAs(temp("bk71.json"));
  ok("nome não aparece em claro", !fs.readFileSync(temp("bk71.json"), "utf8").includes("Fulano"));
  p = await nova();
  await rest(p, temp("bk71.json"), "segredo123");
  let n = await ler(p);
  for (const k of Object.keys(cfg)) ok("volta config." + k, eq(n.config[k], cfg[k]));
  ok(
    "tudo igual ao original",
    eq(
      Object.keys(orig)
        .sort()
        .map((k) => orig[k]),
      Object.keys(orig)
        .sort()
        .map((k) => n[k]),
    ),
  );
  await p.reload();
  await p.waitForTimeout(400);
  ok("igual depois de reabrir", eq((await ler(p)).config, n.config));
  await p.click("[data-view=virada]");
  await p.waitForTimeout(200);
  console.log("    virada:", (await p.textContent("#view-virada")).match(/\d+ de \d+ itens[^A-Z]*/)?.[0]);
  // backup antigo, só com cores: mantém o resto das configurações atuais
  const f = (o) => {
    fs.writeFileSync(temp("bk71b.json"), JSON.stringify(o));
    return temp("bk71b.json");
  };
  const col = { grupos: d.grupos, categorias: d.categorias, lancamentos: d.lancamentos.slice(0, 3) };
  await rest(p, f({ formato: "financas-pessoais-backup", versaoEsquema: 1, cores: { light: { despesa: "#445566" }, dark: {} }, colecoes: col }));
  n = await ler(p);
  ok(
    "antigo: restaura e mantém config",
    n.lancamentos.length === 3 && n.config.meuNome === "Fulano Teste" && n.config.cores.light.despesa === "#445566",
  );
  // backup que não abre: nada muda
  const antes = JSON.stringify(await ler(p));
  await rest(
    p,
    f({
      formato: "financas-pessoais-backup",
      versaoEsquema: 1,
      config: {},
      migracoes: {},
      colecoes: {
        ...col,
        contas: [{ id: "c", nome: "X" }],
        lancamentos: [{ id: "q", tipo: "despesa", data: "2026-01-01", cents: 1, desc: "a" }, null],
      },
    }),
  ).catch((e) => console.log("    recusado antes de confbiar"));
  ok("ruim: dados atuais intactos", JSON.stringify(await ler(p)) === antes);
  console.log("    aviso:", (await p.textContent("#confirm-error")) || (await p.textContent("#backup-status")));
  console.log("ERRS", errs);
  await b.close();
})();
