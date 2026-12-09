# Postgres na loja

A loja já roda em **PostgreSQL 17**. O Supabase é um Postgres gerenciado (projeto `livros-infantis`, região São Paulo) com login, armazenamento de arquivos e API em volta. Tudo o que define o negócio mora no banco, em SQL puro (`supabase/migrations/`).

## Etapas de criação (onde o Postgres entra)

| Etapa | O que o Postgres faz | Situação |
|-------|----------------------|----------|
| 1. Banco | 18 tabelas, chaves e regras (preço ≥ 0, total = subtotal − desconto + frete, 1 acesso por cliente e livro) | Aplicada |
| 2. Segurança | RLS em todas as tabelas: cada cliente só enxerga os próprios pedidos; admin só com MFA | Aplicada; auditada em 07/12 |
| 3. Pagamento | Funções que liberam o PDF só uma vez por pagamento (idempotência) e conferem o valor pago | Aplicada |
| 4. Rotinas | pg_cron: cancela pedidos parados (48 h) e apaga dados antigos (LGPD) todo dia de madrugada | Rodando desde 04/12 |
| 5. Relatórios | Consultas prontas em `supabase/queries/relatorios.sql` | **Nova** |
| 6. Operação | Backups diários e restauração | Exige o plano Pro |

## Como tirar vantagem

1. **Respostas de negócio em segundos.** No painel do Supabase → SQL Editor, cole uma consulta de `supabase/queries/relatorios.sql`:
   - pedidos por dia e ticket médio (Portão 1 do plano);
   - % de pedidos com kit (Portão 2);
   - quem clicou em "Pagar" e desistiu;
   - desempenho de cada cupom;
   - clientes que voltaram a comprar;
   - quem comprou e não baixou;
   - estoque baixo do livro físico.
2. **Regras que não falham.** O banco recusa pedido com total errado, preço negativo, cupom acima de 100% ou acesso duplicado, mesmo que o site tenha um bug.
3. **Segurança no próprio dado.** A regra de quem vê o quê está no banco (RLS). Uma tela nova no site não consegue vazar pedido de outro cliente.
4. **Histórico que não se apaga.** `audit_logs` registra mudanças de preço, produto, cupom e papel de admin. Nem o admin consegue editar esse histórico.
5. **Busca em português.** O catálogo usa a busca de texto do Postgres (`to_tsvector('portuguese')`): "dinossauros" encontra "dinossauro".
6. **Sem prisão a fornecedor.** É Postgres padrão: um `pg_dump` leva tudo para outro provedor (AWS RDS, Neon, servidor próprio). Login e arquivos precisariam ser refeitos, mas os dados e as regras vão junto.
7. **Pronto para crescer.** Índices criados para as consultas do site. O Performance Advisor avisa quando um índice não é usado ou faltar.

## Cuidados

- O SQL Editor roda como superusuário e **ignora a RLS**. Use só `select`. Mudança de estrutura vira migração no repositório, testada com `supabase/tests/run_local.sh`.
- As consultas de relatório devolvem números agregados, nunca e-mail ou endereço (LGPD).
- Ferramenta de BI (Metabase, Looker Studio): crie antes um usuário só-leitura que veja apenas as views de relatório. Nunca entregue a senha do banco.
