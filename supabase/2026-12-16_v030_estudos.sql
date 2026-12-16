-- Painel 0.3.0: módulo Estudos (matérias em cards; cursos do Notion sincronizados).
-- Rode no Supabase (projeto e-travel) > SQL Editor ANTES de publicar a função e o site. Pode rodar duas vezes.

create table if not exists painel.estudos_materias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 200),
  icone text check (char_length(icone) <= 16),
  notion_id text,                 -- preenchido só nos cursos que vêm do Notion
  notion_url text,
  criado timestamptz not null default now(),
  unique (user_id, notion_id)     -- vários nulos (matérias criadas aqui) são permitidos
);
alter table painel.estudos_materias enable row level security;
drop policy if exists estudos_minhas on painel.estudos_materias;
create policy estudos_minhas on painel.estudos_materias for all to authenticated
  using (user_id = auth.uid() and painel.tem_acesso('estudos'))
  with check (user_id = auth.uid() and painel.tem_acesso('estudos') and notion_id is null); -- Notion só pela função
grant select, insert, update, delete on painel.estudos_materias to authenticated;
grant all on painel.estudos_materias to service_role;
grant select on painel.masters to service_role;

insert into painel.modulos (id, nome, descricao, url, ordem) values
  ('estudos', 'Estudos', 'Cursos e matérias', null, 8)
on conflict (id) do update set nome = excluded.nome, descricao = excluded.descricao;

insert into painel.acessos (email, modulo) values ('feliperrios@gmail.com', 'estudos') on conflict do nothing;
