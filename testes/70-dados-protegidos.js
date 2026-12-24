const { chromium, APP, dado, temp, agora } = require("./apoio");
const fs = require("fs");

(async () => {
  const b = await chromium.launch();
  const K = "financas-mvp-v2";
  const ok = (n, c) => console.log(c ? "ok  " : "FAIL", n);
  const errs = [];
  const demo = JSON.parse(fs.readFileSync(dado("demo.json"), "utf8"));
  const bom = JSON.stringify(demo);
  const r = JSON.parse(bom);
  r.lancamentos.push(null);
  r.migracoes = {};
  r.contas = [{ id: "c1", nome: "BB", saldoInicial: 100, dataSaldo: "2026-01-01" }];
  const ruim = JSON.stringify(r);
  const pend = JSON.parse(bom);
  pend.migracoes = { classeRec: true, avulsas: true, proventos: true, estrutura3: true };
  const migra = JSON.stringify(pend);
  const fake = `(()=>{const call=(op,path,data)=>window.__store(op,path,data===undefined?null:JSON.stringify(data)).then(r=>r?JSON.parse(r):null);
const snap=(id,r)=>({id,exists:!!r,data:()=>r||undefined,metadata:{fromCache:false,hasPendingWrites:false}});
const ref=(path)=>({path,id:path.split('/').pop(),get:async()=>snap(path.split('/').pop(),await call('get',path)),set:async(d)=>{await call('set',path,d)},delete:async()=>{await call('del',path)},
 onSnapshot:(next)=>{const f=()=>call('get',path).then(r=>next(snap(path.split('/').pop(),r)));window.__muda=f;f();return ()=>{}}});
window.claude={use:async(n)=>n==='user'?{id:async()=>'u1'}:n==='db'?{doc:ref,collection:(c)=>({path:c,doc:(id)=>ref(c+'/'+id)})}:null};})();`;
  const M = "data/users/u1/";
  const nuvem = (txt, rev = 1, dev = "outro") => {
    const o = JSON.parse(txt),
      s = {};
    const ids = [];
    for (const k in o) {
      const id = "p-" + k + rev;
      ids.push(id);
      s[M + id] = { k, n: 0, s: JSON.stringify(o[k]) };
    }
    s[M + "meta"] = { v: 1, rev, savedAt: agora().toISOString(), device: dev, partes: ids };
    return s;
  };
  async function nova({ store, ls, quebraSet } = {}) {
    const x = await b.newContext({ acceptDownloads: true, viewport: { width: 1300, height: 900 } });
    const p = await x.newPage();
    p.writes = 0;
    p.on("pageerror", (e) => errs.push(e.message));
    if (store) {
      await p.exposeFunction("__store", async (op, path, d) => {
        if (op === "get") return store[path] ? JSON.stringify(store[path]) : null;
        p.writes++;
        if (op === "set") store[path] = JSON.parse(d);
        else delete store[path];
        return null;
      });
      await p.addInitScript(fake);
    }
    if (ls)
      await p.addInitScript(
        ([k, v]) => {
          if (!localStorage.semeado) {
            localStorage.setItem(k, v);
            localStorage.semeado = 1;
          }
        },
        [K, ls],
      );
    if (quebraSet)
      await p.addInitScript((q) => {
        const o = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (k.includes(q)) throw new Error("cheio");
          return o.call(this, k, v);
        };
      }, quebraSet);
    await p.goto(APP);
    await p.waitForTimeout(700);
    return p;
  }
  const ls = (p, k = K) => p.evaluate((k) => localStorage.getItem(k), k);
  const aviso = (p) => p.$eval("#aviso-protegido", (e) => !e.hidden && e.offsetHeight > 0).catch(() => false);
  const add = async (p) => {
    await p.click("[data-view=contas]");
    await p.click("#btn-new-conta");
    await p.waitForTimeout(80);
    await p.fill("#conta-nome", "Nova");
    await p.fill("#conta-saldo", "1,00");
    await p.click("#form-conta button[type=submit]");
    await p.waitForTimeout(1200);
  };
  const fechar = (p) => p.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  const bk = temp("bk70.json");
  fs.writeFileSync(
    bk,
    JSON.stringify({
      formato: "financas-pessoais-backup",
      versaoEsquema: 1,
      colecoes: { grupos: demo.grupos, categorias: demo.categorias, lancamentos: demo.lancamentos },
    }),
  );
  const rest = async (p) => {
    await fechar(p);
    await p.evaluate(() => {
      document.querySelector("#input-import-backup").value = "";
    });
    await p.setInputFiles("#input-import-backup", bk);
    await p.waitForTimeout(400);
    await p.click("#confirm-ok");
    await p.waitForTimeout(1300);
  };
  // 1. local, ajuste falha
  let p = await nova({ ls: ruim });
  ok("local: original intacto", (await ls(p)) === ruim);
  ok("local: aviso", await aviso(p));
  await p.screenshot({ path: temp("p1.png") });
  await add(p);
  ok("local: gravar bloqueado", (await ls(p)) === ruim);
  await fechar(p);
  let [dl] = await Promise.all([p.waitForEvent("download"), p.click("#prot-baixar")]);
  ok("copia baixada igual", fs.readFileSync(await dl.path(), "utf8") === ruim);
  await p.reload();
  await p.waitForTimeout(500);
  ok("reabrir: intacto e aviso", (await ls(p)) === ruim && (await aviso(p)));
  await rest(p);
  ok("restaurou", JSON.parse(await ls(p)).lancamentos.length === 37 && !(await aviso(p)));
  ok("original à parte", (await ls(p, K + "-recuperar")) === ruim);
  await add(p);
  ok("volta a salvar", (await ls(p)).includes("Nova"));
  await p.reload();
  await p.waitForTimeout(500);
  ok("reabre normal", !(await aviso(p)) && (await ls(p)).includes("Nova"));
  // 2. formatos quebrados
  for (const [n, t] of [
    ["json cortado", bom.slice(0, -50)],
    ["null", "null"],
    ["lista trocada", JSON.stringify({ ...demo, lancamentos: { a: 1 } })],
  ]) {
    p = await nova({ ls: t });
    ok(n + " intacto", (await ls(p)) === t && (await aviso(p)));
  }
  // 3. sem espaço para guardar a cópia: não restaura
  p = await nova({ ls: ruim, quebraSet: "-recuperar" });
  await rest(p);
  ok("sem cópia não substitui", (await ls(p)) === ruim);
  await fechar(p);
  [dl] = await Promise.all([p.waitForEvent("download"), p.click("#prot-baixar")]);
  await p.waitForTimeout(200);
  await rest(p);
  ok("depois de baixar, restaura", JSON.parse(await ls(p)).lancamentos.length === 37);
  // 4. normal: vazio, bom, ajuste pendente
  p = await nova();
  ok("vazio começa novo", !(await aviso(p)) && !!(await ls(p)));
  p = await nova({ ls: migra });
  ok("ajuste pendente grava", JSON.parse(await ls(p)).migracoes.semcat === true && !(await aviso(p)));
  // 5. nuvem ruim
  let s = nuvem(ruim),
    a = JSON.stringify(s);
  p = await nova({ store: s });
  ok("nuvem ruim: aviso, sem gravar", (await aviso(p)) && p.writes === 0);
  await add(p);
  ok("nuvem ruim: intacta", JSON.stringify(s) === a && p.writes === 0);
  await rest(p);
  ok("nuvem: backup restaurado lá", JSON.stringify(s) !== a && !(await aviso(p)) && !!(await ls(p, K + "-recuperar")));
  // 6. nuvem boa, local ruim
  s = nuvem(bom);
  p = await nova({ store: s, ls: ruim });
  ok("nuvem boa vence local ruim", !(await aviso(p)) && (await ls(p, K + "-antes-do-claude")) === ruim && (await ls(p)) === null);
  s = nuvem(bom);
  p = await nova({ store: s, ls: ruim, quebraSet: "-antes-do" });
  ok("sem cópia à parte, local fica", (await ls(p)) === ruim);
  // 7. nuvem com ajuste pendente: grava na nuvem, nada no navegador
  s = nuvem(migra);
  p = await nova({ store: s });
  await p.waitForTimeout(500);
  ok("ajuste vai para a nuvem", s[M + "meta"].rev !== 1 && (await ls(p)) === null);
  // 8. primeira cópia com local ruim
  s = {};
  p = await nova({ store: s, ls: ruim });
  ok("primeira cópia: intacto", (await ls(p)) === ruim && !Object.keys(s).length && (await aviso(p)));
  // 9. outro aparelho manda dados ruins, depois bons
  s = nuvem(bom);
  p = await nova({ store: s });
  Object.assign(s, nuvem(ruim, 2));
  a = JSON.stringify(s);
  await p.evaluate(() => window.__muda());
  await p.waitForTimeout(500);
  ok("outro aparelho ruim: aviso", await aviso(p));
  await add(p);
  ok("outro aparelho: intacto", JSON.stringify(s) === a);
  await fechar(p);
  Object.assign(s, nuvem(bom, 3));
  await p.evaluate(() => window.__muda());
  await p.waitForTimeout(500);
  ok("volta quando chegam bons", !(await aviso(p)));
  p = await nova({ ls: ruim });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click("#theme-toggle");
  await p.waitForTimeout(400);
  await p.screenshot({ path: temp("p2.png") });
  ok("390 sem rolagem", await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  console.log("ERRS", errs);
  await b.close();
})();
