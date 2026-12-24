# App-Financeiro

App de finanças pessoais feito em um único arquivo HTML (JavaScript puro, sem servidor e sem etapa de montagem).

## Como usar

1. Baixe o arquivo `index.html` (e a pasta `vendor/`, usada só para ler extrato em PDF).
2. Abra no navegador (duplo clique).

Fora do Claude, os dados ficam neste navegador (localStorage). Dentro do Claude, ficam na área privada da sua conta e valem no PC e no celular. Use **Exportar/Importar backup** para guardar uma cópia, com senha se quiser.

## O que tem

- **Resumo**: despesas, receitas, investimentos e resgates do mês, por Caixa ou Competência, com detalhe por categoria, análise do mês e pendências.
- **Lançamentos**: despesas (parceladas, diluídas, por conta de outra pessoa) e receitas (inclusive depósito dividido), com busca e filtros.
- **Categorias**: tipo › grupo › categoria, e os cartões.
- **Contas**: saldo inicial e final do mês, extrato e fatura editáveis, importação de OFX, CSV, PDF, foto ou texto colado.
- **Pessoas**, **Metas**, **Patrimônio** e **Virada do ano**.

## Como o código está organizado

Tudo está no `index.html`: estilos, HTML das telas e um script dividido em seções marcadas por `// ---------- Nome`.

- Valores em centavos (números inteiros) e datas em `AAAA-MM-DD`.
- `db` guarda os dados; `save()` grava; `renderAll()` redesenha a tela aberta (`TELAS`). As outras telas são refeitas quando a pessoa entra nelas.
- As migrações em `migrar()` ficam: um backup antigo restaurado ainda passa por elas.
- Nada de `confirm()`, `alert()` ou `download` direto: dentro do Claude são bloqueados. Use `askConfirm` e `saveFile`.
- Não coloque extratos nem dados reais no repositório.
