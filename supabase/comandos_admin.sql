-- Painel Orbe Hub — comandos do dia a dia (SQL Editor do Supabase "e-travel").
-- Troque o e-mail (sempre minúsculo) e o módulo: fitflow, etravel, doses, meuchef, financeiro, agenda.

-- Liberar (pagou). validade null = sem prazo.
insert into painel.acessos (email, modulo, ativo, validade)
values ('cliente@exemplo.com', 'fitflow', true, '2027-01-31')
on conflict (email, modulo) do update set ativo = true, validade = excluded.validade;

-- Bloquear (não pagou). O card some; os dados ficam.
update painel.acessos set ativo = false where email = 'cliente@exemplo.com' and modulo = 'fitflow';

-- Ver quem tem o quê
select email, modulo, ativo, validade from painel.acessos order by email, modulo;

-- Vencendo nos próximos 7 dias
select email, modulo, validade from painel.acessos
where ativo and validade between current_date and current_date + 7 order by validade;

-- Publicar um módulo novo ("em breve" → abre): coloque a url
update painel.modulos set url = 'https://meuchef.orbehub.app' where id = 'meuchef';

-- Registrar uma ação de IA (o que cada IA deve rodar ao mexer em algo seu)
insert into painel.ia_registros (ia, projeto, acao, detalhe)
values ('Claude', 'Painel', 'Criou o Painel 0.1.0', 'schema painel, módulos, acessos, agenda, to-do, gerência, IAs');

-- Últimos 50 registros
select criado, ia, projeto, acao from painel.ia_registros order by criado desc limit 50;
