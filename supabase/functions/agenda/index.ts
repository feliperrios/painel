// Função "agenda" do Painel Orbe Hub: liga a Agenda do painel ao Google Agenda (nos dois sentidos).
// Publicada com verify_jwt = false porque o Google volta para cá sem token; as ações POST conferem o token do usuário.
// Segredos (Supabase > Edge Functions > Secrets): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já vêm do Supabase.

const SB = Deno.env.get("SUPABASE_URL")!;
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GID = Deno.env.get("GOOGLE_CLIENT_ID") ?? "";
const GSEC = Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "";
const PAINEL = "https://painel.orbehub.app";
const CALLBACK = `${SB}/functions/v1/agenda`;
const GCAL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const DIA = 86400000;

const cors = {
  "Access-Control-Allow-Origin": PAINEL,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const voltar = (r: string) => Response.redirect(`${PAINEL}/?agenda=${r}`, 302);

// Banco (schema painel) com a chave de serviço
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

async function usuario(req: Request): Promise<string | null> {
  const tok = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!tok) return null;
  const r = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: SR, Authorization: `Bearer ${tok}` } });
  if (!r.ok) return null;
  return (await r.json()).id ?? null;
}

// Sem nenhum módulo liberado no painel = sem Agenda (mesma regra do banco: painel.tem_algum_acesso)
async function temAcesso(req: Request): Promise<boolean> {
  const r = await fetch(`${SB}/rest/v1/rpc/tem_algum_acesso`, {
    method: "POST",
    headers: { apikey: SR, Authorization: req.headers.get("authorization") ?? "", "Content-Type": "application/json", "Content-Profile": "painel" },
    body: "{}",
  });
  return r.ok && (await r.json()) === true;
}

async function tokenGoogle(uid: string): Promise<string | null> {
  const [c] = await db(`agenda_contas?select=refresh_token&user_id=eq.${uid}&provedor=eq.google`);
  if (!c) return null;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: GID, client_secret: GSEC, refresh_token: c.refresh_token, grant_type: "refresh_token" }),
  });
  const j = await r.json();
  if (j.error === "invalid_grant") { // acesso revogado no Google: desliga aqui também
    await db(`agenda_contas?user_id=eq.${uid}&provedor=eq.google`, { method: "DELETE" });
    throw new Error("O Google desligou o acesso. Conecte de novo.");
  }
  if (!r.ok) throw new Error(`Google token ${r.status}`);
  return j.access_token;
}

async function g(at: string, url: string, init: { method?: string; body?: unknown } = {}) {
  const r = await fetch(url, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  return r;
}

// Envia para o Google o que foi criado no painel e traz o que está no Google (de ontem até 1 ano).
async function sincronizar(uid: string) {
  const at = await tokenGoogle(uid);
  if (!at) return { google: false };
  const ini = new Date(Date.now() - DIA), fim = new Date(Date.now() + 365 * DIA);

  // 1) painel → Google
  const novos = await db(`compromissos?select=id,titulo,quando&user_id=eq.${uid}&google_id=is.null&quando=gte.${ini.toISOString()}`);
  for (const c of novos) {
    const fimEv = new Date(new Date(c.quando).getTime() + 3600000).toISOString();
    const r = await g(at, GCAL, { method: "POST", body: { summary: c.titulo, start: { dateTime: c.quando }, end: { dateTime: fimEv } } });
    if (!r.ok) throw new Error(`Google criar ${r.status}`);
    const ev = await r.json();
    await db(`compromissos?id=eq.${c.id}`, { method: "PATCH", body: { google_id: ev.id } });
  }

  // 2) Google → painel
  const vistos = new Set<string>();
  const linhas: unknown[] = [];
  let page = "";
  for (let i = 0; i < 5; i++) {
    const q = new URLSearchParams({ timeMin: ini.toISOString(), timeMax: fim.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "250" });
    if (page) q.set("pageToken", page);
    const r = await g(at, `${GCAL}?${q}`);
    if (!r.ok) throw new Error(`Google listar ${r.status}`);
    const j = await r.json();
    for (const ev of j.items ?? []) {
      if (ev.status === "cancelled" || !ev.start) continue;
      vistos.add(ev.id);
      const diaTodo = !ev.start.dateTime;
      linhas.push({
        user_id: uid, google_id: ev.id, dia_todo: diaTodo,
        titulo: String(ev.summary || "(sem título)").slice(0, 200),
        quando: diaTodo ? `${ev.start.date}T12:00:00Z` : new Date(ev.start.dateTime).toISOString(),
      });
    }
    page = j.nextPageToken ?? "";
    if (!page) break;
  }
  if (linhas.length) await db("compromissos?on_conflict=user_id,google_id", { method: "POST", body: linhas, prefer: "resolution=merge-duplicates" });

  // 3) apagado no Google → apaga no painel (só dentro da janela, e só se a lista veio completa)
  if (!page) {
    const locais = await db(`compromissos?select=id,google_id&user_id=eq.${uid}&google_id=not.is.null&quando=gte.${ini.toISOString()}&quando=lte.${fim.toISOString()}`);
    const sumiram = locais.filter((c: { google_id: string }) => !vistos.has(c.google_id)).map((c: { id: string }) => c.id);
    if (sumiram.length) await db(`compromissos?id=in.(${sumiram.join(",")})`, { method: "DELETE" });
  }
  return { google: true };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    // Volta do login do Google
    if (req.method === "GET") {
      const u = new URL(req.url);
      const code = u.searchParams.get("code"), estado = u.searchParams.get("state");
      if (!code || !estado) return voltar("google_cancelado");
      const [e] = await db(`agenda_estado?estado=eq.${encodeURIComponent(estado)}`, { method: "DELETE", prefer: "return=representation" });
      if (!e || Date.now() - new Date(e.criado).getTime() > 10 * 60000) return voltar("google_expirou");
      const r = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ code, client_id: GID, client_secret: GSEC, redirect_uri: CALLBACK, grant_type: "authorization_code" }),
      });
      const j = await r.json();
      if (!r.ok || !j.refresh_token) { console.error("google troca", r.status, j.error); return voltar("google_erro"); }
      let conta = null;
      try { conta = JSON.parse(atob(j.id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email ?? null; } catch { /* sem e-mail */ }
      await db("agenda_contas?on_conflict=user_id,provedor", { method: "POST", prefer: "resolution=merge-duplicates", body: { user_id: e.user_id, provedor: "google", refresh_token: j.refresh_token, conta } });
      return voltar("google_ok");
    }

    if (req.method !== "POST") return json({ erro: "Método não permitido" }, 405);
    const uid = await usuario(req);
    if (!uid) return json({ erro: "Sessão expirada. Entre novamente." }, 401);
    if (!(await temAcesso(req))) return json({ erro: "Acesso ao painel não liberado." }, 403);
    const { acao, id } = await req.json().catch(() => ({}));

    if (acao === "conectar") {
      if (!GID || !GSEC) return json({ erro: "Google Agenda ainda não configurado no servidor." }, 500);
      const estado = crypto.randomUUID() + crypto.randomUUID();
      await db("agenda_estado", { method: "POST", body: { estado, user_id: uid } });
      await db(`agenda_estado?criado=lt.${new Date(Date.now() - DIA).toISOString()}`, { method: "DELETE" });
      const q = new URLSearchParams({
        client_id: GID, redirect_uri: CALLBACK, response_type: "code", state: estado,
        scope: "openid email https://www.googleapis.com/auth/calendar.events",
        access_type: "offline", prompt: "consent", include_granted_scopes: "true",
      });
      return json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${q}` });
    }

    if (acao === "sync") return json(await sincronizar(uid));

    if (acao === "apagar") {
      const [c] = await db(`compromissos?select=id,google_id&id=eq.${encodeURIComponent(String(id))}&user_id=eq.${uid}`);
      if (!c) return json({ ok: true });
      if (c.google_id) {
        const at = await tokenGoogle(uid);
        if (at) {
          const r = await g(at, `${GCAL}/${encodeURIComponent(c.google_id)}`, { method: "DELETE" });
          if (!r.ok && r.status !== 404 && r.status !== 410) throw new Error(`Google apagar ${r.status}`);
        }
      }
      await db(`compromissos?id=eq.${c.id}`, { method: "DELETE" });
      return json({ ok: true });
    }

    if (acao === "desconectar") {
      const [c] = await db(`agenda_contas?select=refresh_token&user_id=eq.${uid}&provedor=eq.google`);
      if (c) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(c.refresh_token)}`, { method: "POST" }).catch(() => {});
      await db(`agenda_contas?user_id=eq.${uid}&provedor=eq.google`, { method: "DELETE" });
      // tira do painel o que veio do (ou foi para o) Google: continua lá; se ligar de novo, volta sem duplicar
      await db(`compromissos?user_id=eq.${uid}&google_id=not.is.null`, { method: "DELETE" });
      return json({ google: false });
    }

    return json({ erro: "Ação desconhecida" }, 400);
  } catch (e) {
    console.error(e);
    return json({ erro: e instanceof Error && e.message.startsWith("O Google") ? e.message : "Não foi possível sincronizar com o Google agora." }, 502);
  }
});
