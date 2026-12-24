const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 2200 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.stack));
  await p.goto(APP);
  await p.waitForTimeout(400);
  let CAT;
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("financas-mvp-v2"));
    db.cartoes = [{ id: "cnu", nome: "Nubank", vencimento: 1, fechaAntes: 7 }];
    db.pessoas = [{ id: "pa", nome: "Ana", saldoInicial: 0, dataSaldo: "2026-01-01" }];
    localStorage.setItem("financas-mvp-v2", JSON.stringify(db));
  });
  await p.reload();
  await p.waitForTimeout(400);
  CAT = await p.evaluate(
    () => JSON.parse(localStorage.getItem("financas-mvp-v2")).categorias.find((c) => c.tipo === "despesa" && c.id !== "c-sem-categoria").id,
  );
  const S = async (tag, re) => {
    const r = await p.evaluate((re) => {
      const D = JSON.parse(localStorage.getItem("financas-mvp-v2"));
      const L = D.lancamentos.filter((l) => new RegExp(re).test(l.desc || ""));
      return {
        lan: L.map(
          (l) =>
            `${l.cents / 100}${l.pessoaId ? "@Ana" : ""}${l.divisao ? "~" : ""}${l.parcela ? "#" + l.parcela.n + (l.parcela.grupo.endsWith("e") ? "e" : "") : ""}`,
        ).join(" "),
        ana: L.filter((l) => l.pessoaId).reduce((t, l) => t + l.cents, 0) / 100,
        meu: L.filter((l) => !l.pessoaId).reduce((t, l) => t + l.cents, 0) / 100,
      };
    }, re);
    console.log(tag.padEnd(22), "| Ana deve", r.ana, "| minha", r.meu, "|", r.lan);
  };
  const mes = async (ym) => {
    await p.click("[data-view=lancamentos]");
    await p.evaluate((ym) => {
      const i = document.querySelector("#filtro-mes");
      i.value = ym;
      i.dispatchEvent(new Event("change"));
      i.dispatchEvent(new Event("input"));
    }, ym);
    await p.waitForTimeout(200);
  };
  const linha = (d, ana) => {
    const l = p.locator("#view-lancamentos tr", { hasText: d });
    return ana === undefined ? l.first() : ana ? l.filter({ hasText: "Ana" }).first() : l.filter({ hasNotText: "Ana" }).first();
  };
  const salvar = async () => {
    await p.click("#form-lanc button[type=submit]");
    await p.waitForTimeout(300);
    const e = await p.$$eval("#dlg-lanc .field-error", (x) => x.map((y) => y.textContent).filter(Boolean));
    if (e.length) console.log("   ERRO FORM", e);
    if (await p.isVisible("#dlg-lanc")) await p.keyboard.press("Escape");
  };
  const estado = async () =>
    `valor=${(await p.inputValue("#lanc-valor")) || (await p.inputValue("#lanc-parc-total"))} on=${await p.isChecked("#lanc-pes-on")} pessoa=${await p.inputValue("#lanc-pes")} modo=${await p.$eval("[data-lpp][aria-pressed=true]", (x) => x.dataset.lpp)} parte=${await p.inputValue("#lanc-pes-v")} cat=${await p.inputValue("#lanc-cat")}`;
  // ===== A. despesa simples
  await mes("2026-12");
  await p.click("#btn-new-lanc");
  await p.waitForTimeout(150);
  await p.fill("#lanc-valor", "100,00");
  await p.fill("#lanc-desc", "Conta de luz");
  await p.fill("#lanc-data", "2026-12-10");
  await p.check("#lanc-pes-on");
  await p.click("[data-lpp=tudo]");
  await salvar();
  await S("A1 criar Tudo 100", "Conta de luz");
  await mes("2026-12");
  await linha("Conta de luz").locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(150);
  console.log("   abre:", await estado());
  await p.fill("#lanc-valor", "150,00");
  await salvar();
  await S("A2 editar p/ 150", "Conta de luz");
  await linha("Conta de luz").locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(150);
  await p.click("[data-lpp=metade]");
  await p.selectOption("#lanc-cat", CAT);
  await salvar();
  await S("A3 Tudo->Metade", "Conta de luz");
  await linha("Conta de luz", true).locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(150);
  console.log("   abre pela Ana:", await estado());
  await p.click("[data-lpp=tudo]");
  await salvar();
  await S("A4 Metade->Tudo", "Conta de luz");
  await linha("Conta de luz").locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(150);
  await p.click("[data-lpp=valor]");
  await p.fill("#lanc-pes-v", "150,00");
  await salvar();
  await S("A5 Outro=total (erro?)", "Conta de luz");
  await linha("Conta de luz").locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(150);
  await p.uncheck("#lanc-pes-on");
  await p.selectOption("#lanc-cat", CAT);
  await salvar();
  await S("A6 desmarcar (tudo meu)", "Conta de luz");
  await linha("Conta de luz").locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(150);
  await p.check("#lanc-pes-on");
  await p.click("[data-lpp=tudo]");
  await salvar();
  await S("A7 marcar Tudo de novo", "Conta de luz");
  await linha("Conta de luz").locator("button", { hasText: "Excluir" }).click();
  await p.waitForTimeout(150);
  await p.click("#confirm-ok");
  await p.waitForTimeout(250);
  await S("A8 excluir", "Conta de luz");
  // ===== B. compra parcelada Tudo
  await mes("2026-12");
  await p.click("#btn-new-lanc");
  await p.waitForTimeout(150);
  await p.fill("#lanc-desc", "Sofa");
  await p.fill("#lanc-data", "2026-12-10");
  await p.check("#lanc-parcelado");
  await p.fill("#lanc-parc-total", "300,00");
  await p.selectOption("#lanc-parc-n", "3");
  await p.check("#lanc-pes-on");
  await p.click("[data-lpp=tudo]");
  await salvar();
  await S("B1 parcelado Tudo 300", "Sofa");
  await mes("2027-01");
  await linha("Sofa").locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(150);
  console.log("   abre:", await estado());
  await p.fill("#lanc-parc-total", "360,00");
  await salvar();
  await S("B2 editar p/ 360", "Sofa");
  await mes("2027-01");
  await linha("Sofa").locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(150);
  await p.check("#lanc-pes-on");
  await p.click("[data-lpp=metade]");
  await p.selectOption("#lanc-cat", CAT);
  await salvar();
  await S("B3 Tudo->Metade", "Sofa");
  await mes("2027-01");
  await linha("Sofa", true).locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(150);
  console.log("   abre pela Ana:", await estado());
  await p.click("[data-lpp=tudo]");
  await salvar();
  await S("B4 Metade->Tudo", "Sofa");
  await mes("2027-01");
  await linha("Sofa").locator("button", { hasText: "Excluir" }).click();
  await p.waitForTimeout(150);
  await p.click("#parc-del-one");
  await p.waitForTimeout(250);
  await S("B5 excluir 1 parcela", "Sofa");
  await mes("2026-12");
  await linha("Sofa").locator("button", { hasText: "Excluir" }).click();
  await p.waitForTimeout(150);
  await p.click("#parc-del-all");
  await p.waitForTimeout(250);
  await S("B6 excluir compra", "Sofa");
  // ===== C. vinda da fatura com Tudo
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.waitForTimeout(150);
  await p.selectOption("#imp-conta", { label: "Fatura · Nubank" });
  await p.setInputFiles("#imp-file", dado("faturas/pessoas-a.ofx"));
  await p.waitForTimeout(500);
  const row = (t) => p.locator("#imp-preview tbody tr", { hasText: t });
  for (const v of ["R$ 100,00", "R$ 90,00"]) {
    const r = row(v);
    await r.locator(".pc-btn").click();
    await r.locator(".pc-panel select").selectOption({ label: "Ana" });
    await r.locator(".pc-seg button", { hasText: "Tudo" }).click();
  }
  await p.click("#imp-go");
  await p.waitForTimeout(700);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(200);
  await S("C1 import Tudo", "Posto|Loja Par");
  await mes("2026-11");
  await linha("Posto").locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(150);
  console.log("   abre posto:", await estado());
  await p.check("#lanc-pes-on");
  await p.click("[data-lpp=metade]");
  await p.selectOption("#lanc-cat", CAT);
  await salvar();
  await S("C2 posto Tudo->Metade", "Posto|Loja Par");
  const imp = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("financas-mvp-v2"))
      .lancamentos.filter((l) => /Posto/.test(l.desc))
      .map((l) => (l.pessoaId ? "Ana:" : "meu:") + (l.importId || "sem importId") + ":" + (l.importLote ? "lote" : "sem lote"))
      .join(" "),
  );
  console.log("   ids:", imp);
  await linha("Loja Par").locator("button", { hasText: "Editar" }).click();
  await p.waitForTimeout(150);
  console.log("   abre loja par:", await estado());
  await p.check("#lanc-pes-on");
  await p.click("[data-lpp=metade]");
  await p.selectOption("#lanc-cat", CAT);
  await salvar();
  await S("C3 parcelada Tudo->Metade", "Loja Par");
  await mes("2026-11");
  await linha("Posto", true).locator("button", { hasText: "Excluir" }).click();
  await p.waitForTimeout(150);
  await p.click("#confirm-ok");
  await p.waitForTimeout(250);
  await S("C4 excluir parte Ana", "Posto");
  await p.click("[data-view=contas]");
  await p.waitForTimeout(200);
  console.log("PAINEL", (await p.textContent("#pessoas-list")).replace(/\s+/g, " ").slice(0, 160));
  // desfazer importação
  console.log("ERRS", errs);
  await b.close();
})();
