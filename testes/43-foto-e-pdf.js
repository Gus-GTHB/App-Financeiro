const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  async function nova(mock) {
    const p = await b.newPage({ viewport: { width: 1300, height: 1600 } });
    p.on("pageerror", (e) => errs.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errs.push("console:" + m.text());
    });
    if (mock)
      await p.addInitScript(() => {
        window.__prompts = [];
        const s = async () => ({ text: "" });
        s.limits = async () => ({ maxPromptBytes: 262144, images: { maxCount: 2, maxInputBytes: 5e6, mediaTypes: ["image/png", "image/jpeg"] } });
        s.json = async (prompt, opt) => {
          window.__prompts.push({ prompt, n: opt && opt.images ? opt.images.length : 0 });
          await new Promise((r) => setTimeout(r, 200));
          return {
            banco: "Banco Exemplo",
            saldo: { data: "2026-12-08", valor: 7973.75 },
            movimentos: [
              { data: "2026-12-03", descricao: "Pix enviado Mercado Exemplo CPF 123.456.789-00", valor: -45.9 },
              { data: "2026-12-05", descricao: "Salário Empresa Exemplo", valor: 3200 },
              { data: "2026-12-08", descricao: "Pagamento de boleto Luz", valor: -180.35 },
              { data: "2026-13-40", descricao: "lixo", valor: 1 },
            ],
          };
        };
        window.claude = { use: async (n) => (n === "sample" ? s : null) };
      });
    await p.goto(APP);
    await p.waitForTimeout(400);
    await p.click("[data-view=contas]");
    await p.click("#btn-new-conta");
    await p.waitForTimeout(80);
    await p.fill("#conta-nome", "BB");
    await p.fill("#conta-saldo", "5000,00");
    await p.fill("#conta-data", "2026-12-01");
    await p.click("#form-conta button[type=submit]");
    await p.waitForTimeout(100);
    await p.click("#btn-import-extrato");
    await p.waitForTimeout(100);
    return p;
  }
  const txt = async (p, s) => (await p.textContent(s)).replace(/\s+/g, " ");
  const rows = async (p) =>
    (
      await p.$$eval("#imp-preview tbody tr", (trs) =>
        trs.map((tr) => [tr.children[1].textContent, tr.children[2].querySelector("input").value, tr.children[3].textContent].join(" | ")),
      )
    ).join("\n");
  // 1) sem Claude: PDF lido pelo pdf.js + leitura de texto
  let p = await nova(false);
  console.log("LABEL sem claude", await txt(p, "#imp-foto-label"), "|", await p.getAttribute("#imp-foto", "accept"));
  await p.setInputFiles("#imp-foto", dado("extratos/extrato.pdf"));
  await p.waitForTimeout(2500);
  console.log("STATUS", await txt(p, "#imp-foto-status"));
  console.log(await rows(p));
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  console.log("RES", (await txt(p, "#imp-result")).slice(0, 200));
  await p.close();
  // 2) com Claude simulado: foto
  p = await nova(true);
  console.log("LABEL com claude", await txt(p, "#imp-foto-label"), "|", await p.getAttribute("#imp-foto", "accept"));
  await p.setInputFiles("#imp-foto", [dado("extratos/foto.png"), dado("extratos/foto.png"), dado("extratos/foto.png")]);
  await p.waitForTimeout(1000);
  console.log("STATUS", await txt(p, "#imp-foto-status"));
  console.log(await rows(p));
  console.log("INFO", (await txt(p, "#imp-info")).slice(0, 200));
  const pr = await p.evaluate(() => window.__prompts.map((x) => x.n + ":" + x.prompt.slice(0, 120)));
  console.log("PROMPTS", pr);
  await p.click("#imp-go");
  await p.waitForTimeout(200);
  console.log("RES", await txt(p, "#imp-result"));
  // 3) com Claude simulado: PDF (texto vai no prompt)
  await p.setInputFiles("#imp-foto", dado("extratos/extrato.pdf"));
  await p.waitForTimeout(2500);
  const last = await p.evaluate(() => window.__prompts[window.__prompts.length - 1].prompt);
  console.log("PDF PROMPT tem texto", last.includes("Pix enviado Mercado Exemplo"), last.includes("TEXTO DO EXTRATO"));
  console.log("STATUS", await txt(p, "#imp-foto-status"));
  console.log("REIMP", (await p.$$eval("#imp-preview tbody tr", (trs) => trs.map((t) => t.lastChild.textContent))).join(" / "));
  // 4) sem destino
  await p.click("#imp-cancel");
  await p.click("#btn-new-conta");
  await p.waitForTimeout(80);
  await p.fill("#conta-nome", "Inter");
  await p.fill("#conta-saldo", "0");
  await p.fill("#conta-data", "2026-12-01");
  await p.click("#form-conta button[type=submit]");
  await p.waitForTimeout(100);
  await p.click("#btn-import-extrato");
  await p.selectOption("#imp-conta", "");
  await p.setInputFiles("#imp-foto", dado("extratos/foto.png"));
  await p.waitForTimeout(200);
  console.log("SEM DESTINO", await txt(p, "#err-imp-conta"));
  console.log("ERRS", errs);
  await b.close();
})();
