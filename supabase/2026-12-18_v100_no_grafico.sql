-- Painel 0.16.0: Financeiro, gasto marca se entra no gráfico do Resumo (usado nas "mov. interna").
-- Rode no Supabase (projeto Orbe Hub) > SQL Editor ANTES de mesclar o PR. Pode rodar duas vezes.
alter table financeiro.gastos add column if not exists no_grafico boolean not null default true;
notify pgrst, 'reload schema';
