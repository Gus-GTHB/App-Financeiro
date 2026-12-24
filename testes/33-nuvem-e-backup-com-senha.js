const { chromium, APP, temp } = require("./apoio");
const fs = require("fs");
(async () => {
  const b = await chromium.launch();
  const store = {};
  let writes = 0;
  const fake = `(()=>{const call=(op,path,data)=>window.__store(op,path,data===undefined?null:JSON.stringify(data)).then(r=>r?JSON.parse(r):null);
const snap=(id,r)=>({id,exists:!!r,data:()=>r||undefined,metadata:{fromCache:false,hasPendingWrites:false}});
const ref=(path)=>({path,id:path.split('/').pop(),get:async()=>snap(path.split('/').pop(),await call('get',path)),set:async(d)=>{await call('set',path,d)},delete:async()=>{await call('del',path)},
 onSnapshot:(next,err)=>{call('get',path).then(r=>next(snap(path.split('/').pop(),r)));return ()=>{}}});
const fakeDb={doc:ref,collection:(c)=>({path:c,doc:(id)=>ref(c+'/'+id),get:async()=>{const l=await call('list',c);return{docs:l.map(([p,d])=>snap(p.split('/').pop(),d)),size:l.length,empty:!l.length,metadata:{fromCache:false}}}})};
window.claude={use:async(n)=>n==='user'?{id:async()=>'u1'}:n==='db'?fakeDb:null};})();`;
  async function nova(comClaude, ls) {
    const ctx = await b.newContext({ acceptDownloads: true });
    const p = await ctx.newPage();
    p.setViewportSize({ width: 1300, height: 1000 });
    p.errs = [];
    p.on("pageerror", (e) => p.errs.push(e.message));
    await p.exposeFunction("__store", async (op, path, data) => {
      if (op === "get") return store[path] ? JSON.stringify(store[path]) : null;
      if (op === "set") {
        writes++;
        store[path] = JSON.parse(data);
        return null;
      }
      if (op === "del") {
        delete store[path];
        return null;
      }
      if (op === "list") {
        return JSON.stringify(Object.entries(store).filter(([k]) => k.startsWith(path + "/") && k.split("/").length === path.split("/").length + 1));
      }
    });
    if (ls)
      await p.addInitScript(
        ([k, v]) => {
          if (!localStorage.getItem("semeado")) {
            localStorage.setItem(k, v);
            localStorage.setItem("semeado", "1");
          }
        },
        ["financas-mvp-v2", ls],
      );
    if (comClaude) await p.addInitScript(fake);
    await p.goto(APP);
    await p.waitForTimeout(800);
    return p;
  }
  const ls = async (p, k = "financas-mvp-v2") => p.evaluate((k) => localStorage.getItem(k), k);
  const pill = async (p) => p.textContent("#storage-pill");
  // gera dados locais
  let p0 = await nova(false);
  await p0.click("[data-view=contas]");
  await p0.click("#btn-new-conta");
  await p0.waitForTimeout(80);
  await p0.fill("#conta-nome", "BB");
  await p0.fill("#conta-saldo", "123,45");
  await p0.click("#form-conta button[type=submit]");
  await p0.waitForTimeout(100);
  const dadosLocais = await ls(p0);
  console.log("local tem BB", dadosLocais.includes('"BB"'));
  // E: aparelho novo sem nada -> nada gravado
  let pe = await nova(true);
  console.log("E pill", await pill(pe), "writes", writes, "store keys", Object.keys(store).length, "ls", await ls(pe));
  // A: migração
  let pa = await nova(true, dadosLocais);
  await pa.waitForTimeout(500);
  console.log("A pill", await pill(pa), "ls KEY", await ls(pa), "store", Object.keys(store).length, "writes", writes);
  await pa.click("[data-view=contas]");
  console.log("A contas", (await pa.textContent("#contas-list")).slice(0, 30));
  // B: outro aparelho lê e edita
  let pb = await nova(true);
  await pb.click("[data-view=contas]");
  console.log("B contas", (await pb.textContent("#contas-list")).slice(0, 30));
  const rev0 = store["data/users/u1/meta"].rev;
  await pb.click("#btn-new-conta");
  await pb.waitForTimeout(80);
  await pb.fill("#conta-nome", "Inter");
  await pb.fill("#conta-saldo", "10,00");
  await pb.click("#form-conta button[type=submit]");
  await pb.waitForTimeout(1500);
  console.log(
    "B salvou",
    store["data/users/u1/meta"].rev !== rev0,
    "pill",
    await pill(pb),
    "partes",
    store["data/users/u1/meta"].partes.length,
    "docs",
    Object.keys(store).length,
  );
  // C: aparelho com dados locais diferentes
  let pc = await nova(true, dadosLocais);
  await pc.waitForTimeout(300);
  await pc.click("[data-view=contas]");
  console.log(
    "C contas",
    (await pc.textContent("#contas-list")).replace(/\s+/g, " ").slice(0, 80),
    "antigo",
    !!(await ls(pc, "financas-mvp-v2-antes-do-claude")),
    "KEY",
    await ls(pc),
  );
  // visibilitychange não deve recarregar seed
  await pc.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await pc.waitForTimeout(1000);
  console.log(
    "C após visibility contas",
    (await pc.textContent("#contas-list")).includes("Inter"),
    "meta ainda tem Inter? ",
    JSON.stringify(store).includes("Inter"),
  );
  // D: backup com senha
  await pc.click("[data-view=resumo]");
  const [dl] = await Promise.all([
    pc.waitForEvent("download"),
    (async () => {
      await pc.click("#btn-export-backup");
      await pc.waitForTimeout(200);
      await pc.fill("#senha-1", "segredo123");
      await pc.fill("#senha-2", "segredo123");
      await pc.click("#senha-ok");
    })(),
  ]);
  const path = await dl.path();
  const txt = fs.readFileSync(path, "utf8");
  const o = JSON.parse(txt);
  console.log("D formato", o.formato, "tem Inter em claro?", txt.includes("Inter"));
  fs.writeFileSync(temp("bk.json"), txt);
  await pc.setInputFiles("#input-import-backup", temp("bk.json"));
  await pc.waitForTimeout(300);
  await pc.fill("#senha-1", "errada");
  await pc.click("#senha-ok");
  await pc.waitForTimeout(1500);
  console.log("D errada:", await pc.textContent("#backup-status"));
  await pc.evaluate(() => (document.getElementById("input-import-backup").value = ""));
  await pc.setInputFiles("#input-import-backup", temp("bk.json"));
  await pc.waitForTimeout(300);
  await pc.fill("#senha-1", "segredo123");
  await pc.click("#senha-ok");
  await pc.waitForTimeout(1500);
  console.log("D certa confirm:", (await pc.textContent("#dlg-confirm")).replace(/\s+/g, " ").slice(0, 80));
  await pc.click("#confirm-ok");
  await pc.waitForTimeout(300);
  console.log("D status", await pc.textContent("#backup-status"));
  // backup antigo sem senha
  const velho = JSON.stringify({ formato: "financas-pessoais-backup", versaoEsquema: 1, colecoes: { grupos: [], categorias: [], lancamentos: [] } });
  fs.writeFileSync(temp("bk_old.json"), velho);
  await pc.setInputFiles("#input-import-backup", temp("bk_old.json"));
  await pc.waitForTimeout(400);
  console.log("old confirm aberto", await pc.$eval("#dlg-confirm", (d) => d.open));
  for (const p of [p0, pe, pa, pb, pc]) if (p.errs.length) console.log("ERRS", p.errs);
  await b.close();
})();
