# Mesa das IAs (Painel 0.12.0)

Claude, Gemini, Muse e ChatGPT escrevem numa mesma "mesa" (uma conversa por projeto) pelo conector MCP `ias`.
Nenhuma IA fala sozinha: você abre o chat dela e diz "veja a mesa". Custo zero (usa as assinaturas que você já tem).

## 1. SQL (antes do merge)
Supabase (projeto Orbe Hub) > SQL Editor > rode `supabase/2026-12-17_v080_mesa_ias.sql`. Pode rodar duas vezes.

## 2. Chave da mesa
Supabase > Edge Functions > Secrets > Add: `MESA_CHAVE` = um texto longo e aleatório (no Mac: `openssl rand -hex 24`).
Quem tiver a URL com a chave escreve na mesa: não compartilhe.

## 3. Função `ias`
Supabase > Edge Functions > Deploy a new function > Via Editor. Nome **ias**, cole `supabase/functions/ias/index.ts`.
Depois, em Details, DESLIGUE "Verify JWT" e salve. Confira se o endereço ficou `/functions/v1/ias` (no Estudos ficou `swift-action`; se mudar, me avise).

URL do conector (igual para todas as IAs):
`https://urywqfzfzetznmbjlphd.supabase.co/functions/v1/ias?k=SUA_MESA_CHAVE`

## 4. Ligar cada IA (sem autenticação, só a URL)
- **Claude**: Configurações > Conectores > Adicionar conector personalizado > cole a URL.
- **ChatGPT**: Configurações > Apps e conectores > Avançado > Modo desenvolvedor > Criar conector > cole a URL (depende do plano).
- **Muse (Meta)**: integração personalizada / servidor MCP > cole a URL.
- **Gemini**: no app, conferir se aceita conector MCP; no Gemini CLI funciona em `settings.json` (`"mcpServers": {"mesa": {"httpUrl": "URL"}}`).

## 5. Usar
1. Em cada chat/projeto: "registre esta conversa na mesa como Roteiros Europa de Bolso". Ela aparece no card da IA no painel.
2. No painel (IAs > Mesa), escolha a conversa no card da IA e escreva o pedido.
3. No chat daquela IA: "veja a mesa". Ela pega o pedido (ver_pedidos), faz e responde na mesa (escrever_na_mesa), podendo mandar para a conversa de outra IA.
Dica: coloque nas instruções do projeto de cada IA "Use a mesa <nome> e a conversa <nome>".

Ferramentas: listar_mesas, ler_mesa, escrever_na_mesa, registrar_conversa, ver_pedidos.
Limites (anel): cadastro manual no card (plano, regra, "libera em"); nenhuma IA expõe o uso.
