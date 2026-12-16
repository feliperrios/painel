import { useCallback, useEffect, useState } from "react";
import { lerPockets, numeroDe } from "./csv.js";
import { mesDe, somaMes, nomeMes, dinheiro, venceNoMes } from "./Financeiro.jsx";

// Resumo (visual opção 4, bento): gráfico redondo das saídas, entradas/saídas/contas a pagar e pockets do Revolut.
// Pockets: saldo lido do print da tela (OCR no aparelho, confira antes de salvar); cada print salvo vira histórico.
const S = { schema: "financeiro" };
const CORES = ["#7dd3fc", "#bef264", "#f9a8d4", "#fdba74", "#c4b5fd", "#94a3b8"];
const eur = (v) => dinheiro(v, "EUR");

function Rosca({ fatias, centro }) {
  const tam = 240, esp = 36, r = (tam - esp) / 2, L = 2 * Math.PI * r;
  const tot = fatias.reduce((s, f) => s + f.v, 0);
  let a = 0;
  return (
    <div className="rosca" style={{ width: tam, height: tam }}>
      <svg width={tam} height={tam} viewBox={`0 0 ${tam} ${tam}`} aria-hidden="true">
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="var(--s2)" strokeWidth={esp} />
        {tot > 0 && fatias.map((f) => {
          const p = f.v / tot;
          const el = <circle key={f.nome} cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke={f.cor} strokeWidth={esp}
            strokeDasharray={`${Math.max(0, p * L - (fatias.length > 1 ? 2 : 0))} ${L}`} strokeDashoffset={-a * L} />;
          a += p;
          return el;
        })}
      </svg>
      <div className="rosca-c">{centro}</div>
    </div>
  );
}

// Lê os prints da tela de pockets e mostra para conferir (nome e saldo editáveis) antes de salvar.
function PrintPockets({ api, avisar, pockets, fechar }) {
  const [lidos, setLidos] = useState(null);
  const [lendo, setLendo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const abrir = async (e) => {
    const fs = [...(e.target.files || [])];
    e.target.value = "";
    if (!fs.length) return;
    let worker;
    try {
      setLendo("Preparando a leitura…");
      const { createWorker } = await import("tesseract.js");
      worker = await createWorker("eng");
      const res = [];
      for (let i = 0; i < fs.length; i++) {
        setLendo(`Lendo print ${i + 1} de ${fs.length}…`);
        const { data } = await worker.recognize(fs[i]);
        res.push(...lerPockets(data.text));
      }
      if (!res.length) throw new Error("Nenhum pocket com valor em € encontrado no print.");
      const porNome = new Map(res.map((p) => [p.nome.toLowerCase(), p]));
      setLidos([...porNome.values()].map((p) => ({ ...p, texto: String(p.saldo).replace(".", ","), usar: true })));
    } catch (err) { avisar(err.message || "Não foi possível ler o print."); }
    finally { setLendo(""); worker?.terminate(); }
  };
  const mudar = (i, v) => setLidos((xs) => xs.map((p, j) => (j === i ? { ...p, ...v } : p)));
  const valorDe = (t) => { const s = String(t).trim(); return numeroDe(s.replace(/^[+\-−–]\s*/, "")) * (/^[-−–]/.test(s) ? -1 : 1); };
  const salvar = async () => {
    const lista = lidos.filter((p) => p.usar);
    if (lista.some((p) => !p.nome.trim() || !Number.isFinite(valorDe(p.texto)))) return avisar("Confira o nome e o saldo dos pockets marcados.");
    setSalvando(true);
    try {
      const agora = new Date().toISOString();
      const salvos = await api.db("pockets?on_conflict=user_id,nome", { ...S, method: "POST", prefer: "resolution=merge-duplicates,return=representation",
        body: lista.map((p) => ({ nome: p.nome.trim().slice(0, 60), saldo: valorDe(p.texto), atualizado: agora })) });
      await api.db("pocket_saldos", { ...S, method: "POST", body: salvos.map((p) => ({ pocket_id: p.id, saldo: p.saldo, em: agora })) });
      avisar(`${salvos.length} pocket${salvos.length === 1 ? "" : "s"} atualizado${salvos.length === 1 ? "" : "s"}.`, true);
      fechar(true);
    } catch (err) { avisar(err.message); }
    finally { setSalvando(false); }
  };
  const conhecidos = new Set(pockets.map((p) => p.nome.toLowerCase()));

  return (
    <div className="bn res-print">
      <div className="fin-h">
        <h3>Print dos pockets</h3>
        <div style={{ marginLeft: "auto", display: "flex", gap: 10 }}>
          <button className="ghost" onClick={() => fechar(false)}>Cancelar</button>
          {lidos?.length > 0 && <button className="btn sm" disabled={salvando} onClick={salvar}>{salvando ? "Salvando…" : `Salvar ${lidos.filter((p) => p.usar).length}`}</button>}
        </div>
      </div>
      <label className="gas-up">
        <b>Escolha um ou mais prints da tela de pockets do Revolut</b>
        <span className="mu small">{lendo || "A leitura é feita aqui no aparelho e pode errar: confira nomes e saldos antes de salvar."}</span>
        <input type="file" accept="image/*" multiple onChange={abrir} disabled={!!lendo} />
      </label>
      {lidos && (
        <div className="fin-tab"><table><tbody>
          {lidos.map((p, i) => (
            <tr key={i}>
              <td><input type="checkbox" checked={p.usar} onChange={() => mudar(i, { usar: !p.usar })} aria-label={`Salvar ${p.nome}`} /></td>
              <td><input className="gas-in" value={p.nome} maxLength={60} onChange={(e) => mudar(i, { nome: e.target.value })} aria-label="Nome do pocket" />
                {!conhecidos.has(p.nome.trim().toLowerCase()) && <span className="tag small" style={{ color: "#fde047" }}> novo</span>}</td>
              <td className="num-c"><input className={`gas-in num ${Number.isFinite(valorDe(p.texto)) ? "" : "ruim"}`} inputMode="decimal" value={p.texto} onChange={(e) => mudar(i, { texto: e.target.value })} aria-label="Saldo em €" /></td>
            </tr>
          ))}
        </tbody></table></div>
      )}
    </div>
  );
}

export default function Resumo({ api, avisar }) {
  const [mes, setMes] = useState(mesDe(new Date()));
  const [dados, setDados] = useState(null);
  const [print, setPrint] = useState(false);

  const ler = useCallback(async () => {
    const [gastos, contas, pagos, pockets] = await Promise.all([
      api.db(`gastos?select=valor,moeda,categoria&data=gte.${mes}-01&data=lt.${somaMes(mes, 1)}-01`, S),
      api.db("contas?select=id,valor,moeda,repete,inicio,fim", S),
      api.db(`pagamentos?select=conta_id&mes=eq.${mes}`, S),
      api.db("pockets?select=*&order=nome", S),
    ]);
    setDados({ gastos, contas, pagos: new Set(pagos.map((p) => p.conta_id)), pockets });
  }, [api, mes]);
  useEffect(() => { setDados(null); ler().catch((e) => { avisar(e.message); setDados({ gastos: [], contas: [], pagos: new Set(), pockets: [] }); }); }, [ler, avisar]);

  if (!dados) return <p className="mu small">Carregando…</p>;
  // Gráfico e totais em € (gastos em outra moeda ficam fora e são avisados).
  const emEur = dados.gastos.filter((g) => g.moeda === "EUR");
  const outras = dados.gastos.length - emEur.length;
  const saidas = emEur.filter((g) => Number(g.valor) < 0);
  const entradas = emEur.filter((g) => Number(g.valor) > 0);
  const totSai = -saidas.reduce((s, g) => s + Number(g.valor), 0);
  const totEnt = entradas.reduce((s, g) => s + Number(g.valor), 0);
  const porCat = {};
  saidas.forEach((g) => { porCat[g.categoria] = (porCat[g.categoria] || 0) - Number(g.valor); });
  const ord = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
  const fatias = [...ord.slice(0, 5), ...(ord.length > 5 ? [["Outros", ord.slice(5).reduce((s, x) => s + x[1], 0)]] : [])].map(([nome, v], i) => ({ nome, v, cor: CORES[i] }));
  const aPagar = dados.contas.filter((c) => venceNoMes(c, mes) && !dados.pagos.has(c.id));
  const somaMoeda = (m) => aPagar.filter((c) => c.moeda === m).reduce((s, c) => s + Number(c.valor), 0);
  const brl = somaMoeda("BRL");
  // Meta do pocket: a que você digitou em Regras e metas; sem ela, a soma das contas em € do mês com categoria = nome do pocket.
  const metaDe = (p) => p.meta != null ? Number(p.meta) : dados.contas.filter((c) => c.moeda === "EUR" && venceNoMes(c, mes) && (c.categoria || "").toLowerCase() === p.nome.toLowerCase()).reduce((s, c) => s + Number(c.valor), 0) || null;
  const ultimo = dados.pockets.reduce((m, p) => (p.atualizado > m ? p.atualizado : m), "");

  return (
    <>
      <div className="fin-h">
        <h2>Resumo</h2>
        <div className="fin-mes">
          <button className="ghost" onClick={() => setMes(somaMes(mes, -1))} aria-label="Mês anterior">‹</button>
          <span>{nomeMes(mes)}</span>
          <button className="ghost" onClick={() => setMes(somaMes(mes, 1))} aria-label="Próximo mês">›</button>
        </div>
        <button className="btn sm" style={{ marginLeft: "auto" }} onClick={() => setPrint(true)}>Subir print dos pockets</button>
      </div>
      {print && <PrintPockets api={api} avisar={avisar} pockets={dados.pockets} fechar={(ok) => { setPrint(false); if (ok) ler().catch((e) => avisar(e.message)); }} />}
      <div className="res-bento">
        <div className="bn res-graf">
          <Rosca fatias={fatias} centro={<><span className="mu small">Saídas</span><b className="res-n">{eur(totSai)}</b></>} />
          {fatias.length ? (
            <div className="res-leg">
              {fatias.map((f) => (
                <div key={f.nome} className="res-li"><i style={{ background: f.cor }} /><span className="grow">{f.nome}</span><b>{eur(f.v)}</b><span className="mu">{Math.round((f.v / totSai) * 100)}%</span></div>
              ))}
            </div>
          ) : <p className="mu small">Nenhuma saída neste mês. Importe o extrato na aba Gastos.</p>}
          {outras > 0 && <p className="mu small">{outras} movimentação(ões) em outra moeda fora do gráfico.</p>}
        </div>
        <div className="bn"><span className="mu">Entradas</span><b className="res-n" style={{ color: "#6ee7b7" }}>{eur(totEnt)}</b><span className="mu small">{entradas.length} entrada{entradas.length === 1 ? "" : "s"}</span></div>
        <div className="bn"><span className="mu">Saídas</span><b className="res-n" style={{ color: "#fca5a5" }}>{eur(totSai)}</b><span className="mu small">{saidas.length} gasto{saidas.length === 1 ? "" : "s"}</span></div>
        <div className="bn res-larga"><span className="mu">Contas a pagar</span><b className="res-n">{eur(somaMoeda("EUR"))}</b><span className="mu small">{brl ? `+ ${dinheiro(brl, "BRL")} · ` : ""}{aPagar.length} conta{aPagar.length === 1 ? "" : "s"} em aberto</span></div>
        <div className="bn res-larga">
          <div className="fin-h"><h3>Pockets</h3>{ultimo && <span className="mu small">print de {new Date(ultimo).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>}</div>
          {!dados.pockets.length ? <p className="mu small">Nenhum pocket ainda. Toque em "Subir print dos pockets".</p> : dados.pockets.map((p) => { const meta = metaDe(p); return (
            <div key={p.id} className="res-pk">
              <div className="res-li"><b className="grow">{p.nome}</b><b>{eur(p.saldo)}</b>{meta != null && <span className="mu">/ {eur(meta)}</span>}</div>
              {meta > 0 && <div className="res-bar" role="progressbar" aria-valuenow={Math.round((p.saldo / meta) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.nome}: meta`}>
                <b style={{ width: `${Math.max(0, Math.min(100, (p.saldo / meta) * 100))}%` }} /></div>}
            </div>
          ); })}
        </div>
      </div>
    </>
  );
}

// Aba "Regras e metas": metas dos pockets (salvam ao sair do campo) e espaço para as regras que o Felipe vai definir.
export function RegrasMetas({ api, avisar }) {
  const [pockets, setPockets] = useState(null);
  useEffect(() => { api.db("pockets?select=id,nome,saldo,meta&order=nome", S).then(setPockets).catch((e) => { avisar(e.message); setPockets([]); }); }, [api, avisar]);
  const salvarMeta = async (p, txt) => {
    const t = txt.trim();
    const meta = t ? numeroDe(t) : null;
    if (t && !(Number.isFinite(meta) && meta >= 0)) return avisar("Meta inválida. Use, por exemplo, 2.000,00.");
    if (meta === (p.meta == null ? null : Number(p.meta))) return;
    try {
      await api.db(`pockets?id=eq.${p.id}`, { ...S, method: "PATCH", body: { meta } });
      setPockets((xs) => xs.map((x) => (x.id === p.id ? { ...x, meta } : x)));
      avisar(`Meta de ${p.nome} salva.`, true);
    } catch (e) { avisar(e.message); }
  };
  const apagar = async (p) => {
    if (!confirm(`Apagar o pocket "${p.nome}" e o histórico de saldos dele?`)) return;
    try { await api.db(`pockets?id=eq.${p.id}`, { ...S, method: "DELETE" }); setPockets((xs) => xs.filter((x) => x.id !== p.id)); }
    catch (e) { avisar(e.message); }
  };
  return (
    <>
      <div className="bn">
        <h3>Metas dos pockets</h3>
        <p className="mu small" style={{ margin: "4px 0 10px" }}>Digite a meta e saia do campo: salva na hora. Vazio = soma das contas em € do mês ligadas a esse pocket (categoria da conta = nome do pocket).</p>
        {pockets === null ? <p className="mu small">Carregando…</p> : !pockets.length ? <p className="mu small">Nenhum pocket ainda. Suba um print na aba Resumo.</p> : (
          <div className="fin-tab"><table><tbody>
            {pockets.map((p) => (
              <tr key={p.id}>
                <td><b>{p.nome}</b></td>
                <td className="mu">{eur(p.saldo)}</td>
                <td className="num-c"><label className="small mu">Meta € <input className="gas-in num" inputMode="decimal" defaultValue={p.meta == null ? "" : String(p.meta).replace(".", ",")}
                  onBlur={(e) => salvarMeta(p, e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} aria-label={`Meta de ${p.nome}`} /></label></td>
                <td><button className="ghost" onClick={() => apagar(p)} aria-label={`Apagar ${p.nome}`}>×</button></td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </div>
      <div className="bn">
        <h3>Regras</h3>
        <p className="mu small" style={{ marginTop: 4 }}>Espaço reservado. Aqui vão entrar as regras que você vai definir (por exemplo, quanto vai para cada pocket no dia do salário).</p>
      </div>
    </>
  );
}
