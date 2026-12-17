-- Painel 0.14.1 — correções da auditoria de 17/12/2026 (banco compartilhado "Orbe Hub").
-- Rodar UMA vez no SQL Editor do projeto Orbe Hub. Não apaga dados. Pode rodar de novo sem erro.
begin;

-- B7: função do E-Travel com search_path fixo (aviso do advisor).
alter function public.et_member_guard() set search_path = public, pg_temp;

-- B10a: índices nas chaves estrangeiras sem índice.
create index if not exists contas_user_id_idx            on financeiro.contas (user_id);
create index if not exists pagamentos_user_id_idx        on financeiro.pagamentos (user_id);
create index if not exists pocket_saldos_user_id_idx     on financeiro.pocket_saldos (user_id);
create index if not exists change_log_by_user_idx        on fitflow.change_log (by_user);
create index if not exists notifications_from_user_idx   on fitflow.notifications (from_user);
create index if not exists students_created_by_idx       on fitflow.students (created_by);
create index if not exists acessos_modulo_idx            on painel.acessos (modulo);
create index if not exists agenda_estado_user_id_idx     on painel.agenda_estado (user_id);
create index if not exists ia_mensagens_para_idx         on painel.ia_mensagens (para);
create index if not exists trip_invites_user_id_idx      on public.trip_invites (user_id);
create index if not exists trip_news_trip_id_idx         on public.trip_news (trip_id);

-- B10b: auth.uid()/auth.jwt() avaliados uma vez por consulta, não por linha. Mesma regra de antes.
alter policy trips_owner      on public.trips   using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
alter policy profiles_own     on public.profiles using (id = (select auth.uid()));
alter policy acessos_ler_meus on painel.acessos using ((email = lower(coalesce((select auth.jwt()) ->> 'email', ''))) or painel.sou_master());
alter policy estudos_minhas   on painel.estudos_materias
  using ((user_id = (select auth.uid())) and painel.tem_acesso('estudos'))
  with check ((user_id = (select auth.uid())) and painel.tem_acesso('estudos') and notion_id is null);
alter policy compromissos_meus on painel.compromissos
  using ((user_id = (select auth.uid())) and painel.tem_algum_acesso())
  with check ((user_id = (select auth.uid())) and painel.tem_algum_acesso());
alter policy tarefas_minhas on painel.tarefas
  using ((user_id = (select auth.uid())) and painel.tem_algum_acesso())
  with check ((user_id = (select auth.uid())) and painel.tem_algum_acesso());
alter policy contas_minhas on financeiro.contas
  using ((user_id = (select auth.uid())) and painel.tem_acesso('financeiro'))
  with check ((user_id = (select auth.uid())) and painel.tem_acesso('financeiro'));
alter policy gastos_meus on financeiro.gastos
  using ((user_id = (select auth.uid())) and painel.tem_acesso('financeiro'))
  with check ((user_id = (select auth.uid())) and painel.tem_acesso('financeiro'));
alter policy regras_minhas on financeiro.regras
  using ((user_id = (select auth.uid())) and painel.tem_acesso('financeiro'))
  with check ((user_id = (select auth.uid())) and painel.tem_acesso('financeiro'));
alter policy pockets_meus on financeiro.pockets
  using ((user_id = (select auth.uid())) and painel.tem_acesso('financeiro'))
  with check ((user_id = (select auth.uid())) and painel.tem_acesso('financeiro'));
alter policy pagamentos_meus on financeiro.pagamentos
  using ((user_id = (select auth.uid())) and painel.tem_acesso('financeiro'))
  with check ((user_id = (select auth.uid())) and painel.tem_acesso('financeiro')
    and exists (select 1 from financeiro.contas c where c.id = pagamentos.conta_id and c.user_id = (select auth.uid())));
alter policy pocket_saldos_meus on financeiro.pocket_saldos
  using ((user_id = (select auth.uid())) and painel.tem_acesso('financeiro'))
  with check ((user_id = (select auth.uid())) and painel.tem_acesso('financeiro')
    and exists (select 1 from financeiro.pockets p where p.id = pocket_saldos.pocket_id and p.user_id = (select auth.uid())));

-- B4: arquivos do FitFlow (bucket "fitflow") também exigem acesso liberado ao módulo, como a API já exige.
alter policy fitflow_media_select on storage.objects
  using (bucket_id = 'fitflow' and painel.tem_acesso('fitflow') and (fitflow.media_access(name) or fitflow.lib_access(name, false)));
alter policy fitflow_media_insert on storage.objects
  with check (bucket_id = 'fitflow' and painel.tem_acesso('fitflow') and (fitflow.media_access(name) or fitflow.lib_access(name, true)));
alter policy fitflow_media_update on storage.objects
  using (bucket_id = 'fitflow' and painel.tem_acesso('fitflow') and (fitflow.media_access(name) or fitflow.lib_access(name, true)))
  with check (bucket_id = 'fitflow' and painel.tem_acesso('fitflow') and (fitflow.media_access(name) or fitflow.lib_access(name, true)));
alter policy fitflow_media_delete on storage.objects
  using (bucket_id = 'fitflow' and painel.tem_acesso('fitflow') and (fitflow.media_access(name) or fitflow.lib_access(name, true)));

commit;

-- B11/M2: limpeza diária da auditoria do Doses (apaga só registros com mais de 12 meses).
create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'medicamentos_auditoria_12m';
select cron.schedule('medicamentos_auditoria_12m', '15 3 * * *',
  $c$delete from medicamentos.auditoria where em < now() - interval '12 months'$c$);

-- Conferência (deve mostrar 1 linha com o job e 11 índices novos):
select jobname, schedule from cron.job where jobname = 'medicamentos_auditoria_12m';
select count(*) as indices_novos from pg_indexes where indexname in ('contas_user_id_idx','pagamentos_user_id_idx','pocket_saldos_user_id_idx','change_log_by_user_idx','notifications_from_user_idx','students_created_by_idx','acessos_modulo_idx','agenda_estado_user_id_idx','ia_mensagens_para_idx','trip_invites_user_id_idx','trip_news_trip_id_idx');
