import { t } from "./i18n.js";
// Supabase por fetch (sem pacote npm): login Google (GoTrue) e dados (PostgREST, schema "painel").
// Baseado no api.js do E-Travel.
const SESSION_LS = "orbe_painel_session";
const safeGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const safeSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };

const friendly = (status, body) => {
  if (status === 0) return t("Sem conexão com o servidor. Verifique a internet.");
  if (status === 401) return t("Sessão expirada. Entre novamente.");
  if (status === 403 || body?.code === "42501") return t("Sem permissão para isso.");
  if (status === 406 || body?.code === "PGRST106") return t("Banco ainda não configurado (schema fora de Exposed schemas).");
  if (status === 429) return t("Muitas tentativas. Aguarde alguns minutos.");
  return t("Não foi possível concluir. Tente novamente.");
};

export function createApi(cfg) {
  if (!cfg || !cfg.url || !cfg.key) return null;
  const base = String(cfg.url).replace(/\/+$/, "");
  let session = null;

  const call = async (path, { method = "GET", body, token, headers = {}, espera = 20000 } = {}) => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), espera);
    let res;
    try {
      res = await fetch(base + path, {
        method, signal: ctl.signal,
        headers: { apikey: cfg.key, "Content-Type": "application/json", Authorization: `Bearer ${token || cfg.key}`, ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (e) {
      const err = new Error(e?.name === "AbortError" ? t("O servidor demorou para responder.") : friendly(0));
      err.offline = true; throw err;
    } finally { clearTimeout(timer); }
    let json = null;
    try { json = await res.json(); } catch { /* vazio */ }
    if (!res.ok) { const err = new Error(json?.erro || friendly(res.status, json)); err.status = res.status; err.raw = json; throw err; }
    return json;
  };

  const store = (s) => {
    session = s;
    safeSet(SESSION_LS, s ? JSON.stringify({ access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, user: s.user }) : null);
  };
  const withExpiry = (s) => ({ ...s, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600) });
  const userOf = (u) => u && { id: u.id, email: String(u.email || "").toLowerCase(), name: u.user_metadata?.full_name || u.user_metadata?.name || "", avatar: u.user_metadata?.avatar_url || "", telacheia: Array.isArray(u.user_metadata?.painel_telacheia) ? u.user_metadata.painel_telacheia : null, finCats: Array.isArray(u.user_metadata?.financeiro_categorias) ? u.user_metadata.financeiro_categorias : null };

  const token = async () => {
    if (!session) throw new Error(t("Sessão expirada. Entre novamente."));
    if (session.expires_at - 60 < Math.floor(Date.now() / 1000)) {
      try {
        const fresh = await call("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: session.refresh_token } });
        store(withExpiry({ ...fresh, user: session.user }));
      } catch (e) {
        if (!e.offline) { store(null); const err = new Error(t("Sessão expirada. Entre novamente.")); err.expired = true; throw err; }
        throw e;
      }
    }
    return session.access_token;
  };

  const finish = async (s) => {
    store(withExpiry(s));
    const user = userOf(await call("/auth/v1/user", { token: await token() }));
    store({ ...session, user });
    return user;
  };

  const PROFILE = { "Accept-Profile": "painel", "Content-Profile": "painel" };

  return {
    async restore() {
      const hash = location.hash;
      if (hash.includes("access_token=")) {
        const q = new URLSearchParams(hash.replace(/^#/, ""));
        try { history.replaceState(null, "", location.pathname + location.search); } catch { /* ignora */ }
        return finish({ access_token: q.get("access_token"), refresh_token: q.get("refresh_token"), expires_in: Number(q.get("expires_in") || 3600) });
      }
      const raw = safeGet(SESSION_LS);
      if (!raw) return null;
      try {
        session = JSON.parse(raw);
        try { return await finish(session); }
        catch (e) { if (e.offline && session.user) return session.user; throw e; }
      } catch { store(null); return null; }
    },
    signInGoogle() {
      const redirect = encodeURIComponent(location.origin + "/");
      location.href = `${base}/auth/v1/authorize?provider=google&redirect_to=${redirect}&prompt=select_account`;
    },
    async signOut() {
      try { if (session) await call("/auth/v1/logout", { method: "POST", token: session.access_token }); } catch { /* sai mesmo assim */ }
      store(null);
    },
    // Tabelas do schema "painel"
    // schema: outro schema do mesmo banco (ex.: "financeiro"), que precisa estar em Exposed schemas.
    db: async (path, { method = "GET", body, prefer, schema } = {}) =>
      call(`/rest/v1/${path}`, { method, body, token: await token(), headers: { ...(schema ? { "Accept-Profile": schema, "Content-Profile": schema } : PROFILE), ...(prefer ? { Prefer: prefer } : {}) } }),
    // Função "agenda" no servidor (Google Agenda)
    agenda: async (acao, extra = {}) => call("/functions/v1/agenda", { method: "POST", body: { acao, ...extra }, token: await token() }),
    // Função "estudos" no servidor (cursos do Notion). No Supabase ela ficou com o endereço "swift-action".
    // acao: sync | ler {pagina} | salvar {pagina, mudancas, novos}. Páginas grandes do Notion demoram: espera 60 s.
    estudos: async (acao = "sync", extra = {}) => call("/functions/v1/swift-action", { method: "POST", body: { acao, ...extra }, token: await token(), espera: 60000 }),
    // Preferências da pessoa (ficam na conta, valem em qualquer aparelho)
    // Token de acesso atual (renova se preciso), para emprestar a apps Orbe embutidos (ex.: FitFlow).
    acesso: async () => { const t = await token(); return { access_token: t, expires_at: session.expires_at }; },
    usuario: () => session?.user || null,
    salvarPref: async (data) => { const u = userOf(await call("/auth/v1/user", { method: "PUT", body: { data }, token: await token() })); store({ ...session, user: u }); return u; },
    rpc: async (fn, args = {}) => call(`/rest/v1/rpc/${fn}`, { method: "POST", body: args, token: await token(), headers: PROFILE }),
  };
}
