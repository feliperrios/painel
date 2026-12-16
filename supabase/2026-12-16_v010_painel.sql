-- Painel Orbe Hub 0.1.0 — rodar UMA vez no Supabase "e-travel" (SQL Editor) ANTES do push.
-- Cria o schema "painel": módulos, acessos (liberados por você via SQL), agenda e to-do de cada pessoa.
-- Não mexe em nada do E-Travel, Doses, estoque ou financeiro.

create schema if not exists painel;
grant usage on schema painel to anon, authenticated;

-- Masters (poder total: Gerência). Só muda pelo SQL Editor.
create table if not exists painel.masters (email text primary key check (email = lower(email)));
alter table painel.masters enable row level security;
-- sem policies: ninguém lê/escreve pela API; só a função abaixo consulta.

create or replace function painel.sou_master()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from painel.masters m where m.email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function painel.sou_master() from public, anon;
grant execute on function painel.sou_master() to authenticated;

-- Lista de contas para a Gerência (só master recebe linhas).
drop function if exists painel.usuarios();
create or replace function painel.usuarios()
returns table (email text, nome text, criado timestamptz, ultimo_login timestamptz)
language sql stable security definer set search_path = '' as $$
  select lower(u.email::text), coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''), u.created_at, u.last_sign_in_at from auth.users u
  where painel.sou_master() and u.email is not null order by 1;
$$;
revoke all on function painel.usuarios() from public, anon;
grant execute on function painel.usuarios() to authenticated;


-- Módulos (catálogo). url vazia = "em breve".
create table if not exists painel.modulos (
  id text primary key,
  nome text not null,
  descricao text,
  url text,
  ordem int not null default 0
);
alter table painel.modulos enable row level security;
drop policy if exists modulos_ler on painel.modulos;
create policy modulos_ler on painel.modulos for select to authenticated using (true);
drop policy if exists modulos_master on painel.modulos;
create policy modulos_master on painel.modulos for update to authenticated
  using (painel.sou_master()) with check (painel.sou_master());
drop policy if exists modulos_master_novo on painel.modulos;
create policy modulos_master_novo on painel.modulos for insert to authenticated
  with check (painel.sou_master());

-- Acessos por e-mail (dá para liberar antes da pessoa entrar pela 1ª vez).
-- ativo=false esconde o card e bloqueia; nada é apagado.
create table if not exists painel.acessos (
  email text not null check (email = lower(email)),
  modulo text not null references painel.modulos(id) on delete cascade,
  ativo boolean not null default true,
  validade date,
  criado timestamptz not null default now(),
  primary key (email, modulo)
);
alter table painel.acessos enable row level security;
drop policy if exists acessos_ler_meus on painel.acessos;
create policy acessos_ler_meus on painel.acessos for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) or painel.sou_master());
-- Liberar/bloquear/apagar: só master (tela Gerência) ou SQL Editor.
drop policy if exists acessos_master on painel.acessos;
create policy acessos_master on painel.acessos for all to authenticated
  using (painel.sou_master()) with check (painel.sou_master());

-- Checagem única (tela + RLS dos módulos): ativo e dentro da validade.
create or replace function painel.tem_acesso(p_modulo text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from painel.acessos a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and a.modulo = p_modulo and a.ativo
      and (a.validade is null or a.validade >= current_date)
  );
$$;
revoke all on function painel.tem_acesso(text) from public, anon;
grant execute on function painel.tem_acesso(text) to authenticated;

-- Histórico de acessos (gravado automaticamente a cada mudança; só master lê).
create table if not exists painel.acessos_log (
  id bigint generated always as identity primary key,
  quando timestamptz not null default now(),
  email text not null,
  modulo text not null,
  acao text not null,              -- liberado | bloqueado | reativado | validade | removido
  validade date,
  por text                         -- quem fez (e-mail) ou 'sql'
);
create index if not exists acessos_log_email on painel.acessos_log (email, quando desc);
alter table painel.acessos_log enable row level security;
drop policy if exists acessos_log_master on painel.acessos_log;
create policy acessos_log_master on painel.acessos_log for select to authenticated using (painel.sou_master());
grant select on painel.acessos_log to authenticated;

create or replace function painel.log_acessos() returns trigger
language plpgsql security definer set search_path = '' as $$
declare quem text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'sql');
begin
  if tg_op = 'INSERT' then
    insert into painel.acessos_log (email, modulo, acao, validade, por) values (new.email, new.modulo, case when new.ativo then 'liberado' else 'bloqueado' end, new.validade, quem);
  elsif tg_op = 'UPDATE' then
    if new.ativo is distinct from old.ativo then
      insert into painel.acessos_log (email, modulo, acao, validade, por) values (new.email, new.modulo, case when new.ativo then 'reativado' else 'bloqueado' end, new.validade, quem);
    end if;
    if new.validade is distinct from old.validade then
      insert into painel.acessos_log (email, modulo, acao, validade, por) values (new.email, new.modulo, 'validade', new.validade, quem);
    end if;
  else
    insert into painel.acessos_log (email, modulo, acao, validade, por) values (old.email, old.modulo, 'removido', old.validade, quem);
  end if;
  return null;
end $$;
revoke all on function painel.log_acessos() from public, anon, authenticated;
drop trigger if exists acessos_log_trg on painel.acessos;
create trigger acessos_log_trg after insert or update or delete on painel.acessos
  for each row execute function painel.log_acessos();

-- Agenda (coluna da direita + módulo Agenda)
create table if not exists painel.compromissos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  quando timestamptz not null,
  titulo text not null check (char_length(titulo) between 1 and 200),
  criado timestamptz not null default now()
);
create index if not exists compromissos_user_quando on painel.compromissos (user_id, quando);
alter table painel.compromissos enable row level security;
drop policy if exists compromissos_meus on painel.compromissos;
create policy compromissos_meus on painel.compromissos for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- To-do
create table if not exists painel.tarefas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 200),
  feito boolean not null default false,
  criado timestamptz not null default now()
);
create index if not exists tarefas_user on painel.tarefas (user_id, criado);
alter table painel.tarefas enable row level security;
drop policy if exists tarefas_minhas on painel.tarefas;
create policy tarefas_minhas on painel.tarefas for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Módulo IAs: registro de tudo que as IAs fazem nos seus projetos.
-- Quem grava: as IAs, pelo SQL Editor ou conexão de serviço (ex.: Supabase MCP). A tela não grava.
-- Quem lê: só master (você), pela tela "IAs".
create table if not exists painel.ia_registros (
  id bigint generated always as identity primary key,
  criado timestamptz not null default now(),
  ia text not null check (char_length(ia) between 1 and 60),          -- ex.: Claude, ChatGPT
  projeto text check (char_length(projeto) <= 80),                    -- ex.: FitFlow, E-Travel, Painel
  acao text not null check (char_length(acao) between 1 and 300),     -- resumo do que foi feito
  detalhe text check (char_length(detalhe) <= 5000)
);
create index if not exists ia_registros_criado on painel.ia_registros (criado desc);
alter table painel.ia_registros enable row level security;
drop policy if exists ia_registros_master on painel.ia_registros;
create policy ia_registros_master on painel.ia_registros for select to authenticated using (painel.sou_master());
grant select on painel.ia_registros to authenticated;

grant select, insert, update on painel.modulos to authenticated;
grant select, insert, update, delete on painel.acessos to authenticated;
grant select, insert, update, delete on painel.compromissos, painel.tarefas to authenticated;

-- Catálogo inicial
insert into painel.modulos (id, nome, descricao, url, ordem) values
  ('fitflow',    'FitFlow',    'Treinos e dieta',     'https://fitflow.orbehub.app',  1),
  ('etravel',    'E-Travel',   'Viagens e roteiros',  'https://e-travel.orbehub.app', 2),
  ('doses',      'Doses',      'Medicamentos',        'https://doses.orbehub.app',    3),
  ('meuchef',    'Meu Chef',   'Cozinha e receitas',  null,                           4),
  ('financeiro', 'Financeiro', 'Contas a pagar',      null,                           5),
  ('agenda',     'Agenda',     'Compromissos',        null,                           6),
  ('ias',        'IAs',        'Registro das IAs',    null,                           7)
on conflict (id) do update set nome = excluded.nome, descricao = excluded.descricao, ordem = excluded.ordem;

-- Você (master) com todos os módulos
insert into painel.acessos (email, modulo)
select 'feliperrios@gmail.com', id from painel.modulos
on conflict do nothing;

insert into painel.masters (email) values ('feliperrios@gmail.com') on conflict do nothing;
