import { useEffect, useMemo, useState } from "react";
import { t, LANG } from "./i18n.js";
import { Ic, ymd, hhmm } from "./comum.jsx";

/* ---------- agenda / to-do ---------- */
export function AgendaLista({ itens, onDel, vazio = t("Nada marcado hoje.") }) {
  if (!itens.length) return <p className="mu small">{vazio}</p>;
  return itens.map((c) => (
    <div className="ag" key={c.id}>
      <i className={`bar${c.google_id ? " g" : ""}`} /><time>{c.dia_todo ? t("dia") : hhmm(c.quando)}</time><div className="grow">{c.titulo}</div>
      {onDel && <button className="ghost" aria-label={t("Apagar {0}", c.titulo)} onClick={() => onDel(c)}><Ic k="trash" size={16} /></button>}
    </div>
  ));
}

export function NovoCompromisso({ onAdd, comData, dia }) {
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

export function SyncGoogle({ acoes }) {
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

export const cap = (tx) => tx.charAt(0).toUpperCase() + tx.slice(1);
const SEM = LANG === "en-US" ? ["S", "M", "T", "W", "T", "F", "S"] : ["D", "S", "T", "Q", "Q", "S", "S"];
export function AgendaLado({ comp, acoes }) {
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

export function Todo({ tarefas, acoes }) {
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

export function AgendaCompleta({ comp, acoes }) {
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
