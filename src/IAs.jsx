import { useEffect, useState } from "react";
import { t, LANG } from "./i18n.js";

// IAs (só o master): registro do que as IAs fizeram.
// 0.12.1: Mesa das IAs tirada da tela a pedido do Felipe (17/12). Tabelas e função "ias" ficam guardadas para voltar depois.
const quando = (d) => new Date(d).toLocaleString(LANG, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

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
      <p className="mu small">{t("Tudo o que as IAs fizeram nos seus projetos, do mais novo ao mais antigo (últimos 300).")}</p>
      <input className="filtro" aria-label={t("Filtrar registros")} placeholder={t("Filtrar por IA, projeto ou texto")} value={filtro} onChange={(e) => setFiltro(e.target.value)} />
      {regs === null ? <p className="mu small">{t("Carregando…")}</p> : !lista.length ? <p className="mu small">{t("Nenhum registro.")}</p> : (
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
  return (
    <div className="ias">
      <h2>{t("IAs")}</h2>
      <Registros api={api} avisar={avisar} />
    </div>
  );
}
