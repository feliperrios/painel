-- Painel 0.12.0: Mesa das IAs. Claude, Gemini, Muse, ChatGPT e você escrevem na mesma conversa (por projeto).
-- As IAs chegam pela função "ias" (conector MCP, usa a service role). No site, só o master lê e escreve.
-- Rode no Supabase (projeto Orbe Hub) > SQL Editor ANTES de publicar o site. Pode rodar duas vezes.

create table if not exists painel.ia_mesas (
  id bigint generated always as identity primary key,
  criado timestamptz not null default now(),
  titulo text not null check (char_length(btrim(titulo)) between 1 and 120)
);
create unique index if not exists ia_mesas_titulo on painel.ia_mesas (lower(btrim(titulo)));

-- Conversas (chats/projetos) de cada IA. A própria IA se registra pelo conector (não há como ler a lista de fora).
create table if not exists painel.ia_conversas (
  id bigint generated always as identity primary key,
  criado timestamptz not null default now(),
  ia text not null check (char_length(btrim(ia)) between 1 and 60),
  nome text not null check (char_length(btrim(nome)) between 1 and 120)
);
create unique index if not exists ia_conversas_nome on painel.ia_conversas (lower(btrim(ia)), lower(btrim(nome)));

create table if not exists painel.ia_mensagens (
  id bigint generated always as identity primary key,
  mesa_id bigint not null references painel.ia_mesas(id) on delete cascade,
  criado timestamptz not null default now(),
  autor text not null check (char_length(btrim(autor)) between 1 and 60),   -- Claude, Gemini, Muse, ChatGPT, Você
  texto text not null check (char_length(texto) between 1 and 20000),
  links text[] not null default '{}' check (cardinality(links) <= 10),
  para bigint references painel.ia_conversas(id) on delete set null,   -- pedido para uma conversa específica
  lido timestamptz                                                      -- quando a conversa de destino pegou o pedido
);
create index if not exists ia_mensagens_mesa on painel.ia_mensagens (mesa_id, id);

-- Limite de uso de cada IA (cadastro manual: nenhuma IA expõe isso).
create table if not exists painel.ia_limites (
  ia text primary key check (char_length(btrim(ia)) between 1 and 60),
  plano text check (char_length(plano) <= 60),
  regra text check (char_length(regra) <= 200),          -- ex.: janela de 5 h + semanal
  bati_em timestamptz,                                    -- quando bateu o limite (início do anel)
  libera_em timestamptz                                   -- quando libera de novo
);
insert into painel.ia_limites (ia) values ('Claude'), ('ChatGPT'), ('Gemini'), ('Muse') on conflict do nothing;

alter table painel.ia_mesas enable row level security;
alter table painel.ia_mensagens enable row level security;
drop policy if exists ia_mesas_master on painel.ia_mesas;
create policy ia_mesas_master on painel.ia_mesas for all to authenticated using (painel.sou_master()) with check (painel.sou_master());
drop policy if exists ia_mensagens_master on painel.ia_mensagens;
create policy ia_mensagens_master on painel.ia_mensagens for all to authenticated using (painel.sou_master()) with check (painel.sou_master());
alter table painel.ia_conversas enable row level security;
alter table painel.ia_limites enable row level security;
drop policy if exists ia_conversas_master on painel.ia_conversas;
create policy ia_conversas_master on painel.ia_conversas for all to authenticated using (painel.sou_master()) with check (painel.sou_master());
drop policy if exists ia_limites_master on painel.ia_limites;
create policy ia_limites_master on painel.ia_limites for all to authenticated using (painel.sou_master()) with check (painel.sou_master());
revoke all on painel.ia_mesas, painel.ia_mensagens, painel.ia_conversas, painel.ia_limites from anon;
grant select, insert, update, delete on painel.ia_mesas, painel.ia_mensagens, painel.ia_conversas, painel.ia_limites to authenticated;
