import { useCallback, useEffect, useMemo, useState } from "react";
import { t, LANG, setLang, claro, aplicarTema, TEMA_INICIAL } from "./i18n.js";
import { createApi } from "./api.js";
import { APP_VERSION, APP_CHANNEL, APP_BUILD } from "./version.js";
import { NOVIDADES } from "./novidades.js";
import Financeiro from "./Financeiro.jsx";
import IAs from "./IAs.jsx";

const api = createApi(window.PAINEL_CONFIG);
const APPS_LOGIN_UNICO = ["https://fitflow.orbehub.app"];

/* ---------- ícones e cores ---------- */
const P = {
  fitflow: "M6 6v12M18 6v12M3 9.5v5M21 9.5v5M6 12h12",
  etravel: "M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z",
  doses: "M10.5 20.5a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7zM8.5 8.5l7 7",
  meuchef: "M4 11h16v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM2 11h20M9 7.5c0-2 2-2 2-4M14 7.5c0-2 2-2 2-4",
  financeiro: "M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12M16 13.5h2",
  agenda: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  gerencia: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
  ias: "M12 3v3M8 6h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zM9.5 11v1M14.5 11v1M9.5 15h5M2 11v3M22 11v3",
  telacheia: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  estudos: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21a2 2 0 0 1 2-2h13v2H6M8 7h7",
  outro: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  bell: "M6 9a6 6 0 0 1 12 0c0 6 3 7 3 7H3s3-1 3-7M10 20a2 2 0 0 0 4 0",
  ext: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  home: "M3 11l9-7 9 7M5 10v10h14V10",
};
const COR = { fitflow: "#bef264", etravel: "#7dd3fc", doses: "#f9a8d4", meuchef: "#fdba74", financeiro: "#6ee7b7", agenda: "#c4b5fd", gerencia: "#fde047", ias: "#67e8f9", estudos: "#fca5a5", telacheia: "#e2e8f0" };
// No modo claro, os mesmos tons mais escuros (leitura sobre fundo creme).
const COR_CLARO = { fitflow: "#4d7c0f", etravel: "#0369a1", doses: "#be185d", meuchef: "#c2410c", financeiro: "#047857", agenda: "#6d28d9", gerencia: "#a16207", ias: "#0e7490", estudos: "#b91c1c", telacheia: "#475569" };
const cor = (id) => (claro() ? COR_CLARO[id] || "#64748b" : COR[id] || "#94a3b8");
const Ic = ({ k, size = 22 }) => (
  <svg className="ic" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={P[k] || P.outro} /></svg>
);
const GoogleG = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-4z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.7-.4-4z"/></svg>
);
const Logo = () => <div className="logo"><i className="orb" />orbe<b>hub</b></div>;

/* ---------- datas ---------- */
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (iso) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const br = (s) => (s ? s.split("-").reverse().join("/") : "");
const hojeLongo = () => new Date().toLocaleDateString(LANG, { weekday: "long", day: "numeric", month: "long" });
const saudacao = () => { const h = new Date().getHours(); return h < 12 ? t("Bom dia") : h < 18 ? t("Boa tarde") : t("Boa noite"); };
const mesmoDia = (iso, d = new Date()) => ymd(new Date(iso)) === ymd(d);

/* ---------- login ---------- */
function Login({ erro }) {
  return (
    <div className="login">
      <div className="ring r1" /><div className="ring r2" /><i className="sat" />
      <div className="lbox">
        <Logo />
        <h1>{t("Tudo seu, num lugar só.")}</h1>
        <p className="mu">{t("Entre para continuar.")}</p>
        {api ? (
          <button className="btn gbtn" onClick={() => api.signInGoogle()}><GoogleG /> {t("Continuar com Google")}</button>
        ) : (
          <p className="err">{t("Configuração ausente (public/config.js).")}</p>
        )}
        {erro && <p className="err">{erro}</p>}
      </div>
    </div>
  );
}

/* ---------- agenda / to-do ---------- */
function AgendaLista({ itens, onDel, vazio = t("Nada marcado hoje.") }) {
  if (!itens.length) return <p className="mu small">{vazio}</p>;
  return itens.map((c) => (
    <div className="ag" key={c.id}>
      <i className={`bar${c.google_id ? " g" : ""}`} /><time>{c.dia_todo ? t("dia") : hhmm(c.quando)}</time><div className="grow">{c.titulo}</div>
      {onDel && <button className="ghost" aria-label={t("Apagar {0}", c.titulo)} onClick={() => onDel(c)}><Ic k="trash" size={16} /></button>}
    </div>
  ));
}

function NovoCompromisso({ onAdd, comData, dia }) {
  const [titulo, setTitulo] = useState("");
  const [data, setData] = useState(ymd(new Date()));
  useEffect(() => { if (dia) setData(dia); }, [dia]);
  const [hora, setHora] = useState("09:00");
  const [busy, setBusy] = useState(false);
  const enviar = async (e) => {
    e.preventDefault();
    const tx = titulo.trim();
    if (!tx || !hora || !data) return;
    setBusy(true);
    const ok = await onAdd({ titulo: tx.slice(0, 200), quando: new Date(`${data}T${hora}`).toISOString() });
    setBusy(false);
    if (ok) setTitulo("");
  };
  return (
    <form className="add" onSubmit={enviar}>
      <input aria-label={t("Compromisso")} placeholder={t("Novo compromisso")} value={titulo} maxLength={200} onChange={(e) => setTitulo(e.target.value)} />
      {comData && <input aria-label={t("Data")} type="date" value={data} onChange={(e) => setData(e.target.value)} />}
      <input aria-label={t("Hora")} type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
      <button className="btn sm" disabled={busy || !titulo.trim()}>+</button>
    </form>
  );
}

function SyncGoogle({ acoes }) {
  if (acoes.google === null) return null;
  return (
    <div className="gsync small">
      <span className="gpt" aria-hidden="true" />
      {acoes.google ? (
        <>
          <span className="grow">{t("Google ligado")}</span>
          <button className="ghost" onClick={acoes.sincronizar} disabled={acoes.sincronizando}>{acoes.sincronizando ? t("Sincronizando…") : t("Sincronizar")}</button>
          <button className="ghost" onClick={acoes.desligarGoogle}>{t("Desligar")}</button>
        </>
      ) : (
        <>
          <span className="grow mu">{t("Google Agenda")}</span>
          <button className="btn sm sec" onClick={acoes.ligarGoogle}>{t("Ligar")}</button>
        </>
      )}
    </div>
  );
}

const cap = (tx) => tx.charAt(0).toUpperCase() + tx.slice(1);
const SEM = LANG === "en-US" ? ["S", "M", "T", "W", "T", "F", "S"] : ["D", "S", "T", "Q", "Q", "S", "S"];
function AgendaLado({ comp, acoes }) {
  const hojeK = ymd(new Date());
  const [mes, setMes] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [sel, setSel] = useState(hojeK);
  const comEvento = useMemo(() => new Set(comp.map((c) => ymd(new Date(c.quando)))), [comp]);
  const primeiro = mes.getDay();
  const nDias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const cels = [...Array(primeiro).fill(null), ...Array.from({ length: nDias }, (_, i) => new Date(mes.getFullYear(), mes.getMonth(), i + 1))];
  const mudar = (n) => setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1));
  const doDia = comp.filter((c) => ymd(new Date(c.quando)) === sel);
  const selTxt = new Date(sel + "T12:00").toLocaleDateString(LANG, { weekday: "short", day: "numeric", month: "short" });
  return (
    <section className="bn side">
      <div className="cal-top">
        <button className="ghost" aria-label={t("Mês anterior")} onClick={() => mudar(-1)}>‹</button>
        <h3>{cap(mes.toLocaleDateString(LANG, { month: "long", year: "numeric" }))}</h3>
        <button className="ghost" aria-label={t("Próximo mês")} onClick={() => mudar(1)}>›</button>
      </div>
      <div className="cal" role="grid">
        {SEM.map((d, i) => <span key={"s" + i} className="cal-s">{d}</span>)}
        {cels.map((d, i) => {
          if (!d) return <span key={"v" + i} />;
          const k = ymd(d);
          return (
            <button key={k} className={`cal-d${k === hojeK ? " hoje" : ""}${k === sel ? " sel" : ""}`} aria-pressed={k === sel}
              aria-label={d.toLocaleDateString(LANG, { day: "numeric", month: "long" }) + (comEvento.has(k) ? t(", com compromisso") : "")} onClick={() => setSel(k)}>
              {d.getDate()}{comEvento.has(k) && <i />}
            </button>
          );
        })}
      </div>
      <p className="mu small cal-dia">{sel === hojeK ? t("Hoje, ") + selTxt : cap(selTxt)}</p>
      <AgendaLista itens={doDia} onDel={acoes.delComp} vazio={t("Nada marcado neste dia.")} />
      <NovoCompromisso onAdd={acoes.addComp} dia={sel} />
      <SyncGoogle acoes={acoes} />
    </section>
  );
}

function Todo({ tarefas, acoes }) {
  const [txt, setTxt] = useState("");
  const [busy, setBusy] = useState(false);
  const feitas = tarefas.filter((tx) => tx.feito).length;
  const enviar = async (e) => {
    e.preventDefault();
    const tx = txt.trim();
    if (!tx) return;
    setBusy(true);
    const ok = await acoes.addTarefa(tx.slice(0, 200));
    setBusy(false);
    if (ok) setTxt("");
  };
  return (
    <section className="bn side grow">
      <h3>To-do <small>{t("{0} de {1}", feitas, tarefas.length)}</small></h3>
      <div className="scroll">
        {!tarefas.length && <p className="mu small">{t("Nenhuma tarefa.")}</p>}
        {tarefas.map((tx) => (
          <div className={`td ${tx.feito ? "ok" : ""}`} key={tx.id}>
            <label><input type="checkbox" checked={tx.feito} onChange={() => acoes.toggleTarefa(tx)} /><span>{tx.texto}</span></label>
            <button className="ghost" aria-label={t("Apagar {0}", tx.texto)} onClick={() => acoes.delTarefa(tx)}><Ic k="trash" size={16} /></button>
          </div>
        ))}
      </div>
      <form className="add" onSubmit={enviar}>
        <input aria-label={t("Nova tarefa")} placeholder={t("Nova tarefa")} value={txt} maxLength={200} onChange={(e) => setTxt(e.target.value)} />
        <button className="btn sm" disabled={busy || !txt.trim()}>+</button>
      </form>
    </section>
  );
}

/* ---------- módulos ---------- */
function ModuloExterno({ m }) {
  if (!m.url) {
    return (
      <div className="mod">
        <span className="bx big" style={{ color: cor(m.id), background: cor(m.id) + "1f" }}><Ic k={m.id} size={34} /></span>
        <h2>{m.nome}</h2>
        <p className="mu">{m.descricao}</p>
        <p className="tag">{t("Em breve")}</p>
      </div>
    );
  }
  return <AppEmbutido m={m} />;
}

// O app abre aqui dentro. O login com Google de cada app abre numa aba nova por conta própria (ex.: FitFlow 1.5.9).
function AppEmbutido({ m }) {
  return (
    <div className="frame">
      <div className="fbody"><iframe key={m.id} title={m.nome} src={m.url} allow="clipboard-read; clipboard-write; geolocation; camera; fullscreen" referrerPolicy="strict-origin-when-cross-origin" /></div>
    </div>
  );
}

/* ---------- tela cheia (tablet) ---------- */
// A pessoa marca os módulos; os marcados aparecem juntos em mosaico, em tela cheia. A escolha fica na conta.
function TelaCheia({ modulos, comp, tarefas, acoes, user, setUser, avisar, render }) {
  const opcoes = [...modulos.filter((m) => !["telacheia", "gerencia"].includes(m.id)), { id: "todo", nome: "To-do" }];
  const [marcados, setMarcados] = useState(() => user.telacheia ?? opcoes.slice(0, 2).map((m) => m.id));
  const [aberta, setAberta] = useState(false);
  const [agora, setAgora] = useState(new Date());
  useEffect(() => { if (!aberta) return; const tx = setInterval(() => setAgora(new Date()), 15000); return () => clearInterval(tx); }, [aberta]);
  useEffect(() => {
    const sai = () => { if (!document.fullscreenElement && !document.webkitFullscreenElement) setAberta(false); };
    document.addEventListener("fullscreenchange", sai); document.addEventListener("webkitfullscreenchange", sai);
    return () => { document.removeEventListener("fullscreenchange", sai); document.removeEventListener("webkitfullscreenchange", sai); };
  }, []);
  const trocar = async (id) => {
    const novo = marcados.includes(id) ? marcados.filter((x) => x !== id) : [...marcados, id];
    setMarcados(novo);
    try { setUser(await api.salvarPref({ painel_telacheia: novo })); }
    catch (e) { setMarcados(marcados); avisar(e.message); }
  };
  const abrir = () => {
    setAberta(true);
    const el = document.documentElement; const fs = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fs) try { const p = fs.call(el); if (p?.catch) p.catch(() => {}); } catch { /* sem tela cheia do navegador: ocupa a janela */ }
  };
  const fechar = () => { setAberta(false); const ex = document.exitFullscreen || document.webkitExitFullscreen; if (document.fullscreenElement || document.webkitFullscreenElement) ex?.call(document); };
  const vis = opcoes.filter((m) => marcados.includes(m.id));

  if (aberta) return (
    <div className="tc">
      <div className="tc-top">
        <b className="tc-hora">{pad(agora.getHours())}:{pad(agora.getMinutes())}</b>
        <span className="mu">{cap(agora.toLocaleDateString(LANG, { weekday: "long", day: "numeric", month: "long" }))}</span>
        <button className="btn sm sec" onClick={fechar}>{t("Sair da tela cheia")}</button>
      </div>
      <div className={`tc-grade n${Math.min(vis.length, 6)}`}>
        {vis.map((m) => (
          <section key={m.id} className="tc-bloco">
            <h3 style={{ color: cor(m.id) }}><Ic k={m.id} size={18} /> {m.nome}</h3>
            <div className="tc-corpo">
              {m.id === "todo" ? <Todo tarefas={tarefas} acoes={acoes} />
                : m.id === "agenda" ? <AgendaLado comp={comp} acoes={acoes} />
                : m.url ? <iframe title={m.nome} src={m.url} allow="clipboard-read; clipboard-write; geolocation; camera; fullscreen" referrerPolicy="strict-origin-when-cross-origin" />
                : render(m)}
            </div>
          </section>
        ))}
        {!vis.length && <p className="mu">{t("Nenhum módulo marcado.")}</p>}
      </div>
    </div>
  );

  return (
    <div>
      <h2>{t("Tela cheia")}</h2>
      <p className="mu small" style={{ margin: "4px 0 16px" }}>{t("Marque o que aparece na tela cheia (bom para deixar num tablet). Fica salvo na sua conta.")}</p>
      <div className="tc-lista">
        {opcoes.map((m) => (
          <label key={m.id} className="tc-op">
            <input type="checkbox" checked={marcados.includes(m.id)} onChange={() => trocar(m.id)} />
            <span className="bx" style={{ color: cor(m.id), background: cor(m.id) + "1f" }}><Ic k={m.id} size={18} /></span>
            <span>{m.nome}</span>
          </label>
        ))}
      </div>
      <button className="btn" style={{ marginTop: 18 }} disabled={!vis.length} onClick={abrir}><Ic k="telacheia" size={18} /> {t("Abrir tela cheia")}</button>
    </div>
  );
}

function AgendaCompleta({ comp, acoes }) {
  const dias = useMemo(() => {
    const g = {};
    comp.forEach((c) => { const k = ymd(new Date(c.quando)); (g[k] = g[k] || []).push(c); });
    return Object.entries(g);
  }, [comp]);
  return (
    <div>
      <h2>{t("Agenda")}</h2>
      <p className="mu small" style={{ marginBottom: 14 }}>{t("Próximos compromissos")}</p>
      <NovoCompromisso onAdd={acoes.addComp} comData />
      {!dias.length && <p className="mu small" style={{ marginTop: 16 }}>{t("Nada marcado.")}</p>}
      {dias.map(([dia, itens]) => (
        <div key={dia} style={{ marginTop: 18 }}>
          <div className="dia">{new Date(dia + "T12:00").toLocaleDateString(LANG, { weekday: "long", day: "numeric", month: "long" })}</div>
          <AgendaLista itens={itens} onDel={acoes.delComp} />
        </div>
      ))}
    </div>
  );
}

const ACAO = { liberado: t("liberou"), bloqueado: t("bloqueou"), reativado: t("reativou"), validade: t("mudou a validade de"), removido: t("removeu") };
const ini2 = (txt) => (txt.replace(/[^A-Za-zÀ-ú@ ]/g, "").split(/[ @]/).filter(Boolean).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join("") || "?").toUpperCase();
const statusDe = (a, hoje, em7) => !a ? null : !a.ativo ? "off" : a.validade && a.validade < hoje ? "venc" : a.validade && a.validade <= em7 ? "logo" : "ok";

function Gerencia({ modulos, avisar, recarregarModulos }) {
  const [acessos, setAcessos] = useState(null);
  const [contas, setContas] = useState([]);
  const [log, setLog] = useState([]);
  const [busca, setBusca] = useState("");
  const [semLista, setSemLista] = useState(false); // modo leitura: esconde a lista de cursos
  const [sel, setSel] = useState(null); // e-mail | "#catalogo" | null
  const [extra, setExtra] = useState([]); // e-mails novos ainda sem acesso

  const hoje = ymd(new Date());
  const em7 = ymd(new Date(Date.now() + 7 * 864e5));

  const carregar = useCallback(async () => {
    try {
      const [a, u] = await Promise.all([api.db("acessos?select=*&order=email,modulo"), api.rpc("usuarios")]);
      setAcessos(a); setContas(u);
    } catch (e) { avisar(e.message); setAcessos([]); }
  }, [avisar]);
  useEffect(() => { carregar(); }, [carregar]);

  const carregarLog = useCallback(async (email) => {
    try { setLog(await api.db(`acessos_log?select=*&email=eq.${encodeURIComponent(email)}&order=quando.desc&limit=30`)); }
    catch { setLog([]); }
  }, []);
  useEffect(() => { if (sel && sel !== "#catalogo") carregarLog(sel); }, [sel, carregarLog]);

  const pessoas = useMemo(() => {
    const m = new Map();
    contas.forEach((c) => m.set(c.email, { ...c }));
    (acessos || []).forEach((a) => { if (!m.has(a.email)) m.set(a.email, { email: a.email, nome: "" }); });
    extra.forEach((e) => { if (!m.has(e)) m.set(e, { email: e, nome: "" }); });
    return [...m.values()].map((p) => {
      const meus = (acessos || []).filter((a) => a.email === p.email);
      const st = meus.map((a) => statusDe(a, hoje, em7));
      return { ...p, meus, alerta: st.includes("venc") ? "venc" : st.includes("logo") ? "logo" : null, ativos: meus.filter((a) => a.ativo).length };
    }).sort((a, b) => (a.nome || a.email).localeCompare(b.nome || b.email));
  }, [contas, acessos, extra, hoje, em7]);

  const f = busca.trim().toLowerCase();
  const lista = pessoas.filter((p) => !f || p.email.includes(f) || (p.nome || "").toLowerCase().includes(f));
  const pessoa = pessoas.find((p) => p.email === sel);

  const depois = (email) => { carregarLog(email); };
  const filtro = (email, modulo) => `acessos?email=eq.${encodeURIComponent(email)}&modulo=eq.${encodeURIComponent(modulo)}`;
  const mudar = async (a, campos) => {
    try {
      const [r] = await api.db(filtro(a.email, a.modulo), { method: "PATCH", body: campos, prefer: "return=representation" });
      if (!r) throw new Error(t("Sem permissão para isso."));
      setAcessos((xs) => xs.map((x) => (x.email === a.email && x.modulo === a.modulo ? r : x))); depois(a.email);
    } catch (e) { avisar(e.message); }
  };
  const liberar = async (email, modulo) => {
    try {
      const [r] = await api.db("acessos", { method: "POST", body: { email, modulo, ativo: true }, prefer: "return=representation" });
      setAcessos((xs) => [...xs, r]); depois(email);
    } catch (e) { avisar(e.message); }
  };
  const remover = async (a) => {
    if (!confirm(t("Remover o acesso de {0} ao {1}? O histórico fica guardado e os dados da pessoa no módulo não são apagados.", a.email, a.modulo))) return;
    try { await api.db(filtro(a.email, a.modulo), { method: "DELETE" }); setAcessos((xs) => xs.filter((x) => x !== a)); depois(a.email); }
    catch (e) { avisar(e.message); }
  };
  const bloquearTudo = async (p) => {
    if (!confirm(t("Bloquear todos os módulos de {0}? Nada é apagado; dá para reativar depois.", p.email))) return;
    try {
      const rs = await api.db(`acessos?email=eq.${encodeURIComponent(p.email)}&ativo=is.true`, { method: "PATCH", body: { ativo: false }, prefer: "return=representation" });
      setAcessos((xs) => xs.map((x) => rs.find((r) => r.email === x.email && r.modulo === x.modulo) || x)); depois(p.email);
    } catch (e) { avisar(e.message); }
  };
  const novoUsuario = () => {
    const e = (prompt(t("E-mail da pessoa (o mesmo da conta Google dela):")) || "").trim().toLowerCase();
    if (!e) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return avisar(t("E-mail inválido."));
    setExtra((xs) => [...xs, e]); setSel(e);
  };

  const nomeMod = (id) => modulos.find((m) => m.id === id)?.nome || id;

  return (
    <div className={`ger ${sel ? "com-sel" : ""}`}>
      <aside className="glista">
        <div className="add" style={{ marginTop: 0 }}>
          <input aria-label={t("Buscar pessoa")} placeholder={t("Buscar")} value={busca} onChange={(e) => setBusca(e.target.value)} />
          <button className="btn sm" onClick={novoUsuario} aria-label={t("Novo usuário")}>+</button>
        </div>
        <div className="scroll">
          {acessos === null && <p className="mu small">{t("Carregando…")}</p>}
          {lista.map((p) => (
            <button key={p.email} className={`gp ${sel === p.email ? "on" : ""}`} onClick={() => setSel(p.email)}>
              <span className="cav">{ini2(p.nome || p.email)}</span>
              <span className="grow"><span className="nm">{p.nome || p.email}</span><span className="mu small">{p.ativos} {t("módulo")}{p.ativos === 1 ? "" : "s"}{p.nome ? ` · ${p.email}` : ""}</span></span>
              {p.alerta && <i className="dot" style={{ background: p.alerta === "venc" ? "var(--bad)" : "var(--warn)" }} title={p.alerta === "venc" ? t("Licença vencida") : t("Vence em 7 dias")} />}
            </button>
          ))}
        </div>
        <button className={`btn sm full cat ${sel === "#catalogo" ? "on" : ""}`} onClick={() => setSel("#catalogo")}>{t("Módulos do catálogo")}</button>
      </aside>

      <section className="gficha">
        {!sel && <p className="mu" style={{ margin: "auto" }}>{t("Escolha uma pessoa à esquerda.")}</p>}
        {sel === "#catalogo" && <Catalogo modulos={modulos} avisar={avisar} recarregar={recarregarModulos} voltar={() => setSel(null)} />}
        {pessoa && (
          <>
            <div className="gfh">
              <button className="ghost voltar" onClick={() => setSel(null)} aria-label={t("Voltar")}>‹</button>
              <span className="cav big">{ini2(pessoa.nome || pessoa.email)}</span>
              <div className="grow">
                <h2>{pessoa.nome || pessoa.email}</h2>
                <div className="mu small">{pessoa.nome ? pessoa.email + " · " : ""}{pessoa.criado ? t("conta desde {0}", br(ymd(new Date(pessoa.criado)))) : t("ainda não entrou")}{pessoa.ultimo_login ? t(" · último acesso {0}", br(ymd(new Date(pessoa.ultimo_login)))) : ""}</div>
              </div>
              {pessoa.ativos > 0 && <button className="btn sm sec" onClick={() => bloquearTudo(pessoa)}>{t("Bloquear tudo")}</button>}
            </div>
            <h3 className="sub">{t("Módulos")}</h3>
            <div className="gmods">
              {modulos.map((m) => {
                const a = pessoa.meus.find((x) => x.modulo === m.id);
                const st = statusDe(a, hoje, em7);
                return (
                  <div key={m.id} className={`gm ${a?.ativo ? "on" : ""}`} style={a?.ativo ? { borderColor: cor(m.id) + "66", background: cor(m.id) + "0d" } : undefined}>
                    <div className="gmh">
                      <i className="dot" style={{ background: cor(m.id) }} /><b>{m.nome}</b>
                      {a && <label className="sw"><input type="checkbox" checked={a.ativo} onChange={() => mudar(a, { ativo: !a.ativo })} aria-label={t("{0} ativo", m.nome)} /><i /></label>}
                    </div>
                    {a ? (
                      <>
                        <div className="mu small">{st === "off" ? t("Bloqueado") : st === "venc" ? t("Vencido em") : t("Válido até")}</div>
                        <div className="gmv">
                          <input type="date" className={st === "venc" ? "venc" : st === "logo" ? "aviso" : ""} value={a.validade || ""} aria-label={t("Validade {0}", m.nome)} onChange={(e) => mudar(a, { validade: e.target.value || null })} />
                          <button className="ghost" aria-label={t("Remover {0}", m.nome)} onClick={() => remover(a)}><Ic k="trash" size={16} /></button>
                        </div>
                        {!a.validade && <div className="mu small">{t("sem prazo")}</div>}
                      </>
                    ) : (
                      <><div className="mu small">{t("Sem acesso")}</div><button className="btn sm sec" onClick={() => liberar(pessoa.email, m.id)}>{t("Liberar")}</button></>
                    )}
                  </div>
                );
              })}
            </div>
            <h3 className="sub">{t("Histórico")}</h3>
            {!log.length ? <p className="mu small">{t("Sem registros.")}</p> : (
              <div className="hist">{log.map((l) => (
                <div key={l.id} className="small"><span className="mu">{new Date(l.quando).toLocaleString(LANG, { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" })}</span> · {l.por === "sql" ? "SQL" : l.por} {ACAO[l.acao] || l.acao} <b>{nomeMod(l.modulo)}</b>{l.acao === "validade" || l.acao === "liberado" ? ` (${l.validade ? t("até ") + br(l.validade) : t("sem prazo")})` : ""}</div>
              ))}</div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function Catalogo({ modulos, avisar, recarregar, voltar }) {
  const [novo, setNovo] = useState({ id: "", nome: "", descricao: "", url: "" });
  const [busy, setBusy] = useState(false);
  const salvar = async (m, campos) => {
    try { await api.db(`modulos?id=eq.${encodeURIComponent(m.id)}`, { method: "PATCH", body: campos }); recarregar(); }
    catch (e) { avisar(e.message); }
  };
  const criar = async (e) => {
    e.preventDefault();
    const id = novo.id.trim().toLowerCase();
    if (!/^[a-z0-9_-]{2,30}$/.test(id)) return avisar(t("Código: 2 a 30 letras minúsculas, números, - ou _ (ex.: estoque)."));
    if (!novo.nome.trim()) return avisar(t("Informe o nome."));
    if (novo.url && !/^https:\/\//.test(novo.url.trim())) return avisar(t("O endereço precisa começar com https://"));
    setBusy(true);
    try {
      await api.db("modulos", { method: "POST", body: { id, nome: novo.nome.trim(), descricao: novo.descricao.trim() || null, url: novo.url.trim() || null, ordem: modulos.length + 1 } });
      setNovo({ id: "", nome: "", descricao: "", url: "" }); recarregar(); avisar(t("Módulo criado."), true);
    } catch (e2) { avisar(e2.status === 409 ? t("Já existe um módulo com esse código.") : e2.message); }
    setBusy(false);
  };
  const urlOk = (v) => !v || /^https:\/\//.test(v);
  return (
    <div>
      <div className="gfh"><button className="ghost voltar" onClick={voltar} aria-label={t("Voltar")}>‹</button><h2 className="grow">{t("Módulos do catálogo")}</h2></div>
      <p className="mu small" style={{ margin: "4px 0 14px" }}>{t("Endereço vazio = \"Em breve\". Ao sair do campo, salva.")}</p>
      <div className="tbl">
        {modulos.map((m) => (
          <div className="tr cat" key={m.id}>
            <span><i className="dot" style={{ background: cor(m.id) }} /> <code className="mu small">{m.id}</code></span>
            <input aria-label={t("Nome {0}", m.id)} defaultValue={m.nome} onBlur={(e) => e.target.value.trim() && e.target.value !== m.nome && salvar(m, { nome: e.target.value.trim() })} />
            <input aria-label={t("Descrição {0}", m.id)} defaultValue={m.descricao || ""} placeholder={t("descrição")} onBlur={(e) => e.target.value !== (m.descricao || "") && salvar(m, { descricao: e.target.value.trim() || null })} />
            <input aria-label={t("Endereço {0}", m.id)} defaultValue={m.url || ""} placeholder={t("https://… (vazio = em breve)")} onBlur={(e) => { const v = e.target.value.trim(); if (v === (m.url || "")) return; if (!urlOk(v)) return avisar(t("O endereço precisa começar com https://")); salvar(m, { url: v || null }); }} />
          </div>
        ))}
      </div>
      <h3 className="sub">{t("Novo módulo")}</h3>
      <form className="add wrap" onSubmit={criar}>
        <input aria-label={t("Código")} placeholder={t("código (ex.: estoque)")} value={novo.id} onChange={(e) => setNovo({ ...novo, id: e.target.value })} style={{ maxWidth: 180 }} />
        <input aria-label={t("Nome")} placeholder={t("Nome")} value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
        <input aria-label={t("Descrição")} placeholder={t("Descrição")} value={novo.descricao} onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} />
        <input aria-label={t("Endereço")} placeholder="https://…" value={novo.url} onChange={(e) => setNovo({ ...novo, url: e.target.value })} />
        <button className="btn sm" disabled={busy}>{t("Criar")}</button>
      </form>
    </div>
  );
}

// Estudos (visual opção 3: lista de cursos à esquerda, editor à direita).
// Os cursos do Notion chegam pela função "estudos" (só para o master), que também lê e salva o conteúdo das páginas.
const plano = (partes) => (partes || []).map((p) => p.t).join("");
function Rico({ partes }) {
  return (partes || []).map((p, i) => {
    const a = p.a || {};
    let el = p.t;
    if (a.code) el = <code>{el}</code>;
    if (a.bold) el = <b>{el}</b>;
    if (a.italic) el = <i>{el}</i>;
    if (a.strikethrough) el = <s>{el}</s>;
    if (p.href) el = <a href={p.href} target="_blank" rel="noopener noreferrer">{el}</a>;
    return <span key={i}>{el}</span>;
  });
}
const EDITA = ["paragraph", "heading_1", "heading_2", "heading_3", "bulleted_list_item", "numbered_list_item", "to_do", "quote", "callout", "toggle"];

// Um bloco do Notion. Texto: toque para editar (fica marcado até salvar). Tabelas, imagens etc.: só leitura.
function Bloco({ b, n, ed }) {
  const m = ed.mud[b.id] || {};
  const editando = ed.foco === b.id;
  const texto = m.texto ?? plano(b.texto);
  const corpo = !EDITA.includes(b.tipo) ? null : editando ? (
    <textarea className="blk-in" autoFocus aria-label={t("Editar texto")} value={texto} rows={Math.max(1, Math.ceil(texto.length / 70))}
      onChange={(e) => ed.mudar(b, { texto: e.target.value })} onBlur={() => ed.setFoco(null)} />
  ) : (
    <span className={`blk-tx ${m.texto !== undefined ? "ed" : ""}`} role="button" tabIndex={0} onClick={() => ed.setFoco(b.id)}
      onKeyDown={(e) => e.key === "Enter" && ed.setFoco(b.id)}>
      {m.texto !== undefined ? m.texto : <Rico partes={b.texto} />}{!texto && <span className="mu">{t("Vazio")}</span>}
    </span>
  );
  const filhos = b.filhos && <Blocos lista={b.filhos} ed={ed} />;
  switch (b.tipo) {
    case "heading_1": return <h2 className="blk-h">{corpo}</h2>;
    case "heading_2": return <h3 className="blk-h">{corpo}</h3>;
    case "heading_3": return <h4 className="blk-h">{corpo}</h4>;
    case "paragraph": return <div className="blk">{corpo}{filhos}</div>;
    case "bulleted_list_item": return <div className="blk li"><span className="mk">•</span><div className="grow">{corpo}{filhos}</div></div>;
    case "numbered_list_item": return <div className="blk li"><span className="mk">{n}.</span><div className="grow">{corpo}{filhos}</div></div>;
    case "to_do": {
      const feito = m.feito ?? b.feito;
      return (
        <div className="blk li">
          <input type="checkbox" checked={feito} onChange={() => ed.mudar(b, { feito: !feito })} aria-label={plano(b.texto) || t("Tarefa")} className={m.feito !== undefined ? "ed" : ""} />
          <div className={`grow ${feito ? "feito" : ""}`}>{corpo}{filhos}</div>
        </div>
      );
    }
    case "quote": return <blockquote className="blk">{corpo}{filhos}</blockquote>;
    case "callout": return <div className="blk co"><span>{b.icone || "💡"}</span><div className="grow">{corpo}{filhos}</div></div>;
    case "toggle": return <details className="blk"><summary>{corpo}</summary>{filhos}</details>;
    case "child_page": case "link_to_page":
      return <button className="sub" onClick={() => ed.abrir({ id: b.tipo === "child_page" ? b.id : b.pagina, titulo: b.titulo || t("Página") })}>📄 {b.titulo || t("Página ligada")}</button>;
    case "child_database": return <div className="blk mu small">🗃️ {b.titulo || t("Banco de dados")} {t("(abra no Notion)")}</div>;
    case "divider": return <hr className="blk-hr" />;
    case "code": return <pre className="blk">{b.codigo}</pre>;
    case "image": return b.url ? <img className="blk-img" src={b.url} alt="" /> : null;
    case "bookmark": case "embed": return b.url ? <a className="blk small" href={b.url} target="_blank" rel="noopener noreferrer">🔗 {b.url}</a> : null;
    case "table": return (
      <div className="blk tblw"><table><tbody>{(b.filhos || []).map((r, i) => (
        <tr key={r.id}>{(r.celulas || []).map((c, j) => (b.cabecalho && i === 0 ? <th key={j}>{c}</th> : <td key={j}>{c}</td>))}</tr>
      ))}</tbody></table></div>
    );
    case "column_list": return <div className="blk cols">{(b.filhos || []).map((c) => <div key={c.id} className="grow">{c.filhos && <Blocos lista={c.filhos} ed={ed} />}</div>)}</div>;
    default: return <div className="blk mu small">({b.tipo.replace(/_/g, " ")}{t(": só no Notion)")}</div>;
  }
}
function Blocos({ lista, ed }) {
  let n = 0;
  return <div className="blks">{lista.map((b) => { n = b.tipo === "numbered_list_item" ? n + 1 : 0; return <Bloco key={b.id} b={b} n={n} ed={ed} />; })}</div>;
}

function Estudos({ avisar, master, semLado, setSemLado }) {
  const [mats, setMats] = useState(null);
  const [novo, setNovo] = useState("");
  const [criando, setCriando] = useState(false); // caixa "Criar matéria" aberta
  const [busca, setBusca] = useState("");
  const [semLista, setSemLista] = useState(false); // modo leitura: esconde a lista de cursos
  const [sync, setSync] = useState(master ? "…" : null); // null = sem Notion | "…" | Date | "erro"
  const [sel, setSel] = useState(null);       // matéria escolhida na lista
  const [pilha, setPilha] = useState([]);     // páginas abertas (curso → subpáginas)
  const [pag, setPag] = useState(null);       // conteúdo da página aberta | "…" | "erro"
  const [mud, setMud] = useState({});         // blocos alterados: id → {tipo, texto?, feito?}
  const [fim, setFim] = useState("");         // texto novo no fim da página
  const [foco, setFoco] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [salvoEm, setSalvoEm] = useState(null);
  const sujo = Object.keys(mud).length > 0 || fim.trim() !== "";
  const semAcento = (tx) => tx.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const visiveis = (mats || []).filter((m) => !busca.trim() || semAcento(m.titulo).includes(semAcento(busca.trim())));

  const ler = useCallback(() => api.db("estudos_materias?select=*&order=criado,titulo").then(setMats), []);
  const sincronizar = useCallback(async (aviso) => {
    setSync("…");
    try { const r = await api.estudos(); setSync(r.notion ? new Date() : null); await ler(); if (aviso) avisar(t("Cursos sincronizados com o Notion."), true); }
    catch (e) { setSync("erro"); avisar(e.message); }
  }, [ler, avisar]);
  useEffect(() => {
    ler().catch((e) => { avisar(e.message); setMats([]); });
    if (master) sincronizar(false);
  }, [ler, master, sincronizar, avisar]);

  const carregar = useCallback(async (id) => {
    setPag("…"); setMud({}); setFim(""); setFoco(null);
    try { setPag(await api.estudos("ler", { pagina: id })); }
    catch (e) { setPag("erro"); avisar(e.message); }
  }, [avisar]);
  const largar = () => !sujo || confirm(t("Você tem mudanças não salvas. Descartar?"));
  const escolher = (m) => {
    if (sel?.id === m.id || !largar()) return;
    setSel(m); setSalvoEm(null);
    if (m.notion_id && master) { setPilha([{ id: m.notion_id, titulo: m.titulo }]); carregar(m.notion_id); }
    else { setPilha([]); setPag(null); }
  };
  const abrir = (p) => { if (!largar()) return; setPilha((xs) => [...xs, p]); carregar(p.id); };
  const voltarPara = (i) => { if (!largar()) return; const p = pilha[i]; setPilha((xs) => xs.slice(0, i + 1)); carregar(p.id); };
  const fechar = () => { if (!largar()) return; setSel(null); setPilha([]); setPag(null); setMud({}); setFim(""); };
  const ed = {
    mud, foco, setFoco, abrir,
    mudar: (b, v) => setMud((x) => ({ ...x, [b.id]: { tipo: b.tipo, ...x[b.id], ...v } })),
  };
  const salvar = async () => {
    const atual = pilha[pilha.length - 1];
    setSalvando(true);
    try {
      const mudancas = Object.entries(mud).map(([id, v]) => ({ id, ...v }));
      await api.estudos("salvar", { pagina: atual.id, mudancas, novos: fim.trim() ? [fim] : [] });
      setSalvoEm(new Date());
      avisar(t("Salvo no Notion."), true);
      await carregar(atual.id);
    } catch (e) { avisar(e.message); }
    finally { setSalvando(false); }
  };

  const criar = async (e) => {
    e.preventDefault();
    const titulo = novo.trim();
    if (!titulo) return;
    try { const [r] = await api.db("estudos_materias", { method: "POST", body: { titulo }, prefer: "return=representation" }); setMats((xs) => [...(xs || []), r]); setNovo(""); setCriando(false); setBusca(""); }
    catch (err) { avisar(err.message); }
  };
  const apagar = async (m) => {
    if (!confirm(t("Apagar a matéria \"{0}\"?", m.titulo))) return;
    try { await api.db(`estudos_materias?id=eq.${m.id}`, { method: "DELETE" }); setMats((xs) => xs.filter((x) => x.id !== m.id)); setSel(null); }
    catch (err) { avisar(err.message); }
  };

  return (
    <div className="est">
      <div className={`estl ${sel ? "hide-m" : ""} ${semLista ? "esconde-d" : ""}`}>
        <div className="esth">
          <h2>{t("Estudos")}</h2>
          {sync !== null && (
            <button className="sync small" onClick={() => sincronizar(true)} disabled={sync === "…"} title={t("Sincronizar a lista com o Notion")}>
              <i className="dot" style={{ background: sync === "erro" ? "#f87171" : "var(--li)" }} />
              {sync === "…" ? t("Sincronizando…") : sync === "erro" ? t("Notion falhou") : t("Notion · {0}", hhmm(sync))}
            </button>
          )}
        </div>
        <input className="filtro estf" type="search" aria-label={t("Procurar curso")} placeholder={t("Procurar curso")} value={busca} onChange={(e) => setBusca(e.target.value)} />
        <button className="btn sm" onClick={() => setCriando(true)}>{t("+ Criar matéria")}</button>
        {mats === null ? <p className="mu small">{t("Carregando…")}</p> : !mats.length ? <p className="mu small">{t("Nenhuma matéria ainda.")}</p> : !visiveis.length ? <p className="mu small">{t("Nenhum curso com \"")}{busca}".</p> : (
          <nav className="estlista" aria-label={t("Matérias")}>
            {visiveis.map((m) => (
              <button key={m.id} className={sel?.id === m.id ? "on" : ""} aria-current={sel?.id === m.id} onClick={() => escolher(m)}>
                <span aria-hidden="true">{m.icone || "📘"}</span><span className="grow">{m.titulo}</span>
              </button>
            ))}
          </nav>
        )}
      </div>

      <div className={`este ${sel ? "" : "hide-m"}`}>
        {!sel ? <p className="mu" style={{ margin: "auto" }}>{t("Escolha um curso na lista.")}</p> : (
          <>
            <div className="estbar">
              <button className="ghost hide-m" onClick={() => setSemLista((v) => !v)} aria-label={semLista ? t("Mostrar a lista de cursos") : t("Esconder a lista de cursos")} title={semLista ? t("Mostrar cursos") : t("Esconder cursos")}>{semLista ? "»" : "«"}</button>
              <button className="ghost small show-m" onClick={fechar}>{t("← Cursos")}</button>
              <div className="trilha small mu grow">
                {pilha.map((p, i) => (
                  <span key={i}>{i > 0 && " / "}{i < pilha.length - 1 ? <button className="lnk" onClick={() => voltarPara(i)}>{p.titulo}</button> : p.titulo}</span>
                ))}
              </div>
              {pag && pag !== "…" && pag !== "erro" && (
                <>
                  <span className="sync small">{sujo ? <><i className="dot" style={{ background: "#fbbf24" }} />{t("Não salvo")}</> : salvoEm ? <><i className="dot" style={{ background: "var(--li)" }} />{t("Salvo no Notion ·")} {hhmm(salvoEm)}</> : null}</span>
                  {sujo && <button className="ghost small" onClick={() => { setMud({}); setFim(""); }}>{t("Descartar")}</button>}
                  <button className="btn sm" onClick={salvar} disabled={!sujo || salvando}>{salvando ? t("Salvando…") : t("Salvar no Notion")}</button>
                </>
              )}
              <button className="ghost hide-m" onClick={() => setSemLado((v) => !v)} aria-label={semLado ? t("Mostrar Agenda e To-do") : t("Esconder Agenda e To-do")} title={semLado ? t("Mostrar Agenda e To-do") : t("Esconder Agenda e To-do")}>{semLado ? "«" : "»"}</button>
            </div>
            {!sel.notion_id ? (
              <div className="estdoc">
                <h1>{sel.icone || "📘"} {sel.titulo}</h1>
                <p className="mu small">{t("Matéria criada no painel, sem página no Notion.")}</p>
                <button className="ghost small" style={{ marginTop: 12 }} onClick={() => apagar(sel)}><Ic k="trash" size={16} /> {t("Apagar matéria")}</button>
              </div>
            ) : !master ? <p className="mu small">{t("Só o dono do Notion abre este conteúdo.")}</p>
              : pag === "…" ? <p className="mu small">{t("Abrindo a página do Notion…")}</p>
              : pag === "erro" ? <div><p className="err">{t("Não foi possível abrir a página.")}</p><button className="btn sm" style={{ marginTop: 10 }} onClick={() => carregar(pilha[pilha.length - 1].id)}>{t("Tentar de novo")}</button></div>
              : pag && (
                <div className="estdoc">
                  {pag.icone && <div className="estic" aria-hidden="true">{pag.icone}</div>}
                  <h1>{pag.titulo}</h1>
                  <Blocos lista={pag.blocos} ed={ed} />
                  <textarea className="blk-in fim" aria-label={t("Escrever no fim da página")} placeholder={t("Escrever no fim da página…")} value={fim} onChange={(e) => setFim(e.target.value)} rows={2} />
                  <p className="mu small" style={{ marginTop: 14 }}>{t("Toque num texto para editar. Ao salvar, o texto editado perde negrito e links daquele trecho.")} <a href={pag.url} target="_blank" rel="noopener noreferrer">{t("Abrir no Notion ↗")}</a></p>
                </div>
              )}
          </>
        )}
      </div>

      {criando && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="cm-t" onKeyDown={(e) => e.key === "Escape" && setCriando(false)}>
          <form className="bn" onSubmit={criar}>
            <h2 id="cm-t">{t("Criar matéria")}</h2>
            <input className="filtro" style={{ maxWidth: "none", margin: 0 }} autoFocus aria-label={t("Nome da matéria")} placeholder={t("Nome da matéria")} maxLength={200} value={novo} onChange={(e) => setNovo(e.target.value)} />
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="ghost" onClick={() => { setCriando(false); setNovo(""); }}>{t("Cancelar")}</button>
              <button className="btn sm" disabled={!novo.trim()}>{t("Criar")}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ---------- app ---------- */
export default function App() {
  const [user, setUser] = useState(undefined); // undefined = carregando
  const [erroLogin, setErroLogin] = useState("");
  const [modulos, setModulos] = useState([]);
  const [catalogo, setCatalogo] = useState([]);
  const [master, setMaster] = useState(false);
  const [comp, setComp] = useState([]);
  const [tarefas, setTarefas] = useState([]);
  const [aberto, setAberto] = useState(null);
  const [aba, setAba] = useState("mod"); // celular: mod | agenda | todo
  const [toast, setToast] = useState(null);
  const [menu, setMenu] = useState(false);
  const [tema, setTema] = useState(TEMA_INICIAL);
  const trocarTema = () => { const n = tema === "light" ? "dark" : "light"; aplicarTema(n); setTema(n); };
  const [novidade, setNovidade] = useState(null);
  const [erroCarga, setErroCarga] = useState("");
  const [pronto, setPronto] = useState(false); // módulos já carregados
  const [google, setGoogle] = useState(null); // null = verificando | false | true
  const [sincronizando, setSincronizando] = useState(false);
  // Barra lateral de módulos: aberta ou recolhida (some de vez). Guardada no aparelho; no celular começa recolhida.
  const [lateral, setLateral] = useState(() => { try { const v = localStorage.getItem("orbe_painel_lateral"); return v ? v === "1" : window.innerWidth > 900; } catch { return true; } });
  const mudarLateral = (v) => { setLateral(v); try { localStorage.setItem("orbe_painel_lateral", v ? "1" : "0"); } catch { /* ignora */ } };
  // Esconde a coluna Agenda/To-do (qualquer módulo, no computador). Guardado no aparelho.
  const [semLado, setSemLadoBase] = useState(() => { try { return localStorage.getItem("orbe_painel_semlado") === "1"; } catch { return false; } });
  const setSemLado = (f) => setSemLadoBase((v) => { const n = typeof f === "function" ? f(v) : f; try { localStorage.setItem("orbe_painel_semlado", n ? "1" : "0"); } catch { /* ignora */ } return n; });

  // Quantas vezes cada módulo foi aberto (por pessoa, neste aparelho): o Início mostra os mais usados primeiro.
  const [usos, setUsos] = useState({});
  useEffect(() => { if (!user?.id) return; try { setUsos(JSON.parse(localStorage.getItem("orbe_painel_usos_" + user.id)) || {}); } catch { setUsos({}); } }, [user?.id]);
  // Tela cheia do módulo aberto: tenta a tela cheia do navegador; onde não existe (iPhone), o quadro cobre a janela.
  const [cheia, setCheia] = useState(false);
  const mudarCheia = (v) => {
    setCheia(v);
    try {
      if (v && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
      if (!v && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    } catch { /* sem tela cheia do navegador: fica só o quadro */ }
  };
  useEffect(() => {
    if (!cheia) return;
    const tecla = (e) => { if (e.key === "Escape") mudarCheia(false); };
    const saiu = () => { if (!document.fullscreenElement) setCheia(false); };
    window.addEventListener("keydown", tecla);
    document.addEventListener("fullscreenchange", saiu);
    return () => { window.removeEventListener("keydown", tecla); document.removeEventListener("fullscreenchange", saiu); };
  }, [cheia]);

  const avisar = useCallback((msg, ok = false) => { setToast({ msg, ok }); setTimeout(() => setToast(null), 4500); }, []);

  useEffect(() => {
    if (!api) { setUser(null); return; }
    api.restore().then(setUser).catch((e) => { setErroLogin(e.message); setUser(null); });
  }, []);

  // Login único: apps Orbe abertos aqui dentro (mesmo Supabase) pedem o token de acesso em vez de pedir login.
  // Só responde aos endereços da lista e só o token de acesso (o refresh token fica só com o painel).
  useEffect(() => {
    if (!user) return;
    const ouvir = async (ev) => {
      if (!APPS_LOGIN_UNICO.includes(ev.origin) || ev.data?.tipo !== "orbe:pedir-sessao" || !ev.source) return;
      try { ev.source.postMessage({ tipo: "orbe:sessao", sessao: await api.acesso() }, ev.origin); }
      catch { ev.source.postMessage({ tipo: "orbe:sessao", sessao: null }, ev.origin); }
    };
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, [user]);

  const carregar = useCallback(async (u) => {
    const hoje = ymd(new Date());
    const inicio = new Date(); inicio.setHours(0, 0, 0, 0);
    try {
      // conta nova no painel ganha Agenda + Tela cheia (regra no banco: painel.entrar)
      await api.rpc("entrar").catch(() => {});
      const [mods, meus, sou, cs, ts] = await Promise.all([
        api.db("modulos?select=*&order=ordem"),
        api.db(`acessos?select=modulo,validade&email=eq.${encodeURIComponent(u.email)}&ativo=is.true&or=(validade.is.null,validade.gte.${hoje})`),
        api.rpc("sou_master"),
        api.db(`compromissos?select=*&quando=gte.${encodeURIComponent(inicio.toISOString())}&order=quando&limit=300`),
        api.db("tarefas?select=*&order=feito,criado.desc&limit=300"),
      ]);
      const lib = Object.fromEntries(meus.map((a) => [a.modulo, a.validade]));
      setCatalogo(mods);
      setModulos(mods.filter((m) => m.id in lib).map((m) => ({ ...m, nome: t(m.nome), descricao: t(m.descricao), validade: lib[m.id] })));
      setMaster(sou === true);
      setComp(cs); setTarefas(ts); setErroCarga(""); setPronto(true);
    } catch (e) {
      if (e.expired) { setUser(null); return; }
      setErroCarga(e.message);
    }
  }, [avisar]);

  const lerComp = useCallback(async () => {
    const inicio = new Date(); inicio.setHours(0, 0, 0, 0);
    setComp(await api.db(`compromissos?select=*&quando=gte.${encodeURIComponent(inicio.toISOString())}&order=quando&limit=300`));
  }, []);
  // Google Agenda: envia o que foi criado aqui e traz o que está lá
  const sincronizar = useCallback(async (silencioso = true) => {
    setSincronizando(true);
    try { const r = await api.agenda("sync"); setGoogle(!!r.google); if (r.google) await lerComp(); if (!silencioso) avisar(r.google ? t("Agenda sincronizada com o Google.") : t("Google Agenda não está ligado."), r.google); }
    catch (e) { setGoogle((g) => g ?? false); if (!silencioso || e.message.startsWith(t("O Google"))) avisar(e.message); }
    finally { setSincronizando(false); }
  }, [avisar, lerComp]);

  useEffect(() => {
    if (!user) return;
    carregar(user);
    sincronizar();
    const r = new URLSearchParams(location.search).get("agenda");
    if (r) {
      try { history.replaceState(null, "", location.pathname); } catch { /* ignora */ }
      avisar({ google_ok: t("Google Agenda ligado!"), google_cancelado: t("Ligação com o Google cancelada."), google_expirou: t("Demorou demais. Tente ligar de novo."), google_erro: t("O Google não liberou o acesso. Tente de novo.") }[r] || t("Não foi possível ligar a agenda."), r === "google_ok");
    }
    try {
      const visto = localStorage.getItem("orbe_painel_novidades");
      if (visto !== APP_VERSION) setNovidade(NOVIDADES.find((n) => n.versao === APP_VERSION) || null);
    } catch { /* ignora */ }
  }, [user, carregar, sincronizar, avisar]);

  // ações agenda / to-do: só atualiza a tela depois que o banco confirmou
  const acoes = useMemo(() => ({
    addComp: async (c) => {
      try { const [r] = await api.db("compromissos", { method: "POST", body: c, prefer: "return=representation" }); setComp((xs) => [...xs, r].sort((a, b) => a.quando.localeCompare(b.quando))); }
      catch (e) { avisar(e.message); return false; }
      if (google) sincronizar(); // envia para o Google
      return true;
    },
    delComp: async (c) => {
      if (!confirm(t("Apagar \"{0}\"?{1}", c.titulo, c.google_id ? t(" Ele sai também do Google Agenda.") : ""))) return;
      try {
        if (c.google_id) await api.agenda("apagar", { id: c.id });
        else await api.db(`compromissos?id=eq.${c.id}`, { method: "DELETE" });
        setComp((xs) => xs.filter((x) => x.id !== c.id));
      } catch (e) { avisar(e.message); }
    },
    google, sincronizando,
    sincronizar: () => sincronizar(false),
    ligarGoogle: async () => {
      try { const { url } = await api.agenda("conectar"); location.href = url; }
      catch (e) { avisar(e.message); }
    },
    desligarGoogle: async () => {
      if (!confirm(t("Desligar o Google Agenda? Os compromissos continuam no Google; aqui no painel saem os que estão ligados a ele."))) return;
      try { await api.agenda("desconectar"); setGoogle(false); await lerComp(); avisar(t("Google Agenda desligado."), true); }
      catch (e) { avisar(e.message); }
    },
    addTarefa: async (texto) => {
      try { const [r] = await api.db("tarefas", { method: "POST", body: { texto }, prefer: "return=representation" }); setTarefas((xs) => [r, ...xs]); return true; }
      catch (e) { avisar(e.message); return false; }
    },
    toggleTarefa: async (tx) => {
      try { const [r] = await api.db(`tarefas?id=eq.${tx.id}`, { method: "PATCH", body: { feito: !tx.feito }, prefer: "return=representation" }); setTarefas((xs) => xs.map((x) => (x.id === tx.id ? r : x))); }
      catch (e) { avisar(e.message); }
    },
    delTarefa: async (tx) => {
      if (!confirm(t("Apagar \"{0}\"?", tx.texto))) return;
      try { await api.db(`tarefas?id=eq.${tx.id}`, { method: "DELETE" }); setTarefas((xs) => xs.filter((x) => x.id !== tx.id)); }
      catch (e) { avisar(e.message); }
    },
  }), [avisar, google, sincronizando, sincronizar, lerComp]);

  const sair = async () => { await api.signOut(); setPronto(false); setModulos([]); setMaster(false); setUser(null); setAberto(null); setMenu(false); };
  const fecharNovidade = () => { try { localStorage.setItem("orbe_painel_novidades", APP_VERSION); } catch { /* ignora */ } setNovidade(null); };

  if (user === undefined) return <div className="loading"><i className="orb" /></div>;
  if (!user) return <Login erro={erroLogin} />;

  // Sem nenhum módulo liberado (e sem ser master): sem painel. O banco também bloqueia Agenda e To-do (RLS).
  if (pronto && !master && !modulos.length && !erroCarga) return (
    <div className="login">
      <div className="lbox">
        <Logo />
        <h1>{t("Acesso não liberado")}</h1>
        <p className="mu"><b>{user.email}</b> {t("não tem nenhum módulo liberado no momento. Fale com a Orbe para liberar.")}</p>
        <button className="btn full" onClick={sair}>{t("Sair")}</button>
      </div>
    </div>
  );

  const todos = master ? [...modulos, { id: "gerencia", nome: t("Gerência"), descricao: t("Acessos de todos") }] : modulos;
  // Início: mais usados primeiro (empate mantém a ordem do catálogo). Barra lateral: ordem alfabética no idioma escolhido.
  const cards = todos.map((m, i) => [m, i]).sort((a, b) => (usos[b[0].id] || 0) - (usos[a[0].id] || 0) || a[1] - b[1]).map(([m]) => m);
  const naLateral = [...todos].sort((a, b) => a.nome.localeCompare(b.nome, LANG));
  const abrir = (m) => {
    setAberto(m); setAba("mod"); window.scrollTo(0, 0);
    if (aberto?.id === m.id) return;
    setUsos((u) => { const n = { ...u, [m.id]: (u[m.id] || 0) + 1 }; try { localStorage.setItem("orbe_painel_usos_" + user.id, JSON.stringify(n)); } catch { /* ignora */ } return n; });
  };
  const voltarInicio = () => { if (cheia) mudarCheia(false); setAberto(null); };
  const nome = (user.name || user.email).split(" ")[0];
  const iniciais = (user.name ? user.name.split(" ").filter(Boolean).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join("") : user.email.slice(0, 2)).toUpperCase();
  const compHoje = comp.filter((c) => mesmoDia(c.quando));
  const pendentes = tarefas.filter((tx) => !tx.feito).length;

  const previa = (m) => {
    if (m.id === "agenda") return { txt: compHoje.length ? t("Próximo às {0}", hhmm(compHoje[0].quando)) : t("Nada hoje"), n: compHoje.length };
    if (m.id === "ias") return { txt: t("Só você vê"), n: null };
    if (m.id === "estudos") return { txt: t("Suas matérias e cursos"), n: null };
    if (m.id === "financeiro") return { txt: t("Contas do mês"), n: null };
    if (m.id === "telacheia") return { txt: t("Monte sua tela para o tablet"), n: null };
    if (m.id === "gerencia") return { txt: t("Liberar e bloquear módulos"), n: "★" };
    return { txt: m.url ? (m.validade ? t("Válido até {0}", br(m.validade)) : t("Acesso liberado")) : t("Em breve"), n: null };
  };

  return (
    <div className="app">
      <header className="top">
        {aberto && <button className="ghost lat-bt" onClick={() => mudarLateral(!lateral)} aria-label={lateral ? t("Recolher módulos") : t("Mostrar módulos")} aria-expanded={lateral} title={lateral ? t("Recolher módulos") : t("Mostrar módulos")}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M9 4v16" stroke="currentColor" strokeWidth="1.8" />{lateral && <rect x="4" y="5" width="4.2" height="14" rx="1.5" fill="currentColor" opacity=".5" />}</svg>
        </button>}
        <button className="ghost logobtn" onClick={voltarInicio} aria-label={t("Início")}><Logo /></button>
        {aberto && <b className="top-nome">{aberto.nome}</b>}
        {aberto && <button className="ghost lat-bt cheia-bt" onClick={() => { setAba("mod"); mudarCheia(true); }} aria-label={t("Tela cheia")} title={t("Tela cheia")}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
        </button>}
        {aberto && aberto.id !== "gerencia" && <button className="ghost lat-bt hide-m" onClick={() => setSemLado((v) => !v)} aria-pressed={semLado}
          aria-label={semLado ? t("Mostrar Agenda e To-do") : t("Esconder Agenda e To-do")} title={semLado ? t("Mostrar Agenda e To-do") : t("Esconder Agenda e To-do")}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M15 4v16" stroke="currentColor" strokeWidth="1.8" />{!semLado && <rect x="15.8" y="5" width="4.2" height="14" rx="1.5" fill="currentColor" opacity=".5" />}</svg>
        </button>}
        <span className="ver">v{APP_VERSION}{APP_CHANNEL ? ` ${APP_CHANNEL}` : ""}</span>
        <div className="pref">
          <div className="lang" role="group" aria-label={t("Idioma")}>
            {[["pt-BR", "PT", "Português"], ["en-US", "EN", "English"]].map(([v, s, nomeL]) => (
              <button key={v} className={LANG === v ? "on" : ""} aria-pressed={LANG === v} aria-label={nomeL} onClick={() => LANG !== v && setLang(v)}>{s}</button>
            ))}
          </div>
          <button className="tema-bt" onClick={trocarTema} aria-label={tema === "light" ? t("Mudar para o modo escuro") : t("Mudar para o modo claro")} title={tema === "light" ? t("Mudar para o modo escuro") : t("Mudar para o modo claro")}>
            {tema === "light"
              ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" /></svg>
              : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>}
          </button>
        </div>
        <a className="ghost site-bt" href="https://orbehub.app" target="_blank" rel="noopener noreferrer" title={t("Abrir o site da Orbe (nova aba)")} aria-label={t("Abrir o site da Orbe (nova aba)")}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></svg>
          <span className="hide-m">{t("orbehub.app")}</span>
        </a>
        <div className="me">
          <button className="av" onClick={() => setMenu((v) => !v)} aria-label={t("Conta")} aria-expanded={menu}>
            {user.avatar ? <img src={user.avatar} alt="" referrerPolicy="no-referrer" /> : iniciais}
          </button>
          {menu && (
            <div className="menu">
              <div className="small">{user.email}</div>
              <div className="mu small">{t("Painel v")}{APP_VERSION} {t("· build")} {APP_BUILD}</div>
              <button className="btn sm full" onClick={sair}>{t("Sair")}</button>
            </div>
          )}
        </div>
      </header>

      {!aberto ? (
        <main className="home">
          <h1>{saudacao()}, {nome} <span className="mu">{hojeLongo()}</span></h1>
          {erroCarga && <div className="bn vazio"><p className="err" style={{ marginTop: 0 }}>{t("Não foi possível carregar seus módulos:")} {erroCarga}</p><button className="btn sm" style={{ marginTop: 10, alignSelf: "flex-start" }} onClick={() => carregar(user)}>{t("Tentar de novo")}</button></div>}
          {!erroCarga && !cards.length && <div className="bn vazio"><p>{t("Nenhum módulo liberado para")} <b>{user.email}</b> {t("ainda.")}</p><p className="mu small">{t("Fale com a Orbe para liberar o acesso.")}</p></div>}
          <div className="bento">
            {cards.map((m, i) => {
              const p = previa(m);
              return (
                <button key={m.id} className={`bn card ${i === 0 ? "big" : ""}`} onClick={() => abrir(m)}>
                  <div className="ch"><span className="bx" style={{ color: cor(m.id), background: cor(m.id) + "1f" }}><Ic k={m.id} /></span><b>{m.nome}</b></div>
                  <div className="cd">{m.descricao}</div>
                  <div className="mu small">{p.txt}</div>
                  {p.n !== null && <div className="num" style={{ color: cor(m.id) }}>{p.n}</div>}
                </button>
              );
            })}
          </div>
          {cards.length > 0 && <p className="mu small" style={{ marginTop: 14 }}>{t(pendentes === 1 ? "{0} tarefa pendente · abra um módulo para ver Agenda e To-do." : "{0} tarefas pendentes · abra um módulo para ver Agenda e To-do.", pendentes)}</p>}
        </main>
      ) : (
        <div className={`corpo ${lateral ? "" : "sem-lat"}`}>
        {lateral && <nav className="lat" aria-label={t("Módulos")}>
          {naLateral.map((m) => (
            <button key={m.id} className={`lat-i ${aberto.id === m.id ? "on" : ""}`} aria-current={aberto.id === m.id ? "page" : undefined}
              onClick={() => { abrir(m); if (window.innerWidth <= 900) mudarLateral(false); }}>
              <span style={{ color: aberto.id === m.id ? undefined : cor(m.id) }}><Ic k={m.id} size={18} /></span>{m.nome}
            </button>
          ))}
        </nav>}
        {lateral && <div className="lat-fundo" onClick={() => mudarLateral(false)} aria-hidden="true" />}
        <main className="open">
          {aberto.id !== "gerencia" && <div className="seg" role="tablist">
            {[["mod", aberto.nome], ["agenda", t("Agenda")], ["todo", "To-do"]].map(([k, tx]) => (
              <button key={k} role="tab" aria-selected={aba === k} className={aba === k ? "on" : ""} onClick={() => setAba(k)}>{tx}</button>
            ))}
          </div>}
          <section className={`bn main ${cheia ? "cheia" : ""} ${aba === "mod" || aberto.id === "gerencia" ? "" : "hide-m"} ${aberto.id === "gerencia" ? "flat" : ""} ${aberto.url && !["agenda", "gerencia", "ias"].includes(aberto.id) ? "app" : ""}`}>
            {aberto.id === "agenda" ? <AgendaCompleta comp={comp} acoes={acoes} />
              : aberto.id === "gerencia" ? <Gerencia modulos={catalogo} avisar={avisar} recarregarModulos={() => carregar(user)} />
              : aberto.id === "ias" ? <IAs api={api} avisar={avisar} />
              : aberto.id === "estudos" ? <Estudos avisar={avisar} master={master} semLado={semLado} setSemLado={setSemLado} />
              : aberto.id === "financeiro" ? <Financeiro api={api} avisar={avisar} />
              : aberto.id === "telacheia" ? <TelaCheia modulos={modulos} comp={comp} tarefas={tarefas} acoes={acoes} user={user} setUser={setUser} avisar={avisar}
                  render={(m) => m.id === "estudos" ? <Estudos avisar={avisar} master={master} semLado={false} setSemLado={() => {}} /> : m.id === "financeiro" ? <Financeiro api={api} avisar={avisar} /> : m.id === "ias" ? <IAs api={api} avisar={avisar} /> : <ModuloExterno m={m} />} />
              : <ModuloExterno m={aberto} />}
            {cheia && <button className="cheia-sair" onClick={() => mudarCheia(false)} aria-label={t("Sair da tela cheia")} title={t("Sair da tela cheia")}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></svg>
            </button>}
          </section>
          {aberto.id !== "gerencia" && <aside className={`col ${semLado ? "esconde-d" : ""}`}>
            <div className={aba === "agenda" ? "" : "hide-m"}><AgendaLado comp={comp} acoes={acoes} /></div>
            <div className={`grow ${aba === "todo" ? "" : "hide-m"}`}><Todo tarefas={tarefas} acoes={acoes} /></div>
          </aside>}
        </main>
        </div>
      )}

      {novidade && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="nov-t">
          <div className="bn">
            <h2 id="nov-t">{t("Novidades da versão")} {novidade.versao}</h2>
            <ul>{novidade.itens.map((tx) => <li key={tx}>{t(tx)}</li>)}</ul>
            <button className="btn full" onClick={fecharNovidade}>{t("Entendi")}</button>
          </div>
        </div>
      )}
      {toast && <div className={`toast ${toast.ok ? "ok" : ""}`} role="status">{toast.msg}</div>}
    </div>
  );
}

