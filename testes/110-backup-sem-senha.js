const { chromium, APP, temp } = require("./apoio");
const fs = require("fs");
const K = "financas-mvp-v2";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const nova = async (viewport) => {
    const x = await b.newContext({ acceptDownloads: true, viewport });
    const p = await x.newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(APP);
    await p.waitForTimeout(400);
    return p;
  };
  const ler = (p) => p.evaluate((k) => JSON.parse(localStorage[k]), K);
  const abrir = async (p) => {
    await p.click("#btn-export-backup");
    await p.waitForSelector("#dlg-senha[open]");
    await p.waitForTimeout(80);
  };
  const baixar = async (p, nome, tocar) => {
    const [dl] = await Promise.all([p.waitForEvent("download"), tocar()]);
    await dl.saveAs(temp(nome));
    await p.waitForTimeout(200);
    return fs.readFileSync(temp(nome), "utf8");
  };

  const p = await nova({ width: 1300, height: 900 });
  await p.evaluate((k) => {
    const d = JSON.parse(localStorage[k]);
    d.pessoas = [{ id: "pe", nome: "Fulano Teste", saldoInicial: 0, dataSaldo: "2026-01-01" }];
    d.lancamentos = [{ id: "a", tipo: "despesa", cents: 1000, data: "2026-12-10", catId: "c-sem-categoria", desc: "Alfa" }];
    d.config = { meuNome: "Nome Teste", lojaCat: { alfa: "c-sem-categoria" } };
    localStorage[k] = JSON.stringify(d);
  }, K);
  await p.reload();
  await p.waitForTimeout(400);
  const orig = await ler(p);

  // Sem senha: arquivo legível, e a importação não pergunta senha.
  await abrir(p);
  const claro = await baixar(p, "bk110.json", () => p.click("#senha-sem"));
  ok("sem senha: arquivo legível", JSON.parse(claro).formato === "financas-pessoais-backup" && claro.includes("Fulano Teste"));
  console.log("    status:", await p.textContent("#backup-status"));
  const q = await nova({ width: 1300, height: 900 });
  await q.setInputFiles("#input-import-backup", temp("bk110.json"));
  await q.waitForSelector("#dlg-confirm[open]");
  ok("sem senha: importar não pede senha", !(await q.$("#dlg-senha[open]")));
  await q.click("#confirm-ok");
  await q.waitForTimeout(300);
  const volta = await ler(q);
  ok(
    "sem senha: tudo volta igual",
    Object.keys(orig).every((k) => JSON.stringify(orig[k]) === JSON.stringify(volta[k])),
  );

  // Com senha: continua criptografado e com as mesmas conferências.
  await abrir(p);
  await p.click("#senha-ok");
  console.log("    vazio:", await p.textContent("#err-senha"));
  await p.fill("#senha-1", "segredo123");
  await p.fill("#senha-2", "outra12345");
  await p.click("#senha-ok");
  console.log("    diferentes:", await p.textContent("#err-senha"));
  await p.fill("#senha-2", "segredo123");
  const cifrado = await baixar(p, "bk110b.json", () => p.click("#senha-ok"));
  ok("com senha: nada legível", JSON.parse(cifrado).formato === "financas-pessoais-backup-cripto" && !cifrado.includes("Fulano"));
  console.log("    status:", await p.textContent("#backup-status"));

  // Cancelar não baixa nada.
  let baixou = false;
  p.on("download", () => (baixou = true));
  await abrir(p);
  await p.click("#senha-cancelar");
  await p.waitForTimeout(300);
  ok("cancelar não baixa arquivo", !baixou);
  console.log("    status:", await p.textContent("#backup-status"));

  // Ao importar um arquivo com senha, "Exportar sem senha" não aparece.
  await q.setInputFiles("#input-import-backup", temp("bk110b.json"));
  await q.waitForSelector("#dlg-senha[open]");
  ok("importar com senha não mostra a opção sem senha", !(await q.isVisible("#senha-sem")));
  console.log("    botão:", await q.textContent("#senha-ok"));

  // No celular os três botões cabem na janela.
  const c = await nova({ width: 360, height: 740 });
  await c.evaluate(() => document.querySelector("#btn-export-backup").click());
  await c.waitForSelector("#dlg-senha[open]");
  await c.waitForTimeout(80);
  await c.screenshot({ path: temp("s110.png") });
  ok(
    "celular: botões dentro da janela",
    await c.evaluate(() => {
      const d = document.querySelector("#dlg-senha").getBoundingClientRect();
      return ["cancelar", "sem", "ok"].every((x) => {
        const r = document.querySelector("#senha-" + x).getBoundingClientRect();
        return r.width > 0 && r.left >= d.left && r.right <= d.right && r.bottom <= d.bottom;
      });
    }),
  );
  console.log("errs", errs);
  await b.close();
})();
