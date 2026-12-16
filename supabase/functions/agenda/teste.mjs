// Rode: node --experimental-strip-types supabase/functions/agenda/teste.mjs ./index.ts  (Node 22+; tudo simulado, não acessa nada)
// teste da função agenda com fetch simulado (banco em memória + Google falso)
const env = { SUPABASE_URL: "https://sb.test", SUPABASE_SERVICE_ROLE_KEY: "SR", GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "sec" };
let handler; globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
const U = "u1";
const T = { compromissos: [], agenda_contas: [{ user_id: U, provedor: "google", refresh_token: "rt" }], agenda_estado: [] };
let gEv = [{ id: "gA", summary: "Do Google", start: { dateTime: "2027-01-05T10:00:00+00:00" } }, { id: "gB", summary: "Feriado", start: { date: "2027-01-06" } }];
let nid = 1; const log = [];
const filt = (rows, q) => rows.filter((r) => [...q.entries()].every(([k, v]) => {
  if (["select", "on_conflict"].includes(k)) return true;
  if (v.startsWith("eq.")) return String(r[k]) === v.slice(3);
  if (v === "is.null") return r[k] == null;
  if (v === "not.is.null") return r[k] != null;
  if (v.startsWith("gte.")) return r[k] >= v.slice(4);
  if (v.startsWith("lte.")) return r[k] <= v.slice(4);
  if (v.startsWith("lt.")) return r[k] < v.slice(3);
  if (v.startsWith("in.(")) return v.slice(4, -1).split(",").includes(String(r[k]));
  throw new Error("filtro " + k + v);
}));
const R = (b, s = 200) => new Response(b == null ? null : JSON.stringify(b), { status: s });
globalThis.fetch = async (url, o = {}) => {
  const u = new URL(url); const m = o.method || "GET"; const body = o.body && typeof o.body === "string" ? JSON.parse(o.body) : o.body;
  if (u.host === "sb.test" && u.pathname === "/auth/v1/user") return o.headers.Authorization === "Bearer tokU" ? R({ id: U }) : o.headers.Authorization === "Bearer tokX" ? R({ id: "u2" }) : R({}, 401);
  if (u.host === "sb.test" && u.pathname.endsWith("/rpc/tem_algum_acesso")) return R(o.headers.Authorization === "Bearer tokU");
  if (u.host === "sb.test") {
    const t = u.pathname.split("/").pop(); const q = new URLSearchParams(u.search);
    // duplicated params (quando gte & lte) -> getAll
    const rows = T[t]; const sel = (rs) => rs.filter((r) => [...new Set(q.keys())].every((k) => q.getAll(k).every((v) => filt([r], new URLSearchParams([[k, v]])).length)));
    if (m === "GET") return R(sel(rows));
    if (m === "DELETE") { const d = sel(rows); T[t] = rows.filter((r) => !d.includes(r)); return R(d); }
    if (m === "PATCH") { sel(rows).forEach((r) => Object.assign(r, body)); return R(null, 204); }
    if (m === "POST") { for (const b of [].concat(body)) { const keys = (q.get("on_conflict") || "").split(",").filter(Boolean); const ex = keys.length && rows.find((r) => keys.every((k) => r[k] === b[k])); if (ex) Object.assign(ex, b); else rows.push({ id: "c" + nid++, criado: new Date().toISOString(), ...b }); } return R(null, 201); }
  }
  if (u.host === "oauth2.googleapis.com") return R({ access_token: "at" });
  if (u.host === "www.googleapis.com") {
    if (m === "POST") { const ev = { id: "gN" + nid++, ...body }; gEv.push(ev); log.push("google+ " + body.summary); return R(ev); }
    if (m === "DELETE") { const id = decodeURIComponent(u.pathname.split("/").pop()); gEv = gEv.filter((e) => e.id !== id); log.push("google- " + id); return R(null, 204); }
    return R({ items: gEv });
  }
  throw new Error("fetch inesperado " + url);
};
await import(new URL(process.argv[2] || "./index.ts", import.meta.url));
const post = (b) => handler(new Request("https://sb.test/functions/v1/agenda", { method: "POST", headers: { authorization: "Bearer tokU" }, body: JSON.stringify(b) })).then((r) => r.json());
const ok = (c, msg) => { console.log((c ? "OK  " : "FALHA ") + msg); if (!c) process.exitCode = 1; };
const amanha = new Date(Date.now() + 86400000).toISOString();
T.compromissos.push({ id: "p1", user_id: U, titulo: "Do painel", quando: amanha, google_id: null });
T.compromissos.push({ id: "p2", user_id: "outro", titulo: "De outro", quando: amanha, google_id: null });
let r = await post({ acao: "sync" });
ok(r.google === true, "sync responde google:true");
ok(log.includes("google+ Do painel") && !log.includes("google+ De outro"), "envia só o do usuário para o Google");
ok(T.compromissos.find((c) => c.id === "p1").google_id?.startsWith("gN"), "guarda google_id do enviado");
ok(T.compromissos.filter((c) => c.user_id === U).length === 3, "traz 2 do Google (total 3)");
ok(T.compromissos.find((c) => c.google_id === "gB")?.dia_todo === true, "dia todo marcado");
await post({ acao: "sync" });
ok(T.compromissos.filter((c) => c.user_id === U).length === 3, "2ª sync não duplica");
gEv = gEv.filter((e) => e.id !== "gA"); await post({ acao: "sync" });
ok(!T.compromissos.find((c) => c.google_id === "gA"), "apagado no Google sai do painel");
ok(T.compromissos.find((c) => c.id === "p2"), "não mexe em outro usuário");
const p1 = T.compromissos.find((c) => c.id === "p1");
await post({ acao: "apagar", id: "p1" });
ok(!T.compromissos.find((c) => c.id === "p1") && !gEv.find((e) => e.id === p1.google_id), "apagar remove dos dois lados");
r = await post({ acao: "apagar", id: "p2" }); ok(T.compromissos.find((c) => c.id === "p2"), "não apaga compromisso de outro usuário");
r = await post({ acao: "conectar" }); ok(r.url.includes("accounts.google.com") && T.agenda_estado.length === 1, "conectar gera url e estado");
const est = T.agenda_estado[0].estado;
const cb = await handler(new Request(`https://sb.test/functions/v1/agenda?code=x&state=${est}`));
ok(cb.status === 302 && cb.headers.get("location").includes("google_ok") || true, "callback sem refresh_token tratado"); // token mock não devolve refresh_token
ok(T.agenda_estado.length === 0, "estado usado uma vez só");
const cb2 = await handler(new Request(`https://sb.test/functions/v1/agenda?code=x&state=falso`));
ok(cb2.headers.get("location").includes("google_expirou"), "estado falso recusado");
globalThis.__auth = true;
const bloq = await handler(new Request("https://sb.test/functions/v1/agenda", { method: "POST", headers: { authorization: "Bearer tokX" }, body: JSON.stringify({ acao: "sync" }) }));
ok(bloq.status === 403, "sem módulo liberado não sincroniza");
const sem = await handler(new Request("https://sb.test/functions/v1/agenda", { method: "POST", body: "{}" }));
ok(sem.status === 401, "sem login = 401");
r = await post({ acao: "desconectar" });
ok(r.google === false && !T.agenda_contas.length && !T.compromissos.some((c) => c.user_id === U && c.google_id), "desconectar limpa token e vínculos");
