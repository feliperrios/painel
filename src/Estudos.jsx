import { useCallback, useEffect, useState } from "react";
import { t } from "./i18n.js";
import { api, Ic, hhmm } from "./comum.jsx";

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

export default function Estudos({ avisar, master, semLado, setSemLado }) {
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
