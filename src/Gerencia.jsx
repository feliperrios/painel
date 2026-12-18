import { useCallback, useEffect, useMemo, useState } from "react";
import { t, LANG } from "./i18n.js";
import { api, cor, Ic, ymd, br } from "./comum.jsx";

const ACAO = { liberado: t("liberou"), bloqueado: t("bloqueou"), reativado: t("reativou"), validade: t("mudou a validade de"), removido: t("removeu") };
const ini2 = (txt) => (txt.replace(/[^A-Za-zÀ-ú@ ]/g, "").split(/[ @]/).filter(Boolean).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join("") || "?").toUpperCase();
const statusDe = (a, hoje, em7) => !a ? null : !a.ativo ? "off" : a.validade && a.validade < hoje ? "venc" : a.validade && a.validade <= em7 ? "logo" : "ok";

export default function Gerencia({ modulos, avisar, recarregarModulos }) {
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
