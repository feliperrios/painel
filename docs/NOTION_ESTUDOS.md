# Ligar o módulo Estudos ao Notion (0.3.0)

Uma vez só. Dá para fazer pelo iPad. Faça na ordem.

## 1. Banco (Supabase, projeto e-travel)
SQL Editor → New query → cole o arquivo `supabase/2026-12-16_v030_estudos.sql` (GitHub feliperrios/painel) → Run.
Resultado esperado: "Success. No rows returned".

## 2. Integração no Notion
1. Abra https://www.notion.so/profile/integrations → **New integration**.
   - Nome: `Painel Orbe Hub`. Workspace: o seu. Tipo: **Internal**. Save.
2. Na aba **Configuration**, em Capabilities deixe só **Read content**. Save.
3. Copie o **Internal Integration Secret** (começa com `ntn_`).
4. Abra a página **Meus cursos** no Notion → menu `•••` (canto de cima) → **Connections** → procure `Painel Orbe Hub` → Confirm.
   (Isso libera só essa página e as subpáginas dela.)

## 3. Segredos da função (Supabase)
Edge Functions → **Secrets** → adicione:
- `NOTION_TOKEN` = o secret copiado no passo 2.3
- `NOTION_PAGINA` = `41cdbe384eda8130bf53f3439028edd0`
Save.

## 4. Função no servidor (Supabase)
Edge Functions → Deploy a new function → **Via Editor**.
- Nome: `estudos`
- Apague o exemplo e cole o arquivo `supabase/functions/estudos/index.ts` (no GitHub: abra o arquivo → "Raw" → copie tudo).
- Deploy. (Pode deixar "Enforce JWT verification" ligado.)

## 5. Pronto
painel.orbehub.app → card **Estudos**. Os cursos aparecem sozinhos; o aviso "Sincronizado com o Notion" mostra a hora. Toque nele para sincronizar de novo.

## Como funciona
- Cada subpágina de "Meus cursos" vira um card, com o ícone da página e o botão "Notion ↗". "Revisor" e o índice ficam de fora.
- Curso novo no Notion aparece na próxima sincronização; página apagada/movida some do painel.
- "+ Criar matéria" cria uma matéria só no painel (não vai para o Notion).
- Só você (master) sincroniza: o token é da sua conta Notion e fica só no servidor.
