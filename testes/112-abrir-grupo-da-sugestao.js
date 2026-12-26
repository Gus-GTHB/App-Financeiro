// "Ver sugestões": abrir o grupo mostra cada compra (data, valor, descrição, parcelas, onde foi paga) e deixa desmarcar ou trocar uma só.
const { devices } = require("playwright");
const { chromium, APP, temp } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(devices["iPhone 13"]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(5000);
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const cats = () =>
    p.evaluate(() => {
      const d = JSON.parse(localStorage.getItem("financas-mvp-v2"));
      return Object.fromEntries(d.lancamentos.map((l) => [l.id, d.categorias.find((c) => c.id === l.catId).nome]));
    });
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    const id = (n) => db.categorias.find((c) => c.nome === n && c.tipo === "despesa").id,
      sem = "c-sem-categoria";
    db.cartoes = [{ id: "cnu", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
    if (!db.categorias.some((c) => c.id === sem))
      db.categorias.push({ id: sem, nome: "Sem categoria", tipo: "despesa", grupoId: null, budgetDefault: null });
    const d = (i, data, cents, catId, extra) =>
      db.lancamentos.push({
        id: i,
        tipo: "despesa",
        cents,
        data,
        desc: "Zyqx Comercio Ltda",
        catId,
        budget: null,
        pagamento: "credito",
        cartaoId: "cnu",
        ...extra,
      });
    d("a0", "2026-12-10", 2500, id("Supermercado"));
    d("a1", "2026-09-05", 1000, sem, { descBanco: "ZYQX COMERCIO LTDA 0042" });
    d("a2", "2026-10-05", 4000, sem, { pagamento: "pix", cartaoId: "" });
    [1, 2, 3].forEach((n) =>
      d("p" + n, `2026-${8 + n}-20`.replace("-9-", "-09-"), 3000, sem, {
        parcela: { grupo: "g1", n, total: 3, valorTotal: 9000, dataCompra: "2026-09-20" },
      }),
    );
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.locator("#semcat-sug").click();
  await p.waitForTimeout(150);
  const grupo = p.locator(".semcat-linha").first();
  const ver = grupo.locator(".btn", { hasText: "Ver 3 compras" });
  ok("o grupo abre fechado, com o número de compras", (await ver.isVisible()) && !(await grupo.locator(".semcat-itens").isVisible()));
  await ver.click();
  const itens = grupo.locator(".semcat-item");
  console.log("COMPRAS", await itens.locator("label").allInnerTexts());
  ok("parcelas da mesma compra ficam num item só", (await itens.count()) === 3);
  await p.screenshot({ path: temp("grupo-aberto.png") });
  const larg = await p.evaluate(() => ({ d: document.querySelector("#dlg-semcat").scrollWidth - document.querySelector("#dlg-semcat").clientWidth }));
  ok("cabe na largura do celular", larg.d <= 0);

  // desmarca uma e troca a categoria de outra
  await itens.filter({ hasText: "R$ 10,00" }).locator("input").uncheck();
  ok(
    "a caixa do grupo fica parcial",
    await grupo
      .locator("input")
      .first()
      .evaluate((x) => x.indeterminate && !x.checked),
  );
  ok("o botão conta só as marcadas", (await p.innerText("#semcat-aplicar")) === "Classificar 4 despesa(s)");
  await itens.filter({ hasText: "R$ 40,00" }).locator("select").selectOption({ label: "Farmácia" });
  await grupo.locator("select").first().selectOption({ label: "Academia" });
  ok(
    "trocar a do grupo não mexe na escolhida à mão",
    (await itens.filter({ hasText: "R$ 40,00" }).locator("option:checked").innerText()).trim() === "Farmácia" &&
      (await itens.filter({ hasText: "3x de" }).locator("option:checked").innerText()).trim() === "Academia",
  );
  await grupo.locator(".btn", { hasText: "Ocultar compras" }).click();
  ok("fecha de novo", !(await grupo.locator(".semcat-itens").isVisible()));
  await p.click("#semcat-aplicar");
  await p.waitForTimeout(200);
  const c = await cats();
  console.log("DEPOIS", JSON.stringify(c));
  ok(
    "só mudou o que estava marcado",
    c.a1 === "Sem categoria" && c.a2 === "Farmácia" && c.p1 === "Academia" && c.p3 === "Academia" && c.a0 === "Supermercado",
  );
  await p.locator("#semcat-sug").click();
  await p.waitForTimeout(150);
  ok("a loja misturada à mão não volta como troca", (await p.locator(".semcat-linha", { hasText: "Hoje em" }).count()) === 0);
  await p.keyboard.press("Escape");
  await p.click("#aviso-desfazer button");
  await p.waitForTimeout(300);
  ok(
    "Desfazer volta tudo",
    Object.entries(await cats()).every(([k, v]) => v === (k === "a0" ? "Supermercado" : "Sem categoria")),
  );

  // "Classificar agora": tudo o que está em "Sem categoria", inclusive lojas sem sugestão
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    [1, 2].forEach((n) =>
      db.lancamentos.push({
        id: "q" + n,
        tipo: "despesa",
        cents: 500 * n,
        data: "2026-11-0" + n,
        desc: "Qwvb Servicos",
        catId: "c-sem-categoria",
        budget: null,
        pagamento: "pix",
      }),
    );
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  await p.locator("#semcat-ver").click();
  await p.waitForTimeout(150);
  const nova = p.locator(".semcat-linha", { hasText: "Qwvb Servicos" });
  ok(
    "loja sem sugestão aparece, desmarcada e sem categoria",
    !(await nova.locator("input").first().isChecked()) && (await nova.locator("select").first().inputValue()) === "",
  );
  await nova.locator(".btn", { hasText: "Ver 2 compras" }).click();
  await p.locator(".semcat-linha input").first().uncheck();
  ok("sem categoria escolhida, não há o que classificar", await p.isDisabled("#semcat-aplicar"));
  await nova.locator(".semcat-item").filter({ hasText: "R$ 5,00" }).locator("select").selectOption({ label: "Farmácia" });
  ok("dá para classificar uma só", (await p.innerText("#semcat-aplicar")) === "Classificar 1 despesa(s)");
  await nova.scrollIntoViewIfNeeded();
  await p.screenshot({ path: temp("classificar-agora.png") });
  await p.click("#semcat-aplicar");
  await p.waitForTimeout(200);
  const f = await cats();
  ok("só ela mudou", f.q1 === "Farmácia" && f.q2 === "Sem categoria" && f.a1 === "Sem categoria");

  // no computador
  await p.setViewportSize({ width: 1100, height: 900 });
  await p.locator("#semcat-sug").click();
  await p.locator(".semcat-linha .btn").first().click();
  await p.screenshot({ path: temp("grupo-aberto-pc.png") });
  ok("sem erros na página", !errs.length);
  if (errs.length) console.log(errs);
  await b.close();
})();
