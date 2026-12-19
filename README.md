# App-Financeiro

App financeiro criado no gpt que herdei para o claude.

App de finanças pessoais feito em um único arquivo HTML (JavaScript puro, sem servidor).

## Como usar

1. Baixe o arquivo `index.html`.
2. Abra no navegador (duplo clique).

Os dados ficam salvos no próprio navegador (localStorage). Use **Exportar/Importar backup** para guardar uma cópia em arquivo JSON.

## O que já tem

- **Resumo**: visão de caixa e competência, análise do mês, impressão.
- **Lançamentos**: despesas (com parcelamento) e receitas, com filtros.
- **Categorias**: grupos e categorias, classificação Fixa/Variável/Extra/Adicional.
- Tema claro/escuro e backup em JSON.

## Próximos passos

- [ ] Corrigir "Editar" em receita (hoje abre o formulário de despesa).
- [ ] Remover o campo de descrição duplicado na receita.
- [ ] Desfazer a edição de despesa se o salvamento falhar.
