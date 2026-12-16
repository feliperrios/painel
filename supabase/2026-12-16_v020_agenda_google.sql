-- Painel 0.2.0: Agenda sincronizada com o Google Agenda.
-- Rode no Supabase (projeto e-travel) > SQL Editor ANTES de publicar a função e o site. Pode rodar duas vezes.

-- Compromisso vindo do Google (ou já enviado para lá) guarda o id do evento.
alter table painel.compromissos add column if not exists google_id text;
alter table painel.compromissos add column if not exists dia_todo boolean not null default false;
create unique index if not exists compromissos_google on painel.compromissos (user_id, google_id); -- vários nulos são permitidos

-- Contas ligadas (token do Google). Só a função do servidor lê: RLS ligado e NENHUMA regra para usuários.
create table if not exists painel.agenda_contas (
  user_id uuid not null references auth.users(id) on delete cascade,
  provedor text not null check (provedor in ('google', 'apple')),
  refresh_token text not null,
  conta text,
  criado timestamptz not null default now(),
  primary key (user_id, provedor)
);
alter table painel.agenda_contas enable row level security;
revoke all on painel.agenda_contas from anon, authenticated;

-- "state" do login do Google (vale 10 minutos), também só para a função.
create table if not exists painel.agenda_estado (
  estado text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  criado timestamptz not null default now()
);
alter table painel.agenda_estado enable row level security;
revoke all on painel.agenda_estado from anon, authenticated;

grant usage on schema painel to service_role;
grant all on painel.agenda_contas, painel.agenda_estado, painel.compromissos to service_role;
