// O que todos os testes usam: o navegador, o endereço do app e as pastas de dados e de fotos.
const fs = require("fs");
const os = require("os");
const path = require("path");
const playwright = require("playwright");

// Os testes foram escritos em dezembro de 2026. O relógio do navegador começa sempre
// neste instante e anda normalmente, para o resultado não mudar com o dia em que rodam.
const INICIO = Date.parse("2026-12-24T14:00:00-03:00");
const diferenca = INICIO - Date.now();
const agora = () => new Date(Date.now() + diferenca);

function adiantarRelogio(diferenca) {
  const Original = Date;
  window.Date = class Date extends Original {
    constructor(...partes) {
      if (partes.length) super(...partes);
      else super(Original.now() + diferenca);
    }
    static now() {
      return Original.now() + diferenca;
    }
  };
}

// Teste que controla o relógio por conta própria (page.clock) fica com o dele.
const usaRelogioProprio = /\.clock\./.test(fs.readFileSync(require.main.filename, "utf8"));

const chromium = {
  async launch(opcoes) {
    const navegador = await playwright.chromium.launch(opcoes);
    // Relógio fixo e nada da internet: a fonte do Google é a única coisa que o app busca ao abrir.
    // newPage também passa por aqui: por dentro ele abre um newContext.
    const novoContexto = navegador.newContext.bind(navegador);
    navegador.newContext = async (opcoes) => {
      const contexto = await novoContexto(opcoes);
      if (!usaRelogioProprio) await contexto.addInitScript(adiantarRelogio, diferenca);
      await contexto.route("https://fonts.googleapis.com/**", (r) => r.fulfill({ contentType: "text/css", body: "" }));
      return contexto;
    };
    return navegador;
  },
};

// Endereço do app: o rodar.js informa o do servidor dele; sozinho, o teste abre o arquivo.
const APP = process.env.APP_TESTE || "file://" + path.join(__dirname, "..", "index.html");

// Arquivos fictícios de testes/dados. Nunca colocar extrato, fatura ou backup de verdade ali.
const dado = (nome) => path.join(__dirname, "dados", nome);
const lerDado = (nome) => fs.readFileSync(dado(nome), "utf8");

// Fotos de tela e arquivos passageiros: ficam fora do repositório.
const PASTA_TEMP = path.join(os.tmpdir(), "testes-financas");
fs.mkdirSync(PASTA_TEMP, { recursive: true });
const temp = (nome) => path.join(PASTA_TEMP, nome);

module.exports = { chromium, APP, dado, lerDado, temp, agora };
