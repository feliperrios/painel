-- Painel 0.5.0: sem módulo liberado = sem painel; Agenda e Tela cheia liberadas por padrão para conta nova.
-- Rode no Supabase (projeto e-travel) > SQL Editor ANTES do push. Pode rodar duas vezes.

-- Novo módulo do catálogo (a tela cheia para tablet; aparece "Em breve" até a versão que a desenha)
insert into painel.modulos (id, nome, descricao, url, ordem) values
  ('telacheia', 'Tela cheia', 'Modo tablet', null, 9)
on conflict (id) do nothing;

-- Tem algum módulo liberado (ativo e dentro da validade)? O master sempre tem.
create or replace function painel.tem_algum_acesso()
returns boolean language sql stable security definer set search_path = '' as $$
  select painel.sou_master() or exists (
    select 1 from painel.acessos a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and a.ativo and (a.validade is null or a.validade >= current_date)
  );
$$;
revoke all on function painel.tem_algum_acesso() from public, anon;
grant execute on function painel.tem_algum_acesso() to authenticated;

-- Chamado pelo painel a cada entrada: conta que NUNCA teve acesso ganha Agenda + Tela cheia.
-- Quem já teve (mesmo bloqueado ou vencido) não ganha nada de novo: o bloqueio da Gerência vale.
create or replace function painel.entrar()
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if v_email = '' then return; end if;
  if not exists (select 1 from painel.acessos a where a.email = v_email) then
    insert into painel.acessos (email, modulo) values (v_email, 'agenda'), (v_email, 'telacheia')
    on conflict do nothing;
  end if;
end $$;
revoke all on function painel.entrar() from public, anon;
grant execute on function painel.entrar() to authenticated;

-- Agenda e To-do: só com algum módulo liberado (além de ser o dono).
drop policy if exists compromissos_meus on painel.compromissos;
create policy compromissos_meus on painel.compromissos for all to authenticated
  using (user_id = auth.uid() and painel.tem_algum_acesso())
  with check (user_id = auth.uid() and painel.tem_algum_acesso());
drop policy if exists tarefas_minhas on painel.tarefas;
create policy tarefas_minhas on painel.tarefas for all to authenticated
  using (user_id = auth.uid() and painel.tem_algum_acesso())
  with check (user_id = auth.uid() and painel.tem_algum_acesso());

-- Você também na Tela cheia
insert into painel.acessos (email, modulo) values ('feliperrios@gmail.com', 'telacheia') on conflict do nothing;
