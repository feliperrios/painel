-- Painel 0.9.0: módulo Financeiro, primeira parte (contas a vencer).
-- Rode no Supabase (projeto e-travel) > SQL Editor ANTES de publicar o site. Pode rodar duas vezes.
-- Depois: Project Settings > Data API > Exposed schemas: adicione "financeiro" e SALVE.

create schema if not exists financeiro;
grant usage on schema financeiro to authenticated;

-- Uma linha por conta (recorrente ou única).
create table if not exists financeiro.contas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 80),
  valor numeric(12,2) not null check (valor >= 0),
  moeda text not null default 'EUR' check (moeda in ('EUR', 'BRL')),
  dia int not null check (dia between 1 and 31),            -- dia do vencimento (31 vira o último dia do mês)
  repete text not null default 'mensal' check (repete in ('mensal', 'bimestral', 'trimestral', 'semestral', 'anual', 'unica')),
  inicio text not null check (inicio ~ '^\d{4}-(0[1-9]|1[0-2])$'),  -- primeiro mês (AAAA-MM)
  fim text check (fim ~ '^\d{4}-(0[1-9]|1[0-2])$'),                 -- último mês (vazio = sem fim)
  categoria text check (char_length(categoria) <= 40),
  criado timestamptz not null default now()
);

-- Uma linha por conta paga em um mês. Apagar a conta apaga os pagamentos dela.
create table if not exists financeiro.pagamentos (
  conta_id uuid not null references financeiro.contas(id) on delete cascade,
  mes text not null check (mes ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pago_em timestamptz not null default now(),
  primary key (conta_id, mes)
);

alter table financeiro.contas enable row level security;
alter table financeiro.pagamentos enable row level security;
drop policy if exists contas_minhas on financeiro.contas;
create policy contas_minhas on financeiro.contas for all to authenticated
  using (user_id = auth.uid() and painel.tem_acesso('financeiro'))
  with check (user_id = auth.uid() and painel.tem_acesso('financeiro'));
drop policy if exists pagamentos_meus on financeiro.pagamentos;
create policy pagamentos_meus on financeiro.pagamentos for all to authenticated
  using (user_id = auth.uid() and painel.tem_acesso('financeiro'))
  with check (user_id = auth.uid() and painel.tem_acesso('financeiro')
    and exists (select 1 from financeiro.contas c where c.id = conta_id and c.user_id = auth.uid()));
revoke all on financeiro.contas, financeiro.pagamentos from anon;
grant select, insert, update, delete on financeiro.contas, financeiro.pagamentos to authenticated;

update painel.modulos set descricao = 'Contas a vencer' where id = 'financeiro';
insert into painel.acessos (email, modulo) values ('feliperrios@gmail.com', 'financeiro') on conflict do nothing;
