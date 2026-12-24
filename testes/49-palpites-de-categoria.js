const { chromium, APP, dado } = require("./apoio");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 1800 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => {
    window.__prompts = [];
    window.claude = {
      use: async (n) =>
        n === "sample"
          ? {
              limits: async () => ({}),
              json: async (pr) => {
                window.__prompts.push(pr);
                const cats = pr.split("CATEGORIAS:")[1].split("DESCRIÇÕES:")[0];
                const lines = cats.trim().split("\n");
                const idx = lines.findIndex((l) => /› Presentes$/.test(l)) + 1;
                return {
                  palpites: [
                    { d: 1, c: idx, confianca: "alta" },
                    { d: 2, c: idx, confianca: "baixa" },
                  ],
                };
              },
            }
          : null,
    };
  });
  const T = async (s) => (await p.textContent(s)).replace(/\s+/g, " ").trim();
  await p.goto(APP);
  await p.waitForTimeout(600);
  await p.click("[data-view=contas]");
  await p.click("#btn-import-extrato");
  await p.setInputFiles("#imp-file", dado("faturas/fat3.ofx"));
  await p.waitForTimeout(400);
  await p.click('#imp-info button:has-text("Cadastrar o cartão")');
  await p.waitForTimeout(200);
  await p.click("#form-cartao button[type=submit]");
  await p.waitForTimeout(300);
  const rows = async () =>
    p.$$eval("#imp-preview tbody tr", (trs) =>
      trs
        .map((tr) => {
          const pal = tr.querySelector(".palpite");
          return (
            tr.children[2].querySelector("input").value +
            "=" +
            (tr.children[4].querySelector("select").selectedOptions[0] || {}).textContent +
            (pal && !pal.hidden ? " [" + pal.textContent + "]" : "")
          );
        })
        .join(" | "),
    );
  console.log("ROWS", await rows());
  console.log("INFO", (await T("#imp-info")).match(/Categorias:.*$/)[0].slice(0, 400));
  await p.click('#imp-info button:has-text("Pedir palpites")');
  await p.waitForTimeout(400);
  console.log("ROWS2", await rows());
  console.log("PROMPT ok", (await p.evaluate(() => window.__prompts[0])).includes("DESCRIÇÕES:\n1. "));
  console.log("ERRS", errs);
  await b.close();
})();
