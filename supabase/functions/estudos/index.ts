// Função "estudos" do Painel Orbe Hub: traz os cursos do Notion (subpáginas da página "Meus cursos") como matérias.
// Só o master (painel.masters) sincroniza, porque o token é da conta Notion dele.
// Segredos (Supabase > Edge Functions > Secrets): NOTION_TOKEN, NOTION_PAGINA (id da página "Meus cursos").
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já vêm do Supabase.

const SB = Deno.env.get("SUPABASE_URL")!;
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const NT = (Deno.env.get("NOTION_TOKEN") ?? "").trim();
// Aceita o id puro, com hífens ou o link inteiro da página: usa os últimos 32 caracteres hexadecimais.
const PAG = ((Deno.env.get("NOTION_PAGINA") ?? "").replace(/-/g, "").match(/[0-9a-f]{32}(?![0-9a-f])/gi) ?? []).pop() ?? "";
const PAINEL = "https://painel.orbehub.app";
// Subpáginas que não são cursos
const IGNORAR = [/^revisor$/i, /índice/i];

const cors = {
  "Access-Control-Allow-Origin": PAINEL,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function db(path: string, init: { method?: string; body?: unknown; prefer?: string } = {}) {
  const res = await fetch(`${SB}/rest/v1/${path}`, {
    method: init.method ?? "GET",
    headers: {
      apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json",
      "Accept-Profile": "painel", "Content-Profile": "painel",
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) throw new Error(`db ${res.status} ${await res.text()}`);
  const t = await res.text();
  return t ? JSON.parse(t) : null;
}

async function usuario(req: Request): Promise<{ id: string; email: string } | null> {
  const tok = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!tok) return null;
  const r = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: SR, Authorization: `Bearer ${tok}` } });
  if (!r.ok) return null;
  const u = await r.json();
  return u.id ? { id: u.id, email: String(u.email ?? "").toLowerCase() } : null;
}

async function notion(path: string) {
  const r = await fetch(`https://api.notion.com/v1/${path}`, { headers: { Authorization: `Bearer ${NT}`, "Notion-Version": "2022-06-28" } });
  if (r.status === 401) throw new Error("Token do Notion inválido. Confira o segredo NOTION_TOKEN.");
  if (r.status === 404) throw new Error("O Notion não achou a página. Conecte a integração na página \"Meus cursos\".");
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(`Notion ${r.status}: ${j.message ?? "erro"}`);
  }
  return r.json();
}

// Subpáginas da página "Meus cursos" (com paginação), com o ícone de cada uma.
async function cursos() {
  const filhos: { id: string; titulo: string }[] = [];
  let cursor: string | null = null;
  do {
    const j = await notion(`blocks/${PAG}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ""}`);
    for (const b of j.results) {
      const titulo = (b.child_page?.title ?? "").trim();
      if (b.type === "child_page" && titulo && !IGNORAR.some((r) => r.test(titulo))) filhos.push({ id: b.id.replace(/-/g, ""), titulo });
    }
    cursor = j.has_more ? j.next_cursor : null;
  } while (cursor);
  return Promise.all(filhos.map(async (f) => {
    const p = await notion(`pages/${f.id}`).catch(() => null);
    return { ...f, icone: p?.icon?.type === "emoji" ? p.icon.emoji : null, url: p?.url ?? `https://www.notion.so/${f.id}` };
  }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const u = await usuario(req);
    if (!u) return json({ erro: "Sessão expirada. Entre novamente." }, 401);
    const [m] = await db(`masters?select=email&email=eq.${encodeURIComponent(u.email)}`);
    if (!m) return json({ notion: false });
    if (!NT || !PAG) return json({ erro: "Notion ainda não configurado (segredos NOTION_TOKEN e NOTION_PAGINA)." }, 400);

    const lista = await cursos();
    if (lista.length) {
      await db("estudos_materias?on_conflict=user_id,notion_id", {
        method: "POST", prefer: "resolution=merge-duplicates",
        body: lista.map((c) => ({ user_id: u.id, notion_id: c.id, titulo: c.titulo.slice(0, 200), icone: c.icone, notion_url: c.url })),
      });
    }
    // Curso que saiu do Notion sai daqui também (matérias criadas no painel não são tocadas).
    const ids = lista.map((c) => `"${c.id}"`).join(",");
    await db(`estudos_materias?user_id=eq.${u.id}&notion_id=not.is.null${ids ? `&notion_id=not.in.(${ids})` : ""}`, { method: "DELETE" });
    return json({ notion: true, total: lista.length });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error && !e.message.startsWith("db ") ? e.message : "Não foi possível sincronizar com o Notion.";
    return json({ erro: msg }, 500);
  }
});
