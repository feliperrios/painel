# Painel Orbe Hub — notas de versão

## 0.16.2 beta — 18/12/2026
- Conferir extrato no celular (≤700px): linhas da tabela viram cartões em grid (caixinha | data + × / descrição / categoria + valor); antes as colunas passavam da tela e descrição/valor sumiam.
- Conferência pendente também no banco: tabela `financeiro.rascunhos` (1 linha por pessoa, jsonb), enviada 1 s após cada mudança e ao sair da tela; ao abrir vale o mais recente entre banco e aparelho (campo `em`). SQL `2026-12-18_v110_rascunho_extrato.sql` ANTES do merge.
- "Salvar todos/marcados sem categoria": grava com a categoria que já tiver (regra) ou "Sem categoria", sem criar regra de remetente.

## 0.16.1 beta — 18/12/2026
- Gastos: coluna "No gráfico" (caixinha) em TODOS os lançamentos, não só nas categorias "interna" (pedido do Felipe). Usa a mesma coluna `no_grafico` do SQL v100; sem SQL novo.

## 0.16.0 beta — 18/12/2026
- CRÍTICO: "+ Conta" com o formulário aberto zerava a conta digitada. Agora o formulário vira rascunho em localStorage `orbe_fin_conta_<uid>` (sobrevive a troca de aba/recarregar); "+ Conta" com conta nova aberta só foca o formulário; abrir outra conta ou Cancelar com dados alterados pede confirmação.
- Contas a vencer: editar abre a caixa logo abaixo da linha da conta (nome ou ✎; conta fora da lista/nova fica no topo); cabeçalhos clicáveis ordenam (2º clique inverte, `aria-sort`).
- Contas a vencer: coluna "Data fim" (MM/AAAA; "uma vez" = mês da conta; sem fim = "sem fim"), ordenável; saiu o " até" da coluna Repete.
- Gastos: categorias que contêm "interna" ganham a caixinha "no gráfico"; desmarcada, o gasto sai do gráfico e dos totais do Resumo. SQL `2026-12-18_v100_no_grafico.sql` (coluna `financeiro.gastos.no_grafico`) ANTES do merge.

## 0.15.0 beta — 18/12/2026
- Início: cards ordenados pelos mais abertos (contagem por pessoa em localStorage `orbe_painel_usos_<uid>`, por aparelho; empate mantém a ordem do catálogo; o 1º card grande é o mais usado). Reabrir o módulo já aberto não conta.
- Barra lateral: módulos em ordem alfabética no idioma escolhido (`localeCompare(LANG)`).
- Botão Tela cheia no topo do módulo aberto: tenta a tela cheia do navegador e o quadro do módulo cobre a janela (`.bn.main.cheia`; no iPhone, sem API de tela cheia, só o quadro). Sai pelo botão no canto, Esc, ou ao voltar ao Início. Sem SQL.
- App.jsx dividido por telas (padrão para todos os apps): `comum.jsx` (api, ícones, cores, datas), `Agenda.jsx` (Agenda/To-do), `Gerencia.jsx`, `Estudos.jsx`, `TelaCheia.jsx`. Financeiro, IAs, Gerência, Estudos e Tela cheia carregam sob demanda (`React.lazy` + `Suspense`): bundle inicial 346 → 280 kB.

## 0.14.1 beta — 17/12/2026
- Auditoria 17/12: `vercel.json` com cabeçalhos (CSP `frame-ancestors 'none'`, X-Frame-Options DENY, nosniff, Referrer-Policy) — ninguém embute o Painel; o Painel continua embutindo os apps. `package.json` alinhado com version.js.
- SQL `2026-12-17_v090_auditoria.sql` (banco Orbe Hub): search_path fixo em `et_member_guard`; 11 índices em chaves estrangeiras; 12 políticas RLS com `(select auth.uid())`/`(select auth.jwt())` (mesma regra, avaliada 1x por consulta); políticas do bucket `fitflow` exigem `painel.tem_acesso('fitflow')`; pg_cron + job diário `medicamentos_auditoria_12m` (Doses, retenção 12 meses).
- Função `ias` deve ser apagada no Supabase (Mesa cancelada); código fica em supabase/functions/ias para voltar.

## 0.14.0 beta — 17/12/2026
- PT/EN em todos os módulos internos (Início, Agenda, To-do, Gerência, IAs, Estudos, Financeiro, Tela cheia, login, erros do servidor). `src/i18n.js` (`t("texto em PT", ...valores)`, mesmo esquema do FitFlow) + `src/i18n_en.js` (chave = texto em português; o que faltar fica em PT). Idioma: escolha salva em localStorage `orbe_painel_lang`; sem escolha, segue o navegador (pt → PT, outro → EN). Trocar recarrega a página. Datas seguem o idioma; valores em dinheiro continuam no formato 930,00 (é o formato que os campos aceitam). Nomes/descrições dos módulos e categorias padrão do Financeiro traduzidos só na tela (o banco segue em PT).
- Modo claro/escuro: visual opção 5 "papel" (SaaS_Central/visual/tema/): creme #f7f5ef, texto #1c1a16, destaque preto com lima. Botões PT|EN + lua/sol no topo (no celular estreito a versão sai do topo e fica no menu da conta). Tema salvo em localStorage `orbe_painel_tema` (padrão escuro), via `data-tema` no `<html>` e variáveis CSS (--s0/--s3/--bd2/--on-li/--hv/--ok/--bad/--warn). Cores dos módulos têm tons escuros no claro (COR_CLARO).
- Apps em iframe (FitFlow, E-Travel, Doses) não recebem idioma/tema do painel (cada um guarda o seu); anotado em SaaS_Central/PENDENCIAS.md. Sem SQL.

## 0.13.1 beta — 17/12/2026
- `.gas-in.num` com fonte 16px (herdava `.num` 30px dos cards no celular; 16px evita zoom do iOS). Print dos pockets: nome + etiqueta "novo" na mesma linha (`.res-nome`), checkbox lima. Vale também para valores em Gastos e metas.

## 0.13.0 beta — 17/12/2026
- Topo: link para https://orbehub.app (nova aba, globo + texto; no celular só o globo). Sem SQL.

## 0.12.1 beta — 17/12/2026
- Felipe cancelou a Mesa das IAs "por hora": IAs volta a ser só Registros (src/IAs.jsx); Agenda/To-do voltam na tela de IAs; CSS da mesa removido. Mantidos no repo para voltar depois: SQL v080 (tabelas ia_mesas, ia_conversas, ia_mensagens, ia_limites, dados intactos), supabase/functions/ias e docs/IAS_MESA.md. Sem SQL.

## 0.12.0 beta — 17/12/2026
- IAs (src/IAs.jsx, saiu do App.jsx): abas Mesa | Registros. Mesa = linha do tempo (visual opção 3, SaaS_Central/visual/mesa/) com filtro por autor, miniaturas para links de imagem, envio como "Você" com destino opcional (conversa). Coluna à direita = tela 5 (sem caixas): card por IA com anel de limite (opção 1 dos limites; cheio = disponível, vermelho esvaziando de bati_em até libera_em), edição manual de plano/regra/libera_em e select das conversas registradas. Agenda/To-do escondidos no desktop nessa tela.
- Função `ias` (conector MCP Streamable HTTP, só JSON, chave ?k= = segredo MESA_CHAVE, verify JWT off): listar_mesas, ler_mesa, escrever_na_mesa (cria mesa; para_ia/para_conversa; grava também em ia_registros), registrar_conversa, ver_pedidos (marca lido). Passos em docs/IAS_MESA.md.
- SQL `2026-12-17_v080_mesa_ias.sql`: ia_mesas, ia_conversas, ia_mensagens (para, lido), ia_limites; RLS só master.

## 0.11.2 beta — 17/12/2026
- Celular: `.bn.main.app` com `flex: none` (o `flex: 1` de `.open .main` em coluna de altura auto ignorava o height e travava em min-height 480px). Volta para 100dvh - 190px. Vale para todo módulo em iframe.

## 0.11.1 beta — 16/12/2026
- lerPockets: tira caracteres que não são letra no início do nome (ícone lido como "=" ou "0]") e ignora All Savings & Funds, Borrowed e Personal loan. Limpeza dos pockets já salvos: SaaS_Financeiro/sql/2026-12-16_limpar_pockets.sql.
- Resumo: meta do pocket = meta manual ou, se vazia, soma das contas EUR do mês com categoria igual ao nome do pocket (contas em R$ ficam fora).
- Celular: quadro do app (iframe) com height calc(100vh - 230px) em vez de 100dvh - 190px (vão embaixo no Safari iOS).

## 0.11.0 beta — 16/12/2026
- Financeiro: abas Resumo | Contas a vencer | Gastos | Regras e metas (src/Resumo.jsx). Resumo = visual opção 4 bento (SaaS_Financeiro/visual/resumo/): rosca SVG das saídas em € (top 5 + Outros), Entradas, Saídas, Contas a pagar (não pagas do mês, € + R$), pockets com barra de meta. Print dos pockets: OCR (lerPockets em csv.js) → conferência editável → upsert financeiro.pockets (user_id,nome) + linha em pocket_saldos. Regras e metas: meta por pocket (PATCH no blur), apagar pocket; "Regras" é espaço reservado.
- Contas a vencer: máscara de valor (centavos pela direita) e select com 40px de altura igual aos campos.
- SQL `2026-12-16_v070_pockets.sql` (pockets, pocket_saldos, RLS). Rodar depois do v060.

## 0.10.2 beta — 16/12/2026
- Conferir extrato: `.gas-topo` sticky (título, status, + CSV/+ Prints compactos, seletor). Sem botão Registrar: cada categorização grava na hora (upsert merge por user_id,chave + regra); automáticos (regra/Entrada, não-print) gravados ao ler; Ignorar apaga se já salvo; × em salvo pede confirmação e apaga. Pendentes em localStorage `orbe_fin_rascunho_<user id>` ("Continuar conferência (N)"). Mesmo remetente sem categoria acompanha. Sem SQL.

## 0.10.1 beta — 16/12/2026
- Gastos: cards de categoria viram caixa de seleção (`Seletor`): ordem alfabética, 10 opções visíveis com rolagem, "+ Nova categoria" fixa no fim, × exclui a categoria (apaga as regras dela; gastos mantêm o rótulo). Filtro com "Todas as categorias" e "× tirar filtro". Lista de categorias em `user_metadata.financeiro_categorias` (sem SQL).

## 0.10.0 beta — 16/12/2026
- Financeiro: abas Contas a vencer | Gastos (src/Gastos.jsx). Importar: CSV do Revolut (src/csv.js, só COMPLETED, valor = Amount − Fee, chave de linha evita duplicar) e prints (OCR Tesseract.js no navegador, import dinâmico; baixa o motor e o idioma "eng" da CDN na 1ª vez; linhas do print são editáveis e marcadas "talvez já registrado" se já há gasto com mesma data e valor). Visual: lista estilo opção 1 + cards de categoria da opção 4 (SaaS_Financeiro/visual/importar/). Categoria "Ignorar" não registra mas guarda a regra. Regras remetente → categoria (maiúsculas, sem números) gravadas ao registrar e ao trocar a categoria de um gasto.
- Exportar período: CSV com BOM, ";" e vírgula decimal (Excel pt-BR), sem os "Ignorar".
- SQL `2026-12-16_v060_gastos.sql` (financeiro.gastos, financeiro.regras, RLS tem_acesso). Rodar depois do v050.

## 0.9.0 beta — 16/12/2026
- Módulo Financeiro, 1ª parte: contas a vencer (src/Financeiro.jsx). Visual: tabela (opção 5) + cards Atrasadas/A vencer/Pagas (opção 3) que filtram (SaaS_Financeiro/visual/). Contas com repetição mensal/2/3/6 meses/anual/única, início e fim (AAAA-MM); pagamento marcado por mês. Totais separados em € e R$.
- SQL `2026-12-16_v050_financeiro.sql` (schema `financeiro`: contas, pagamentos; RLS com painel.tem_acesso('financeiro')). Adicionar `financeiro` em Data API > Exposed schemas. `api.db` aceita `{ schema }`.

## 0.8.1 beta — 16/12/2026
- Botão no topo (direita) para esconder/mostrar a coluna Agenda/To-do em qualquer módulo, no computador; guardado em localStorage `orbe_painel_semlado`. O botão «/» do Estudos usa o mesmo estado.

## 0.8.0 beta — 16/12/2026
- Botões de módulos do topo (cortavam com muitos módulos) viram barra lateral (visual opção 2, SaaS_Central/visual/topo/), com botão ao lado do logo para recolher/mostrar; escolha guardada em localStorage `orbe_painel_lateral`. No celular a barra começa recolhida e abre por cima (fecha ao escolher um módulo ou tocar fora). Nome do módulo aberto no topo.

## 0.7.0 beta — 16/12/2026
- Login único com o FitFlow 1.6.0 (mesmo Supabase): o FitFlow embutido pede `orbe:pedir-sessao` por postMessage e o painel responde `orbe:sessao` com `{ access_token, expires_at }` (renovado se preciso). Só para origens em `APPS_LOGIN_UNICO` (hoje https://fitflow.orbehub.app); o refresh token nunca sai do painel. Sem SQL.

## 0.6.0 beta — 16/12/2026
- Módulo Tela cheia: caixinhas por módulo liberado (+ To-do); escolha salva em `user_metadata.painel_telacheia` (sem SQL). "Abrir tela cheia" usa a tela cheia do navegador quando existe e mostra os marcados em mosaico automático (1, 2, 2×2, 3 colunas) com relógio; apps com endereço em quadro, Agenda com calendário, Estudos/IAs com a própria tela.

## 0.5.0 beta — 16/12/2026
- SQL `2026-12-16_v040_acesso_padrao.sql`: módulo `telacheia` no catálogo; `painel.tem_algum_acesso()`; `painel.entrar()` (conta que nunca teve acesso ganha agenda + telacheia; bloqueio da Gerência continua valendo); RLS de compromissos/tarefas exige algum módulo liberado.
- Tela "Acesso não liberado" para quem não tem módulo (master nunca). Função `agenda` recusa (403) quem não tem módulo — publicar a função de novo.

## 0.4.1 beta — 16/12/2026
- Estudos (computador): botão « / » à esquerda da barra do editor recolhe a lista de cursos; à direita recolhe Agenda e To-do (estado não é salvo; no celular já são abas).

## 0.4.0 beta — 16/12/2026
- Estudos visual opção 3 (lista + editor): cursos à esquerda, conteúdo da página do Notion à direita, com trilha para subpáginas.
- Função `estudos` ganhou `ler` (blocos até 3 níveis: texto rico, listas, to-do, callout, toggle, citação, tabela, colunas, código, imagem, subpáginas) e `salvar` (PATCH do rich_text/checked dos blocos alterados + parágrafos novos no fim). Bloco editado volta como texto simples (perde negrito/links daquele bloco). Também aceita NOTION_PAGINA como link/id com hífens e mostra a mensagem de erro do Notion.
- Campo do topo da lista vira busca (sem acento/maiúsculas); "+ Criar matéria" abre caixa (modal) com o nome.
- Exige republicar a função `estudos` (swift-action) no Supabase. Sem SQL.

## 0.3.3 beta — 16/12/2026
- Estudos chamava `/functions/v1/estudos`, mas a função foi publicada com o endereço (slug) `swift-action` (nome de exibição "estudos"): 404 sem CORS aparecia como "Sem conexão". Site passa a chamar `swift-action`.

## 0.3.2 beta — 16/12/2026
- Título da aba: "Painel Orbe Hub".

## 0.3.1 beta — 16/12/2026
- Favicon em PNG 32px + favicon.ico + apple-touch-icon 180px (Safari ignora o SVG e mostrava o ícone do site da Orbe).

## 0.3.0 beta — 16/12/2026
- Módulo Estudos (visual opção 1, grade de cards): tabela `painel.estudos_materias` (RLS por dono + `tem_acesso('estudos')`), "+ Criar matéria" e apagar matérias criadas no painel. SQL `2026-12-16_v030_estudos.sql`.
- Cursos do Notion: função `estudos` lê as subpáginas da página "Meus cursos" (ignora "Revisor" e o índice), grava/atualiza e remove os que saíram do Notion. Só o master sincroniza. Sincroniza ao abrir o módulo e ao tocar no aviso "Sincronizado com o Notion". Passo a passo: `docs/NOTION_ESTUDOS.md`.

## 0.2.2 beta — 16/12/2026
- Removida a barra do topo do app embutido ("Entrar pela aba nova"/"Recarregar") e a recarga ao voltar: com o FitFlow 1.5.9 o login com Google já abre aba nova e o quadro entra sozinho.

## 0.2.1 beta — 16/12/2026
- Quadro do app preso no 403 do Google: botão "Recarregar"; e se o quadro saiu da página inicial (onLoad > 1), recarrega sozinho ao voltar para a aba do painel.

## 0.2.0 beta — 16/12/2026
- Google Agenda nos dois sentidos (agenda principal, de ontem até 1 ano): função `agenda` (Supabase Edge Function, OAuth próprio com refresh token guardado só no servidor em `painel.agenda_contas`), SQL `2026-12-16_v020_agenda_google.sql`.
- Sincroniza ao abrir o painel, ao marcar compromisso e pelo botão "Sincronizar". Apagar um compromisso do Google apaga nos dois lados. Eventos de dia inteiro aparecem como "dia".
- Apple (iCloud) fica para a próxima versão.

## 0.1.4 beta — 16/12/2026
- Barra do app embutido: aviso visível também no celular para não usar o botão do Google dentro do quadro (Google dá 403 em iframe); botão principal "Entrar pela aba nova"; ao voltar para o painel o quadro recarrega uma vez.

## 0.1.3 beta — 16/12/2026
- iPhone: iframe do módulo ficava baixo (Safari ignora flex:1 em iframe); agora fica em posição absoluta ocupando o quadro inteiro; altura usa 100dvh.

## 0.1.2 beta — 16/12/2026
- Agenda lateral = mini-calendário (estilo Google Agenda): grade do mês, navegação de mês, hoje em lima, ponto nos dias com compromisso; clicar num dia lista e adiciona compromissos naquele dia.

## 0.1.1 beta — 16/12/2026
- Módulo com endereço abre num quadro (iframe) na área principal, com Agenda/To-do ao lado; botão "Abrir em nova aba" para o 1º login com Google (Google bloqueia login dentro de quadro).
- Erro de carregamento aparece na tela (com "Tentar de novo") em vez de "nenhum módulo".
- Favicon próprio (bento lima).

## 0.1.0 beta — 16/12/2026
- Primeira versão: login Google, cards Bento dos módulos liberados (tabela `painel.acessos`).
- Card aberto: painel do módulo + coluna Agenda (em cima) e To-do (embaixo); no celular, abas Módulo/Agenda/To-do.
- Agenda e To-do na conta (`painel.compromissos`, `painel.tarefas`, RLS por usuário).
- Gerência (só `painel.masters`), visual "ficha por usuário": lista de pessoas com alerta de vencimento, ficha com liga/desliga, validade, remover, bloquear tudo, histórico (`painel.acessos_log`, por trigger) e catálogo de módulos (criar/editar nome, descrição, endereço).
- IAs (só master): lê `painel.ia_registros`, gravada pelas IAs via SQL/serviço.
- Função única `painel.tem_acesso(modulo)` para os módulos usarem nas regras.
- SQL: `supabase/2026-12-16_v010_painel.sql`.
