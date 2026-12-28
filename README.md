# App-Financeiro

App de finanças pessoais feito em um único arquivo HTML (JavaScript puro, sem servidor e sem etapa de montagem).

## Como usar

1. Baixe o arquivo `index.html` (e a pasta `vendor/`, usada só para ler extrato em PDF).
2. Abra no navegador (duplo clique).

Fora do Claude, os dados ficam neste navegador (localStorage). Dentro do Claude, ficam na área privada da sua conta e valem no PC e no celular. Use **Exportar/Importar backup** para guardar uma cópia, com senha se quiser.

## O que tem

- **Resumo**: despesas, receitas, investimentos e resgates do mês, por Caixa ou Competência, com detalhe por categoria, análise do mês e pendências.
- **Lançamentos**: despesas (parceladas, diluídas, por conta de outra pessoa) e receitas (inclusive depósito dividido e cheque devolvido, que desconta da receita), com busca e filtros.
- **Categorias**: tipo › grupo › categoria, e os cartões.
- **Contas**: saldo inicial e final do mês, extrato e fatura editáveis, importação de OFX, CSV, PDF, foto ou texto colado. Rendimento do mês da aplicação automática, lido do extrato ou calculado (saldo do banco − saldo do app), lançado como receita. Relatório Consolidado do Inter (PDF): saldo e carteira dos investimentos.
- **Pessoas**, **Metas**, **Patrimônio** e **Virada do ano**.

## Como o código está organizado

Tudo está no `index.html`: estilos, HTML das telas e um script dividido em seções marcadas por `// ---------- Nome`.

- Valores em centavos (números inteiros) e datas em `AAAA-MM-DD`.
- `db` guarda os dados; `save()` grava; `renderAll()` redesenha a tela aberta (`TELAS`). As outras telas são refeitas quando a pessoa entra nelas.
- As migrações em `migrar()` ficam: um backup antigo restaurado ainda passa por elas.
- Nada de `confirm()`, `alert()` ou `download` direto: dentro do Claude são bloqueados. Use `askConfirm` e `saveFile`.
- Selic, IPCA e cotações na barra do topo vêm dos documentos `indices/atual` e `indices/cotacoes` do banco do Artifact, gravados por tarefas agendadas do projeto. Fora do Claude, eles não aparecem.
- Os preços da bolsa e do Tesouro na aba Investimentos vêm do documento `indices/precos`, também gravado por tarefa agendada. Só mostram: Patrimônio e contas seguem com o relatório do banco.
- Não coloque extratos nem dados reais no repositório.

## Testes

A pasta `testes/` abre o app num navegador de verdade, sozinho, e confere os cálculos, a importação e as telas. Quem só usa o app não precisa dela.

```
cd testes
npm install && npx playwright install chromium   # só na primeira vez
node rodar.js                 # todos, em cerca de 1 minuto
node rodar.js fatura 64       # só os que têm "fatura" ou "64" no nome
node rodar.js --aceitar 45    # guarda o resultado atual do 45 como o esperado
```

- Cada teste é um arquivo `NN-assunto.js`. Ele passa quando termina sem erro, sem linha `FAIL` e com o mesmo texto guardado em `esperado/`.
- Quando um texto ou valor muda de propósito, confira a diferença que o `rodar.js` mostra antes de usar `--aceitar`.
- Os arquivos de `dados/` são inventados. Extrato, fatura ou backup de verdade nunca entram ali.
- O relógio dos testes começa sempre em 24/12/2026, para o resultado não depender do dia.
