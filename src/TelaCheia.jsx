import { useEffect, useState } from "react";
import { t, LANG } from "./i18n.js";
import { api, cor, Ic, pad } from "./comum.jsx";
import { AgendaLado, Todo, cap } from "./Agenda.jsx";

/* ---------- tela cheia (tablet) ---------- */
// A pessoa marca os módulos; os marcados aparecem juntos em mosaico, em tela cheia. A escolha fica na conta.
export default function TelaCheia({ modulos, comp, tarefas, acoes, user, setUser, avisar, render }) {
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
