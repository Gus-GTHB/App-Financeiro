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
    const h = new Date().toISOString().slice(0, 10);
    d.pessoas = [{ id: "pe", nome: "Fulano", saldoInicial: 0, dataSaldo: h }];
    d.lancamentos = [
      { id: "a", tipo: "despesa", cents: 1000, data: h, catId: "c-sem-categoria", desc: "Alfa" },
      { id: "b", tipo: "despesa", cents: 2000, data: h, catId: "c-sem-categoria", desc: "Beta" },
    ];
    localStorage["financas-mvp-v2"] = JSON.stringify(d);
  });
  await p.reload();
  await p.waitForTimeout(400);
  const ler = () => p.evaluate(() => JSON.parse(localStorage["financas-mvp-v2"]));
  ok("abrir não oferece desfazer", !(await p.$("#aviso-desfazer")));
  await p.click("[data-view=lancamentos]");
  const acao = (desc, rot) =>
    p.evaluate(
      ([d, r]) => {
        const bt = [...document.querySelectorAll("#view-lancamentos button")]
          .filter((x) => x.textContent.trim() === r)
          .find((x) => {
            let e = x;
            while (e.parentElement && [...e.parentElement.querySelectorAll("button")].filter((y) => y.textContent.trim() === r).length === 1)
              e = e.parentElement;
            return e.textContent.includes(d);
          });
        bt.click();
      },
      [desc, rot],
    );
  await acao("Alfa", "Excluir");
  await p.click("#confirm-ok");
  await p.waitForTimeout(200);
  ok("excluir oferece desfazer", (await ler()).lancamentos.length === 1 && !!(await p.$("#aviso-desfazer")));
  await p.click("#aviso-desfazer button");
  await p.waitForTimeout(200);
  let d = await ler();
  ok("desfazer devolve na mesma ordem", d.lancamentos.map((l) => l.id).join() === "a,b");
  await acao("Beta", "Editar");
  await p.waitForTimeout(80);
  await p.fill("#lanc-valor", "99,00");
  await p.click("#form-lanc [type=submit]");
  await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  d = await ler();
  ok("editar oferece desfazer", d.lancamentos.find((l) => l.id === "b").cents === 9900 && !!(await p.$("#aviso-desfazer")));
  // lança outra depois e desfaz a edição: a nova fica
  await p.click("#btn-new-lanc");
  await p.waitForTimeout(80);
  await p.fill("#lanc-valor", "5,00");
  await p.fill("#lanc-desc", "Gama");
  await p.selectOption("#lanc-cat", "c-sem-categoria");
  await p.click("#form-lanc [type=submit]");
  await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  await p.click("#aviso-desfazer button");
  await p.waitForTimeout(200);
  d = await ler();
  ok("desfazer a edição mantém o lançamento novo", d.lancamentos.find((l) => l.id === "b").cents === 2000 && d.lancamentos.length === 3);
  await p.click("#btn-new-lanc");
  await p.waitForTimeout(80);
  await p.fill("#lanc-valor", "1,00");
  await p.fill("#lanc-desc", "Delta");
  await p.selectOption("#lanc-cat", "c-sem-categoria");
  await p.click("#form-lanc [type=submit]");
  await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  ok("lançamento novo não oferece desfazer", (await ler()).lancamentos.length === 4 && !(await p.$("#aviso-desfazer")));
  await p.click("[data-view=pessoas]");
  console.log("errs", errs);
  await b.close();
})();
