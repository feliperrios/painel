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

async function notion(path: string, init: { method?: string; body?: unknown } = {}) {
  const r = await fetch(`https://api.notion.com/v1/${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${NT}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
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

// ---------- editor: ler e salvar o conteúdo de uma página ----------
// Tipos de bloco com texto que o painel edita; o resto aparece só para leitura.
const EDITAVEIS = ["paragraph", "heading_1", "heading_2", "heading_3", "bulleted_list_item", "numbered_list_item", "to_do", "quote", "callout", "toggle"];
const SEM_FILHOS = ["child_page", "child_database"];
const idOk = (id: unknown) => typeof id === "string" && /^[0-9a-f]{32}$/i.test(id.replace(/-/g, ""));

type Bloco = Record<string, unknown>;
// Lê os blocos da página (e os filhos de listas, toggles, tabelas, colunas…) até 3 níveis.
async function blocos(id: string, nivel = 0): Promise<Bloco[]> {
  const out: Bloco[] = [];
  let cursor: string | null = null;
  do {
    const j = await notion(`blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ""}`);
    for (const b of j.results) {
      const d = b[b.type] ?? {};
      const x: Bloco = { id: b.id.replace(/-/g, ""), tipo: b.type };
      if (d.rich_text) x.texto = d.rich_text.map((t: Record<string, unknown>) => ({ t: t.plain_text, a: t.annotations, href: t.href }));
      if (b.type === "to_do") x.feito = !!d.checked;
      if (b.type === "callout") x.icone = d.icon?.emoji ?? null;
      if (b.type === "child_page") x.titulo = d.title;
      if (b.type === "child_database") x.titulo = d.title;
      if (b.type === "table_row") x.celulas = (d.cells ?? []).map((c: Record<string, unknown>[]) => c.map((t) => t.plain_text).join(""));
      if (b.type === "table") x.cabecalho = !!d.has_column_header;
      if (b.type === "code") x.codigo = (d.rich_text ?? []).map((t: Record<string, unknown>) => t.plain_text).join("");
      if (b.type === "image") x.url = d.type === "external" ? d.external?.url : d.file?.url;
      if (b.type === "link_to_page") x.pagina = (d.page_id ?? "").replace(/-/g, "");
      if (b.type === "bookmark" || b.type === "embed") x.url = d.url;
      if (b.has_children && !SEM_FILHOS.includes(b.type) && nivel < 3) x.filhos = await blocos(b.id, nivel + 1);
      out.push(x);
    }
    cursor = j.has_more ? j.next_cursor : null;
  } while (cursor);
  return out;
}

// Texto simples → rich_text do Notion (pedaços de até 2000 caracteres).
const rich = (t: string) => (t.match(/[\s\S]{1,2000}/g) ?? []).map((c) => ({ type: "text", text: { content: c } }));

async function salvar(mudancas: unknown, novos: unknown, pagina: string) {
  let n = 0;
  for (const m of Array.isArray(mudancas) ? mudancas.slice(0, 200) : []) {
    if (!idOk(m?.id) || !EDITAVEIS.includes(m?.tipo)) continue;
    const corpo: Record<string, unknown> = {};
    if (typeof m.texto === "string") corpo.rich_text = rich(m.texto.slice(0, 20000));
    if (m.tipo === "to_do" && typeof m.feito === "boolean") corpo.checked = m.feito;
    if (!Object.keys(corpo).length) continue;
    await notion(`blocks/${m.id.replace(/-/g, "")}`, { method: "PATCH", body: { [m.tipo]: corpo } });
    n++;
  }
  const textos = (Array.isArray(novos) ? novos : []).filter((t) => typeof t === "string" && t.trim()).slice(0, 50);
  if (textos.length) {
    await notion(`blocks/${pagina}/children`, { method: "PATCH", body: { children: textos.map((t: string) => ({ object: "block", type: "paragraph", paragraph: { rich_text: rich(t.slice(0, 20000)) } })) } });
    n += textos.length;
  }
  return n;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const u = await usuario(req);
    if (!u) return json({ erro: "Sessão expirada. Entre novamente." }, 401);
    const [m] = await db(`masters?select=email&email=eq.${encodeURIComponent(u.email)}`);
    if (!m) return json({ notion: false });
    if (!NT || !PAG) return json({ erro: "Notion ainda não configurado (segredos NOTION_TOKEN e NOTION_PAGINA)." }, 400);

    const corpo = await req.json().catch(() => ({}));
    if (corpo.acao === "ler" || corpo.acao === "salvar") {
      if (!idOk(corpo.pagina)) return json({ erro: "Página inválida." }, 400);
      const pagina = corpo.pagina.replace(/-/g, "");
      if (corpo.acao === "salvar") return json({ salvos: await salvar(corpo.mudancas, corpo.novos, pagina) });
      const p = await notion(`pages/${pagina}`);
      const titulo = Object.values(p.properties ?? {}).map((v: any) => v?.title).find(Boolean)?.map((t: any) => t.plain_text).join("") ?? "";
      return json({ titulo, icone: p.icon?.type === "emoji" ? p.icon.emoji : null, url: p.url, blocos: await blocos(pagina) });
    }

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
