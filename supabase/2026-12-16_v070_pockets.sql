-- Painel 0.11.0: Financeiro, pockets do Revolut (saldo lido do print) + histórico de saldos.
-- Rode no Supabase (projeto e-travel) > SQL Editor DEPOIS do v060 e ANTES de publicar o site. Pode rodar duas vezes.

create table if not exists financeiro.pockets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 60),
  saldo numeric(12,2) not null default 0,
  meta numeric(12,2) check (meta is null or meta >= 0),
  moeda text not null default 'EUR' check (moeda ~ '^[A-Z]{3}$'),
  atualizado timestamptz not null default now(),
  unique (user_id, nome)
);

-- Cada print salvo guarda o saldo de cada pocket naquele momento (nada se perde).
create table if not exists financeiro.pocket_saldos (
  id bigint generated always as identity primary key,
  pocket_id uuid not null references financeiro.pockets(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  saldo numeric(12,2) not null,
  em timestamptz not null default now()
);
create index if not exists pocket_saldos_pocket on financeiro.pocket_saldos (pocket_id, em desc);

alter table financeiro.pockets enable row level security;
alter table financeiro.pocket_saldos enable row level security;
drop policy if exists pockets_meus on financeiro.pockets;
create policy pockets_meus on financeiro.pockets for all to authenticated
  using (user_id = auth.uid() and painel.tem_acesso('financeiro'))
  with check (user_id = auth.uid() and painel.tem_acesso('financeiro'));
drop policy if exists pocket_saldos_meus on financeiro.pocket_saldos;
create policy pocket_saldos_meus on financeiro.pocket_saldos for all to authenticated
  using (user_id = auth.uid() and painel.tem_acesso('financeiro'))
  with check (user_id = auth.uid() and painel.tem_acesso('financeiro')
    and exists (select 1 from financeiro.pockets p where p.id = pocket_id and p.user_id = auth.uid()));
revoke all on financeiro.pockets, financeiro.pocket_saldos from anon;
grant select, insert, update, delete on financeiro.pockets, financeiro.pocket_saldos to authenticated;
