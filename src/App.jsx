import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { t, LANG, setLang, aplicarTema, TEMA_INICIAL } from "./i18n.js";
import { api, APPS_LOGIN_UNICO, cor, Ic, GoogleG, Logo, ymd, hhmm, br, hojeLongo, saudacao, mesmoDia } from "./comum.jsx";
import { AgendaLado, Todo, AgendaCompleta } from "./Agenda.jsx";
import { APP_VERSION, APP_CHANNEL, APP_BUILD } from "./version.js";
import { NOVIDADES } from "./novidades.js";

// Telas carregadas sob demanda (cada uma vira um arquivo .js separado no build).
const Financeiro = lazy(() => import("./Financeiro.jsx"));
const IAs = lazy(() => import("./IAs.jsx"));
const Gerencia = lazy(() => import("./Gerencia.jsx"));
const Estudos = lazy(() => import("./Estudos.jsx"));
const TelaCheia = lazy(() => import("./TelaCheia.jsx"));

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
            <Suspense fallback={<p className="mu" style={{ padding: 20 }}>{t("Carregando…")}</p>}>
            {aberto.id === "agenda" ? <AgendaCompleta comp={comp} acoes={acoes} />
              : aberto.id === "gerencia" ? <Gerencia modulos={catalogo} avisar={avisar} recarregarModulos={() => carregar(user)} />
              : aberto.id === "ias" ? <IAs api={api} avisar={avisar} />
              : aberto.id === "estudos" ? <Estudos avisar={avisar} master={master} semLado={semLado} setSemLado={setSemLado} />
              : aberto.id === "financeiro" ? <Financeiro api={api} avisar={avisar} />
              : aberto.id === "telacheia" ? <TelaCheia modulos={modulos} comp={comp} tarefas={tarefas} acoes={acoes} user={user} setUser={setUser} avisar={avisar}
                  render={(m) => m.id === "estudos" ? <Estudos avisar={avisar} master={master} semLado={false} setSemLado={() => {}} /> : m.id === "financeiro" ? <Financeiro api={api} avisar={avisar} /> : m.id === "ias" ? <IAs api={api} avisar={avisar} /> : <ModuloExterno m={m} />} />
              : <ModuloExterno m={aberto} />}
            </Suspense>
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
