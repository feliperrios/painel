# Ligar a Agenda do painel ao Google Agenda (0.2.0)

Uma vez só. Dá para fazer pelo iPad. Faça na ordem.

## 1. Banco (Supabase, projeto e-travel)
SQL Editor → New query → cole o arquivo `supabase/2026-12-16_v020_agenda_google.sql` (GitHub feliperrios/painel) → Run.
Resultado esperado: "Success. No rows returned".

## 2. Função no servidor (Supabase)
Edge Functions → Deploy a new function → **Via Editor**.
- Nome: `agenda`
- Apague o exemplo e cole o arquivo `supabase/functions/agenda/index.ts` (no GitHub: abra o arquivo → botão "Raw" → copie tudo).
- Deploy.
- Na função `agenda` → Details (ou Settings) → **desligue "Enforce JWT verification"** → Save.
  (O Google volta para a função sem login; a própria função confere o login nas outras ações.)

## 3. Google Cloud (o mesmo projeto do login com Google)
console.cloud.google.com
1. APIs & Services → Library → procure **Google Calendar API** → Enable.
2. Google Auth Platform → **Data access** → Add or remove scopes → marque `.../auth/calendar.events` → Update → Save.
3. Google Auth Platform → **Audience**: se estiver em "Testing", em Test users adicione o seu e-mail.
4. Google Auth Platform → **Clients** → o cliente "Web" usado pelo Supabase → Authorized redirect URIs → Add URI:
   `https://urywqfzfzetznmbjlphd.supabase.co/functions/v1/agenda` → Save.
5. Nesse mesmo cliente copie o **Client ID**. Para o **Client secret**: use o que está em Supabase → Authentication → Sign In / Providers → Google, ou crie um novo em "Add secret" (o antigo continua valendo).

## 4. Segredos da função (Supabase)
Edge Functions → **Secrets** → adicione:
- `GOOGLE_CLIENT_ID` = Client ID
- `GOOGLE_CLIENT_SECRET` = Client secret
Save.

## 5. Ligar
painel.orbehub.app → embaixo do calendário → **Ligar** → escolha sua conta Google → permita a agenda.
Se aparecer "O Google não verificou este app": Avançado → Continuar (o app é seu).
Volta para o painel com "Google Agenda ligado!".

## Como funciona
- Sincroniza ao abrir o painel, ao marcar compromisso e no botão "Sincronizar".
- Agenda principal do Google, de ontem até 1 ano à frente. Compromissos do Google têm a linha azul.
- Apagar no painel apaga no Google; apagar no Google some do painel na próxima sincronização.
- "Desligar" tira o acesso; os eventos continuam no Google.
- O token do Google fica só no servidor (tabela `painel.agenda_contas`, sem acesso pelo site).
