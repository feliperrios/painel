-- Painel 0.16.2: conferência do extrato salva no banco (continua em qualquer aparelho).
-- Rode no Supabase (projeto Orbe Hub) > SQL Editor ANTES de mesclar o PR. Pode rodar duas vezes.
create table if not exists financeiro.rascunhos (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  dados jsonb not null,
  atualizado timestamptz not null default now()
);
alter table financeiro.rascunhos enable row level security;
drop policy if exists rascunhos_meus on financeiro.rascunhos;
create policy rascunhos_meus on financeiro.rascunhos for all to authenticated
  using (user_id = (select auth.uid()) and painel.tem_acesso('financeiro'))
  with check (user_id = (select auth.uid()) and painel.tem_acesso('financeiro'));
revoke all on financeiro.rascunhos from anon;
grant select, insert, update, delete on financeiro.rascunhos to authenticated;
notify pgrst, 'reload schema';
