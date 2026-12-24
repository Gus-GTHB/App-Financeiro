// Roda os testes do app e mostra só o que falhou.
//   node testes/rodar.js                 todos
//   node testes/rodar.js fatura 64       só os que têm "fatura" ou "64" no nome
//   node testes/rodar.js --aceitar 45    guarda o resultado atual como o esperado
//
// Cada teste passa quando termina sem erro, sem nenhuma linha FAIL e com o mesmo
// texto guardado em testes/esperado. Se o texto mudou de propósito, confira a
// diferença mostrada e rode de novo com --aceitar.
const { spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const RAIZ = path.join(__dirname, "..");
const ESPERADO = path.join(__dirname, "esperado");
const LIMITE = 120000;
const TIPOS = { ".html": "text/html; charset=utf-8", ".mjs": "text/javascript", ".js": "text/javascript" };

const args = process.argv.slice(2);
const aceitar = args.includes("--aceitar");
const filtros = args.filter((a) => a !== "--aceitar");
const testes = fs
  .readdirSync(__dirname)
  .filter((f) => /^\d+-.+\.js$/.test(f) && (!filtros.length || filtros.some((x) => f.includes(x))))
  .sort((a, b) => parseInt(a) - parseInt(b));

// Os que demoram mais entram primeiro na fila, para não sobrar um sozinho no fim.
const DEMORADOS = ["87-", "71-", "70-", "72-"];
const ordem = (teste) => DEMORADOS.findIndex((d) => teste.startsWith(d)) >>> 0;

// O app precisa vir de um servidor para a leitura de PDF (pdf.js) funcionar.
const servidor = http.createServer((req, res) => {
  const arquivo = path.join(RAIZ, decodeURIComponent(new URL(req.url, "http://localhost").pathname));
  if (!arquivo.startsWith(RAIZ + path.sep)) return res.writeHead(403).end();
  fs.readFile(arquivo, (erro, conteudo) => {
    if (erro) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TIPOS[path.extname(arquivo)] || "application/octet-stream" }).end(conteudo);
  });
});

// Ids e segundos mudam a cada vez; o resto do texto tem de ser igual.
const limpar = (texto) =>
  texto
    .replace(/\d{13,}|my1[a-z0-9]{6,}/g, "<id>")
    .replace(/\b(\d\d:\d\d):\d\d\b/g, "$1")
    .replace(/[ \t]+$/gm, "")
    .trimEnd() + "\n";

function executar(teste, endereco) {
  const inicio = Date.now();
  return new Promise((pronto) => {
    const processo = spawn(process.execPath, [path.join(__dirname, teste)], {
      env: { ...process.env, APP_TESTE: endereco, TZ: "America/Sao_Paulo", NO_COLOR: "1" },
    });
    let saida = "";
    let erro = "";
    processo.stdout.on("data", (d) => (saida += d));
    processo.stderr.on("data", (d) => (erro += d));
    const relogio = setTimeout(() => processo.kill("SIGKILL"), LIMITE);
    processo.on("close", (codigo) => {
      clearTimeout(relogio);
      pronto({ codigo, saida: limpar(saida), erro, segundos: Math.round((Date.now() - inicio) / 1000) });
    });
  });
}

function diferencas(antes, depois) {
  const a = antes.split("\n");
  const b = depois.split("\n");
  const linhas = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    if (a[i] !== undefined) linhas.push(`  esperado: ${a[i].slice(0, 300)}`);
    if (b[i] !== undefined) linhas.push(`  veio:     ${b[i].slice(0, 300)}`);
  }
  return linhas.slice(0, 12);
}

function avaliar(teste, { codigo, saida, erro }) {
  if (codigo !== 0) return [`  parou com erro (código ${codigo})`, ...erro.trim().split("\n").slice(0, 8)];
  // Os testes terminam mostrando a lista de erros da página, que tem de vir vazia: ERRS []
  const falhas = saida.split("\n").filter((l) => /^\s*FAIL|\berrs \[(?!\])/i.test(l));
  if (falhas.length) return falhas;
  const arquivo = path.join(ESPERADO, teste.replace(/\.js$/, ".txt"));
  if (aceitar) {
    fs.mkdirSync(ESPERADO, { recursive: true });
    fs.writeFileSync(arquivo, saida);
    return [];
  }
  if (!fs.existsSync(arquivo)) return ["  sem resultado esperado; confira e rode com --aceitar"];
  return diferencas(fs.readFileSync(arquivo, "utf8"), saida);
}

servidor.listen(0, "127.0.0.1", async () => {
  const endereco = `http://localhost:${servidor.address().port}/index.html`;
  const fila = [...testes].sort((a, b) => ordem(a) - ordem(b));
  const falhas = [];
  const inicio = Date.now();
  const operario = async () => {
    for (let teste; (teste = fila.shift());) {
      const resultado = await executar(teste, endereco);
      const problemas = avaliar(teste, resultado);
      if (problemas.length) falhas.push(teste);
      console.log(`${problemas.length ? "FALHOU" : "ok    "} ${teste} (${resultado.segundos}s)`);
      problemas.forEach((l) => console.log(l));
    }
  };
  // Os testes passam a maior parte do tempo esperando a tela, então cabem dois por núcleo.
  await Promise.all(Array.from({ length: Math.max(2, os.cpus().length * 2) }, operario));
  servidor.close();
  const tempo = Math.round((Date.now() - inicio) / 1000);
  console.log(`\n${testes.length - falhas.length} de ${testes.length} passaram em ${tempo}s.`);
  if (falhas.length) console.log("Falharam: " + falhas.join(", "));
  process.exitCode = falhas.length || !testes.length ? 1 : 0;
});
