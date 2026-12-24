const { chromium, APP, lerDado, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1400 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const db = JSON.parse(lerDado("banco-mvp42.json"));
  const C = (n, cl) => db.categorias.find((c) => c.nome === n && (!cl || c.budgetDefault === cl));
  let k = 0;
  const d = (n, cl, cents, desc) =>
    db.lancamentos.push({
      id: "d" + k++,
      tipo: "despesa",
      cents,
      data: "2026-12-0" + (1 + (k % 8)),
      catId: C(n, cl).id,
      desc,
      budget: cl || C(n).budgetDefault,
      pagamento: "pix",
    });
  d("Avulsas", null, 10000, "Apple.com/bill");
  d("Avulsas", null, 5000, "IOF de compra");
  d("Avulsas", null, 7000, "Loja qualquer");
  d("Viagens", null, 20000, "Localiza aluguel");
  d("Viagens", null, 9000, "Hotel x");
  d("Outros", null, 1200, "Steam");
  d("Outros", null, 800, "Outra coisa");
  d("iFood", null, 3000, "Ifd*Ifood Club");
  d("iFood", null, 4500, "Ifd*Burger");
  d("Delivery", null, 2000, "zap");
  d("Carro", null, 50000, "Vistoria veicular");
  d("Carro", null, 60000, "Oficina x");
  d("Roupas e Calçados", null, 12000, "Havan");
  d("TV e Streaming", null, 5590, "Amazon Prime");
  d("Estacionamento", "fixa", 15000, "est");
  d("Estacionamento", "variavel", 1200, "est2");
  d("Calçados", null, 2000, "c");
  d("Telefone", null, 100, "t");
  d("Seguro saúde", null, 100, "ss");
  d("IOF", null, 300, "IOF de x");
  C("iFood").meta = 20000;
  C("Delivery").meta = 10000;
  const antes = JSON.stringify(db);
  await p.addInitScript((d) => {
    if (!localStorage.getItem("financas-mvp-v2")) localStorage.setItem("financas-mvp-v2", d);
  }, antes);
  await p.goto(APP);
  await p.waitForTimeout(700);
  const D = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const nome = (id) => {
    const c = D.categorias.find((c) => c.id === id);
    const g = D.grupos.find((g) => g.id === c.grupoId);
    return c.budgetDefault + "/" + (g && g.nome) + "/" + c.nome;
  };
  D.lancamentos.forEach((l) => console.log(l.desc.padEnd(26), nome(l.catId), l.budget));
  console.log("movidos", D.config.estruturaAntes3.movidos, "metaDelivery", D.categorias.find((c) => c.nome === "Delivery").meta);
  console.log(
    "GRUPOS",
    D.grupos
      .filter((g) => !g.tipo)
      .map((g) => g.classif[0] + ":" + g.nome)
      .join(" | "),
  );
  console.log(
    "CATS sem grupo/dup",
    D.categorias.filter((c) => c.tipo === "despesa" && !D.grupos.some((g) => g.id === c.grupoId)).length,
    new Set(D.categorias.map((c) => c.id)).size === D.categorias.length,
  );
  console.log("aviso visivel", await p.isVisible("#aviso-estrutura"), await p.textContent("#aviso-estrutura-t"));
  await p.screenshot({ path: temp("e.png") });
  await p.click("[data-view=categorias]");
  await p.waitForTimeout(300);
  await p.screenshot({ path: temp("f.png"), fullPage: true });
  await p.click("[data-view=resumo]");
  await p.waitForTimeout(200);
  console.log("vis2", await p.isVisible("#aviso-estrutura"));
  await p.click("#aviso-estrutura-undo");
  await p.waitForTimeout(200);
  await p.click("#confirm-ok");
  await p.waitForTimeout(300);
  const A = JSON.parse(antes),
    R = await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")));
  const sig = (db) =>
    JSON.stringify({
      c: db.categorias.map((c) => [c.id, c.nome, c.grupoId, c.budgetDefault || null, c.meta || null]).sort(),
      g: db.grupos.map((g) => [g.id, g.nome, g.classif || null]).sort(),
      l: db.lancamentos.map((l) => [l.id, l.catId, l.budget || null]),
    });
  console.log("DESFEZ igual?", sig(A) === sig(R), R.migracoes.estrutura3, await p.isVisible("#aviso-estrutura"));
  await p.reload();
  await p.waitForTimeout(500);
  console.log("reabrir nao reaplica", await p.evaluate(() => JSON.parse(localStorage.getItem("financas-mvp-v2")).migracoes.estrutura3));
  console.log("ERRS", errs);
  await b.close();
})();
