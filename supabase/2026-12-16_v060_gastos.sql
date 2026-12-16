-- Painel 0.10.0: Financeiro, gastos importados do CSV do banco + regras por remetente.
-- Rode no Supabase (projeto e-travel) > SQL Editor DEPOIS do v050 e ANTES de publicar o site. Pode rodar duas vezes.

-- Um gasto (ou entrada, valor positivo) por linha do extrato.
create table if not exists financeiro.gastos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null,
  descricao text not null check (char_length(descricao) between 1 and 200),
  valor numeric(12,2) not null,                    -- negativo = saída, positivo = entrada
  moeda text not null default 'EUR' check (moeda ~ '^[A-Z]{3}$'),
  categoria text not null check (char_length(categoria) between 1 and 40),
  chave text not null check (char_length(chave) <= 300),  -- linha do extrato (evita importar duas vezes)
  criado timestamptz not null default now(),
  unique (user_id, chave)
);
create index if not exists gastos_data on financeiro.gastos (user_id, data desc);

-- Remetente → categoria (preenche sozinho nas próximas importações).
create table if not exists financeiro.regras (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  remetente text not null check (char_length(remetente) between 1 and 200),
  categoria text not null check (char_length(categoria) between 1 and 40),
  primary key (user_id, remetente)
);

alter table financeiro.gastos enable row level security;
alter table financeiro.regras enable row level security;
drop policy if exists gastos_meus on financeiro.gastos;
create policy gastos_meus on financeiro.gastos for all to authenticated
  using (user_id = auth.uid() and painel.tem_acesso('financeiro'))
  with check (user_id = auth.uid() and painel.tem_acesso('financeiro'));
drop policy if exists regras_minhas on financeiro.regras;
create policy regras_minhas on financeiro.regras for all to authenticated
  using (user_id = auth.uid() and painel.tem_acesso('financeiro'))
  with check (user_id = auth.uid() and painel.tem_acesso('financeiro'));
revoke all on financeiro.gastos, financeiro.regras from anon;
grant select, insert, update, delete on financeiro.gastos, financeiro.regras to authenticated;
