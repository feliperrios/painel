import { useCallback, useEffect, useMemo, useState } from "react";

// IAs (só o master): Mesa (linha do tempo com filtro por IA, visual opção 3) + cards por IA à direita
// (limite de uso cadastrado à mão e conversas que a própria IA registrou pelo conector) + Registros.
// Tabelas: SQL 2026-12-17_v080_mesa_ias.sql. As IAs entram pela função "ias" (conector MCP).
const COR_IA = { claude: "#fdba74", chatgpt: "#6ee7b7", gemini: "#7dd3fc", muse: "#c4b5fd", "você": "#bef264" };
const corIA = (n) => COR_IA[String(n || "").trim().toLowerCase()] || "#67e8f9";
const quando = (d) => new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const ehImagem = (l) => /\.(png|jpe?g|webp|gif)(\?|$)/i.test(l);
// datetime-local <-> ISO (hora local)
const paraLocal = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };

export function Etiqueta({ ia }) {
  return <span className="iatag" style={{ background: corIA(ia), color: "#0b0f14" }}>{ia}</span>;
}

// Anel (visual opção 1 dos limites): cheio e lima = disponível; vermelho esvaziando até liberar.
function Anel({ lim, agora }) {
  const ini = lim.bati_em ? new Date(lim.bati_em).getTime() : null, fim = lim.libera_em ? new Date(lim.libera_em).getTime() : null;
  const preso = fim && fim > agora;
  const resta = preso && ini && fim > ini ? Math.min(1, (fim - agora) / (fim - ini)) : 1;
  const cor = preso ? "#f87171" : "#bef264";
  return (
    <svg width="64" height="64" viewBox="0 0 36 36" aria-hidden="true" style={{ flex: "none" }}>
      <circle cx="18" cy="18" r="15" fill="none" stroke="#1f2a36" strokeWidth="3" />
      <circle cx="18" cy="18" r="15" fill="none" stroke={cor} strokeWidth="3" strokeDasharray={`${resta * 94.25} 94.25`} transform="rotate(-90 18 18)" strokeLinecap="round" />
    </svg>
  );
}
const falta = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`; };

function CardIA({ lim, conversas, destino, setDestino, salvar }) {
  const [editar, setEditar] = useState(false);
  const [f, setF] = useState({ plano: lim.plano || "", regra: lim.regra || "", libera_em: lim.libera_em ? paraLocal(lim.libera_em) : "" });
  const agora = Date.now();
  const preso = lim.libera_em && new Date(lim.libera_em).getTime() > agora;
  const minhas = conversas.filter((c) => c.ia.trim().toLowerCase() === lim.ia.trim().toLowerCase());
  const ok = async (e) => {
    e.preventDefault();
    const libera = f.libera_em ? new Date(f.libera_em).toISOString() : null;
    const mudou = libera !== (lim.libera_em ? new Date(lim.libera_em).toISOString() : null);
    const pronto = await salvar(lim.ia, { plano: f.plano.trim() || null, regra: f.regra.trim() || null, libera_em: libera, ...(mudou ? { bati_em: libera ? new Date().toISOString() : null } : {}) });
    if (pronto) setEditar(false);
  };
  return (
    <div className="iacard">
      <div className="row">
        <Anel lim={lim} agora={agora} />
        <div className="grow">
          <div className="row"><Etiqueta ia={lim.ia} /><span className="mu small">{lim.plano || "plano?"}</span></div>
          <b className="ia-st" style={{ color: preso ? "#f87171" : "var(--li)" }}>{preso ? `libera em ${falta(new Date(lim.libera_em).getTime() - agora)}` : "Disponível"}</b>
          <span className="mu small">{[lim.regra, preso && `às ${quando(lim.libera_em)}`].filter(Boolean).join(" · ")}</span>
        </div>
      </div>
      {editar ? (
        <form className="iaform" onSubmit={ok}>
          <label>Plano<input value={f.plano} maxLength={60} onChange={(e) => setF({ ...f, plano: e.target.value })} /></label>
          <label>Limite e reset<input value={f.regra} maxLength={200} placeholder="ex.: janela de 5 h + semanal" onChange={(e) => setF({ ...f, regra: e.target.value })} /></label>
          <label>Bati o limite, libera em<input type="datetime-local" value={f.libera_em} onChange={(e) => setF({ ...f, libera_em: e.target.value })} /></label>
          <div className="row"><button className="btn sm">Salvar</button><button type="button" className="ghost small" onClick={() => setEditar(false)}>Cancelar</button></div>
        </form>
      ) : <button className="ghost small" style={{ alignSelf: "flex-start" }} onClick={() => setEditar(true)}>{preso ? "Editar limite" : "Bati o limite / editar"}</button>}
      <label className="small mu">Conversas
        <select value={destino?.ia === lim.ia ? String(destino.id) : ""} onChange={(e) => setDestino(e.target.value ? minhas.find((c) => String(c.id) === e.target.value) : null)}>
          <option value="">{minhas.length ? "Escolher conversa…" : "Nenhuma registrada"}</option>
          {minhas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </label>
    </div>
  );
}

function Mesa({ api, avisar }) {
  const [mesas, setMesas] = useState(null);
  const [mesa, setMesa] = useState(null);
  const [msgs, setMsgs] = useState(null);
  const [lims, setLims] = useState([]);
  const [convs, setConvs] = useState([]);
  const [filtro, setFiltro] = useState("");
  const [texto, setTexto] = useState("");
  const [destino, setDestino] = useState(null);
  const [busy, setBusy] = useState(false);

  const lerLados = useCallback(() => Promise.all([
    api.db("ia_limites?select=*&order=ia").then(setLims),
    api.db("ia_conversas?select=*&order=nome").then(setConvs),
  ]).catch((e) => avisar(e.message)), [api, avisar]);

  useEffect(() => {
    api.db("ia_mesas?select=*&order=id.desc").then((xs) => { setMesas(xs); setMesa((m) => m || xs[0]?.id || null); }).catch((e) => { avisar(e.message); setMesas([]); });
    lerLados();
  }, [api, avisar, lerLados]);

  const lerMsgs = useCallback(() => {
    if (!mesa) { setMsgs([]); return; }
    api.db(`ia_mensagens?select=*&mesa_id=eq.${mesa}&order=id.desc&limit=200`).then((xs) => setMsgs(xs.reverse())).catch((e) => { avisar(e.message); setMsgs([]); });
  }, [api, avisar, mesa]);
  useEffect(() => { setMsgs(null); lerMsgs(); }, [lerMsgs]);

  const novaMesa = async () => {
    const titulo = (window.prompt("Nome da mesa (ex.: Europa de Bolso · Lisboa)") || "").trim();
    if (!titulo) return;
    try {
      const [m] = await api.db("ia_mesas", { method: "POST", body: { titulo: titulo.slice(0, 120) }, prefer: "return=representation" });
      setMesas((xs) => [m, ...(xs || [])]); setMesa(m.id);
    } catch (e) { avisar(e.status === 409 ? "Já existe uma mesa com esse nome." : e.message); }
  };

  const enviar = async (e) => {
    e.preventDefault();
    const t = texto.trim();
    if (!t || !mesa || busy) return;
    setBusy(true);
    try {
      const [m] = await api.db("ia_mensagens", { method: "POST", body: { mesa_id: mesa, autor: "Você", texto: t, para: destino?.id || null }, prefer: "return=representation" });
      setMsgs((xs) => [...(xs || []), m]); setTexto("");
    } catch (er) { avisar(er.message); } finally { setBusy(false); }
  };

  const salvarLimite = async (ia, campos) => {
    try {
      await api.db(`ia_limites?ia=eq.${encodeURIComponent(ia)}`, { method: "PATCH", body: campos });
      setLims((xs) => xs.map((l) => (l.ia === ia ? { ...l, ...campos } : l)));
      return true;
    } catch (e) { avisar(e.message); return false; }
  };

  const autores = useMemo(() => [...new Set((msgs || []).map((m) => m.autor))], [msgs]);
  const nomeConv = (id) => convs.find((c) => c.id === id);
  const lista = (msgs || []).filter((m) => !filtro || m.autor === filtro);

  return (
    <div className="mesa">
      <div className="mesa-tl">
        <div className="row">
          {mesas?.length ? (
            <select aria-label="Mesa" value={mesa || ""} onChange={(e) => setMesa(Number(e.target.value))}>
              {mesas.map((m) => <option key={m.id} value={m.id}>{m.titulo}</option>)}
            </select>
          ) : <span className="mu small">{mesas === null ? "Carregando…" : "Nenhuma mesa ainda."}</span>}
          <button className="btn sm" onClick={novaMesa}>+ Nova mesa</button>
          <button className="ghost small" onClick={() => { lerMsgs(); lerLados(); }} title="Buscar mensagens novas">Atualizar</button>
        </div>
        {autores.length > 1 && (
          <div className="fin-abas" role="tablist" aria-label="Filtrar por IA">
            {["", ...autores].map((a) => <button key={a || "todas"} role="tab" aria-selected={filtro === a} className={filtro === a ? "on" : ""} onClick={() => setFiltro(a)}>{a || "Todas"}</button>)}
          </div>
        )}
        <ol className="tl">
          {msgs === null ? <li className="mu small">Carregando…</li> : !lista.length ? <li className="mu small">{mesa ? "Nada nesta mesa ainda." : "Crie uma mesa para começar."}</li> : lista.map((m) => {
            const p = m.para && nomeConv(m.para);
            return (
              <li key={m.id}>
                <i style={{ background: corIA(m.autor) }} aria-hidden="true" />
                <div className="row"><span className="mu small">{quando(m.criado)}</span><Etiqueta ia={m.autor} />
                  {p && <span className="mu small">→ {p.ia} · {p.nome} {m.lido ? "✓ pegou" : "(aguardando)"}</span>}</div>
                <p>{m.texto}</p>
                {m.links?.length > 0 && (
                  <div className="tl-links">
                    {m.links.map((l) => ehImagem(l)
                      ? <a key={l} href={l} target="_blank" rel="noopener noreferrer"><img src={l} alt="" loading="lazy" /></a>
                      : <a key={l} href={l} target="_blank" rel="noopener noreferrer" className="small">{l}</a>)}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {mesa && (
          <form className="mesa-env" onSubmit={enviar}>
            {destino && <span className="small">Para <Etiqueta ia={destino.ia} /> {destino.nome} <button type="button" className="ghost small" onClick={() => setDestino(null)} aria-label="Tirar destino">×</button></span>}
            <div className="row">
              <textarea aria-label="Mensagem" rows={2} maxLength={20000} placeholder={destino ? `Pedido para ${destino.ia} · ${destino.nome}` : "Escrever na mesa…"} value={texto} onChange={(e) => setTexto(e.target.value)} />
              <button className="btn sm" disabled={busy || !texto.trim()}>Enviar</button>
            </div>
          </form>
        )}
      </div>
      <aside className="mesa-ias" aria-label="IAs">
        {lims.map((l) => <CardIA key={l.ia} lim={l} conversas={convs} destino={destino} setDestino={setDestino} salvar={salvarLimite} />)}
        <p className="mu small">Para uma conversa aparecer aqui, diga no chat da IA: "registre esta conversa na mesa como &lt;nome&gt;".</p>
      </aside>
    </div>
  );
}

function Registros({ api, avisar }) {
  const [regs, setRegs] = useState(null);
  const [filtro, setFiltro] = useState("");
  const [aberto, setAberto] = useState(null);
  useEffect(() => {
    api.db("ia_registros?select=*&order=criado.desc&limit=300").then(setRegs).catch((e) => { avisar(e.message); setRegs([]); });
  }, [api, avisar]);
  const f = filtro.toLowerCase();
  const lista = (regs || []).filter((r) => !f || [r.ia, r.projeto, r.acao, r.detalhe].some((x) => (x || "").toLowerCase().includes(f)));
  return (
    <div>
      <p className="mu small">Tudo o que as IAs fizeram nos seus projetos, do mais novo ao mais antigo (últimos 300).</p>
      <input className="filtro" aria-label="Filtrar registros" placeholder="Filtrar por IA, projeto ou texto" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
      {regs === null ? <p className="mu small">Carregando…</p> : !lista.length ? <p className="mu small">Nenhum registro.</p> : (
        <div className="tbl">
          {lista.map((r) => (
            <div className="ia" key={r.id}>
              <button className="iah" onClick={() => setAberto(aberto === r.id ? null : r.id)} aria-expanded={aberto === r.id} disabled={!r.detalhe}>
                <time>{quando(r.criado)}</time>
                <span className="iatag">{r.ia}</span>
                {r.projeto && <span className="mu small">{r.projeto}</span>}
                <span className="grow">{r.acao}</span>
              </button>
              {aberto === r.id && r.detalhe && <pre>{r.detalhe}</pre>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function IAs({ api, avisar }) {
  const [aba, setAba] = useState("mesa");
  return (
    <div className="ias">
      <h2>IAs</h2>
      <div className="fin-abas" role="tablist">
        {[["mesa", "Mesa"], ["registros", "Registros"]].map(([k, t]) => (
          <button key={k} role="tab" aria-selected={aba === k} className={aba === k ? "on" : ""} onClick={() => setAba(k)}>{t}</button>
        ))}
      </div>
      {aba === "mesa" ? <Mesa api={api} avisar={avisar} /> : <Registros api={api} avisar={avisar} />}
    </div>
  );
}
