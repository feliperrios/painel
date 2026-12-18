import { useCallback, useEffect, useRef, useState } from "react";
import { t, LANG } from "./i18n.js";
import { lerRevolut, lerPrint, numeroDe, remetenteDe } from "./csv.js";
import { mesDe, somaMes, nomeMes, dinheiro } from "./Financeiro.jsx";

// Gastos do extrato (CSV do Revolut). Importar: lista à esquerda (estilo opção 1) + cards de categoria à direita (opção 4).
// Marque os gastos e toque no card da categoria. Ao registrar, cada remetente guarda a categoria (regra) para as próximas importações.
const S = { schema: "financeiro" };
const SEM = "Sem categoria"; // salvar sem rotular (não grava regra do remetente)
const IGNORAR = "Ignorar"; // não registra o gasto, mas guarda a regra (ex.: transferência entre suas contas)
const PADRAO = ["Mercado", "Lazer", "Transporte", "Assinaturas", "Casa", "Saúde", "Entrada", IGNORAR];
const ddmm = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const somaTxt = (lista) => {
  const por = {};
  lista.forEach((g) => { por[g.moeda] = (por[g.moeda] || 0) + Number(g.valor); });
  return Object.entries(por).map(([m, v]) => dinheiro(v, m)).join(" + ") || "—";
};

const ordem = (xs) => [...xs].sort((x, y) => x.localeCompare(y, "pt-BR"));

// Caixa de categorias: abre a lista (ordem alfabética, 10 por vez com rolagem) e "+ Nova categoria" fixa no fim.
// × apaga a categoria da sua lista (os gastos que já têm essa categoria continuam com ela).
function Seletor({ rotulo, categorias, lista, onEscolher, onNova, onApagar, todas }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e) => { if (!ref.current?.contains(e.target)) setAberto(false); };
    const esc = (e) => { if (e.key === "Escape") setAberto(false); };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", fora); document.removeEventListener("keydown", esc); };
  }, [aberto]);
  const escolher = (c) => { setAberto(false); onEscolher(c); };
  return (
    <div className="sel-cat" ref={ref}>
      <button className="sel-bt" onClick={() => setAberto((v) => !v)} aria-expanded={aberto} aria-haspopup="listbox">{rotulo} <span aria-hidden="true">▾</span></button>
      {aberto && (
        <div className="sel-pop">
          <div className="sel-lista" role="listbox">
            {todas && <button className="sel-op" role="option" aria-selected={false} onClick={() => escolher(null)}><span className="grow">{todas}</span></button>}
            {ordem(categorias).map((c) => {
              const ls = lista ? lista.filter((g) => g.categoria === c) : [];
              return (
                <div key={c} className="sel-op" role="option" aria-selected={false}>
                  <button className="grow" onClick={() => escolher(c)}>{t(c)}{ls.length > 0 && <span className="mu small"> · {ls.length} · {somaTxt(ls)}</span>}</button>
                  {onApagar && c !== IGNORAR && <button className="ghost small" onClick={() => onApagar(c)} aria-label={t("Excluir a categoria {0}", c)} title={t("Excluir categoria")}>×</button>}
                </div>
              );
            })}
          </div>
          {onNova && <button className="sel-nova" onClick={() => { setAberto(false); onNova(); }}>{t("+ Nova categoria")}</button>}
        </div>
      )}
    </div>
  );
}

// Conferência em andamento fica guardada neste aparelho (gastos sem categoria). Os categorizados vão direto para o banco.
const chaveRascunho = (api) => `orbe_fin_rascunho_${api.usuario()?.id || ""}`;
// Rascunho também no banco (financeiro.rascunhos), para continuar em outro aparelho; o do aparelho fica de reserva.
const lerRascunhoBanco = async (api) => (await api.db("rascunhos?select=dados", S))[0]?.dados || null;
// Entre o rascunho do banco e o do aparelho, vale o mais recente.
const maisNovo = (a, b) => (!a ? b : !b ? a : (a.em || 0) >= (b.em || 0) ? a : b);
export const lerRascunho = (api) => { try { return JSON.parse(localStorage.getItem(chaveRascunho(api)) || "null"); } catch { return null; } };
const pendente = (g) => !g.salvo && g.categoria !== IGNORAR;
const chaveFinal = (g) => (g.print ? `print|${g.data}|${Number(g.valor)}|${String(g.descricao).trim()}`.slice(0, 300) : g.chave);
const linhaBanco = (g, categoria) => ({ data: g.data, descricao: String(g.descricao).trim(), valor: Number(g.valor), moeda: g.moeda, categoria, chave: chaveFinal(g) });

function Importar({ api, avisar, fechar, cats, nova, apagarCat, inicial }) {
  const [rasc] = useState(() => maisNovo(inicial, lerRascunho(api)));
  const [itens, setItens] = useState(rasc?.itens || null); // linhas do extrato nesta conferência
  const [info, setInfo] = useState(rasc?.info || "");
  const [sel, setSel] = useState(new Set());   // índices marcados
  const [salvando, setSalvando] = useState(false);
  const [lendo, setLendo] = useState("");      // progresso da leitura dos prints
  const categorias = [...new Set([...cats, IGNORAR])];
  const invalido = (g) => !/^\d{4}-\d{2}-\d{2}$/.test(g.data) || !String(g.descricao).trim() || !Number.isFinite(Number(g.valor));

  // Guarda a conferência neste aparelho a cada mudança (some quando não sobra nada pendente).
  // E no banco, 1 s depois da última mudança.
  // E no banco, 1 s depois da última mudança (ou na hora, ao sair da tela).
  const primeiro = useRef(true);
  const enviar = useRef(null);
  useEffect(() => {
    const tem = itens?.some(pendente);
    const dados = { itens, info, em: Date.now() };
    try {
      if (tem) localStorage.setItem(chaveRascunho(api), JSON.stringify(dados));
      else localStorage.removeItem(chaveRascunho(api));
    } catch { /* sem armazenamento */ }
    if (primeiro.current) { primeiro.current = false; if (inicial === rasc || itens === null) return; }
    enviar.current = () => {
      enviar.current = null;
      (tem ? api.db("rascunhos?on_conflict=user_id", { ...S, method: "POST", prefer: "resolution=merge-duplicates", body: { dados, atualizado: new Date().toISOString() } })
        : api.db("rascunhos?user_id=not.is.null", { ...S, method: "DELETE" })
      ).catch((e) => avisar(t("Conferência não sincronizou (fica neste aparelho): {0}", e.message)));
    };
    const id = setTimeout(() => enviar.current?.(), 1000);
    return () => clearTimeout(id);
  }, [itens, info, api, avisar, inicial, rasc]);
  useEffect(() => () => enviar.current?.(), []);

  // Grava no banco já com a categoria (e a regra do remetente). "Ignorar" tira do banco se já estava lá.
  const gravar = async (lista, c) => {
    if (c === IGNORAR) {
      for (const g of lista.filter((x) => x.salvo)) await api.db(`gastos?chave=eq.${encodeURIComponent(chaveFinal(g))}`, { ...S, method: "DELETE" });
    } else {
      await api.db("gastos?on_conflict=user_id,chave", { ...S, method: "POST", prefer: "resolution=merge-duplicates", body: lista.map((g) => linhaBanco(g, c === SEM ? g.categoria || SEM : c)) });
    }
    if (c === SEM) return;
    const regras = [...new Set(lista.map((g) => g.remetente))].map((remetente) => ({ remetente, categoria: c }));
    await api.db("regras?on_conflict=user_id,remetente", { ...S, method: "POST", prefer: "resolution=merge-duplicates", body: regras });
  };

  // Junta linhas lidas (CSV ou print): tira as já registradas, aplica as regras e já salva as que têm categoria.
  const receber = async (lidos, nota) => {
    if (!lidos.length) throw new Error(t("Nenhum gasto encontrado."));
    const datas = lidos.map((g) => g.data).sort();
    const [ja, regras] = await Promise.all([
      api.db(`gastos?select=chave,data,valor&data=gte.${datas[0]}&data=lte.${datas[datas.length - 1]}`, S),
      api.db("regras?select=remetente,categoria", S),
    ]);
    const chaves = new Set([...ja.map((x) => x.chave), ...(itens || []).map((g) => g.chave)]);
    const mesmoValor = new Set(ja.map((x) => `${x.data}|${Number(x.valor)}`));
    const regra = Object.fromEntries(regras.map((r) => [r.remetente, r.categoria]));
    let novos = lidos.filter((g) => !chaves.has(g.chave)).map((g) => {
      const auto = regra[g.remetente] || (g.valor > 0 ? "Entrada" : "");
      return { ...g, categoria: auto, auto: !!auto, salvo: false, talvez: g.print && mesmoValor.has(`${g.data}|${g.valor}`) };
    });
    const auto = novos.filter((g) => g.categoria && g.categoria !== IGNORAR && !g.print);
    if (auto.length) {
      try {
        await api.db("gastos?on_conflict=user_id,chave", { ...S, method: "POST", prefer: "resolution=ignore-duplicates", body: auto.map((g) => linhaBanco(g, g.categoria)) });
        novos = novos.map((g) => (auto.includes(g) ? { ...g, salvo: true } : g));
      } catch (err) { avisar(t("Os automáticos não foram salvos: {0}", err.message)); }
    }
    setItens((xs) => [...(xs || []), ...novos]);
    setInfo((tx) => [tx, t("{0} · {1} novos{2}", nota, novos.length, lidos.length - novos.length ? t(" · {0} já importados", lidos.length - novos.length) : "")].filter(Boolean).join(" | "));
  };
  const abrirCsv = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const { itens: lidos, ignorados } = lerRevolut(await f.text());
      await receber(lidos, `${f.name}${ignorados ? t(" ({0} pendentes/recusados fora)", ignorados) : ""}`);
    } catch (err) { avisar(err.message); }
  };
  // Prints: leitura (OCR) no próprio aparelho com Tesseract.js, sem serviço pago. Confira sempre os valores.
  const abrirPrints = async (e) => {
    const fs = [...(e.target.files || [])];
    e.target.value = "";
    if (!fs.length) return;
    let worker;
    try {
      setLendo(t("Preparando a leitura…"));
      const { createWorker } = await import("tesseract.js");
      worker = await createWorker("eng");
      const lidos = [];
      for (let i = 0; i < fs.length; i++) {
        setLendo(t("Lendo print {0} de {1}…", i + 1, fs.length));
        const { data } = await worker.recognize(fs[i]);
        lidos.push(...lerPrint(data.text));
      }
      await receber(lidos, t("{0} print{1}", fs.length, fs.length === 1 ? "" : "s"));
    } catch (err) { avisar(err.message || t("Não foi possível ler os prints.")); }
    finally { setLendo(""); worker?.terminate(); }
  };
  const editar = (i, campo, v) => setItens((xs) => xs.map((g, j) => {
    if (j !== i) return g;
    const n = { ...g, [campo]: v };
    if (campo === "descricao") n.remetente = remetenteDe(v || " ");
    return n;
  }));
  const tirar = async (i) => {
    const g = itens[i];
    if (g.salvo) {
      if (!confirm(t("\"{0}\" já está salvo nos gastos. Apagar de lá também?", g.descricao))) return;
      try { await api.db(`gastos?chave=eq.${encodeURIComponent(chaveFinal(g))}`, { ...S, method: "DELETE" }); }
      catch (err) { return avisar(err.message); }
    }
    setItens((xs) => xs.filter((_, j) => j !== i));
    setSel(new Set());
  };

  const marcar = (i) => setSel((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const aplicar = async (c, so) => {
    if (!so && !sel.size) return avisar(t("Marque um ou mais gastos na lista primeiro."));
    // Os outros sem categoria do mesmo remetente vão junto (a regra já vale para eles).
    const rems = new Set([...sel].map((i) => itens[i].remetente));
    const alvo = so || new Set([...sel, ...itens.map((g, i) => (!g.categoria && !g.salvo && rems.has(g.remetente) ? i : -1)).filter((i) => i >= 0)]);
    const lista = [...alvo].map((i) => itens[i]);
    if (lista.some(invalido)) return avisar(t("Confira data, descrição e valor dos gastos marcados em vermelho."));
    setSalvando(true);
    try {
      await gravar(lista, c);
      setItens((xs) => xs.map((g, i) => (alvo.has(i) ? { ...g, categoria: c === SEM ? g.categoria || SEM : c, auto: false, salvo: c !== IGNORAR, chave: chaveFinal(g), print: g.print && c === IGNORAR } : g)));
      setSel(new Set());
    } catch (err) { avisar(t("Não salvou: {0}", err.message)); }
    finally { setSalvando(false); }
  };

  const total = (itens || []).length;
  const salvos = (itens || []).filter((g) => g.salvo).length;
  const falta = (itens || []).filter(pendente).length;
  const concluir = () => {
    if (falta && !confirm(t("{0} gasto{1} ainda sem categoria ficam guardados para você continuar depois, neste ou em outro aparelho. Sair?", falta, falta === 1 ? "" : "s"))) return;
    fechar(true);
  };

  return (
    <div className="fin">
      <div className="gas-topo">
        <div className="fin-h">
          <h2>{t("Conferir extrato")}</h2>
          {info && <span className="tag small gas-info" title={info}>{info}</span>}
          <div style={{ marginLeft: "auto", display: "flex", gap: 10, alignItems: "center" }}>
            {total > 0 && <span className="small mu" role="status">{salvando ? t("Salvando…") : t("{0} de {1} salvos{2}", salvos, total, falta ? t(" · {0} sem categoria", falta) : "")}</span>}
            <button className="btn sm" onClick={concluir}>{total ? t("Concluir") : t("Voltar")}</button>
          </div>
        </div>
        {itens?.length ? (
          <div className="gas-sel">
            <label className="sel-bt gas-mais">{t("+ CSV")}<input type="file" accept=".csv,text/csv" onChange={abrirCsv} disabled={!!lendo} /></label>
            <label className="sel-bt gas-mais">{t("+ Prints")}<input type="file" accept="image/*" multiple onChange={abrirPrints} disabled={!!lendo} /></label>
            {lendo && <span className="small mu">{lendo}</span>}
            <Seletor rotulo={sel.size ? t("Categoria para {0} marcado{1}", sel.size, sel.size === 1 ? "" : "s") : t("Escolher categoria")} categorias={categorias} lista={itens}
              onEscolher={aplicar} onNova={async () => { const n = await nova(); if (n) aplicar(n); }} onApagar={apagarCat} />
            <button className="ghost small" onClick={() => setSel(new Set(itens.map((g, i) => (pendente(g) && !g.categoria ? i : -1)).filter((i) => i >= 0)))}>{t("Marcar sem categoria")}</button>
            {sel.size > 0 && <button className="ghost small" onClick={() => setSel(new Set())}>{t("Limpar")}</button>}
            {falta > 0 && <button className="ghost small" disabled={salvando} onClick={() => {
              const alvo = new Set((sel.size ? [...sel] : itens.map((_, i) => i)).filter((i) => pendente(itens[i])));
              if (!alvo.size) return avisar(t("Os marcados já estão salvos."));
              if (confirm(t("Salvar {0} gasto{1} sem categoria? Você pode pôr a categoria depois na lista de Gastos.", alvo.size, alvo.size === 1 ? "" : "s"))) aplicar(SEM, alvo);
            }}>{sel.size ? t("Salvar marcados sem categoria") : t("Salvar todos sem categoria")}</button>}
          </div>
        ) : (
          <div className="gas-ups">
            <label className="gas-up">
              <b>{t("CSV do extrato (Revolut)")}</b>
              <span className="mu small">{t("No app: conta › Extrato › Excel/CSV, escolha o período. Mais confiável.")}</span>
              <input type="file" accept=".csv,text/csv" onChange={abrirCsv} disabled={!!lendo} />
            </label>
            <label className="gas-up">
              <b>{t("Prints da tela")}</b>
              <span className="mu small">{lendo || t("Escolha um ou mais prints da lista de gastos. A leitura é feita aqui no aparelho e pode errar: confira os valores.")}</span>
              <input type="file" accept="image/*" multiple onChange={abrirPrints} disabled={!!lendo} />
            </label>
          </div>
        )}
      </div>
      {itens === null ? null : !itens.length ? <p className="mu">{t("Tudo isso já estava registrado.")}</p> : (
        <div className="fin-tab gas-lista">
          <table><tbody>
            {itens.map((g, i) => {
              const editavel = g.print && !g.salvo;
              return (
                <tr key={g.chave} className={sel.has(i) ? "sel" : ""} onClick={() => marcar(i)}>
                  <td className="g-ck"><input type="checkbox" checked={sel.has(i)} onChange={() => marcar(i)} onClick={(e) => e.stopPropagation()} aria-label={t("Marcar {0}", g.descricao)} /></td>
                  {editavel ? (
                    <>
                      <td className="g-data" onClick={(e) => e.stopPropagation()}><input className={`gas-in ${invalido(g) ? "ruim" : ""}`} type="date" value={g.data} onChange={(e) => editar(i, "data", e.target.value)} aria-label={t("Data")} /></td>
                      <td className="g-desc" onClick={(e) => e.stopPropagation()}><input className="gas-in" value={g.descricao} maxLength={200} onChange={(e) => editar(i, "descricao", e.target.value)} aria-label={t("Descrição")} />{g.talvez && <span className="tag small" style={{ color: "#fde047" }}> {t("talvez já registrado")}</span>}</td>
                    </>
                  ) : (
                    <>
                      <td className="mu g-data">{ddmm(g.data)}</td>
                      <td className="g-desc"><b>{g.descricao}</b></td>
                    </>
                  )}
                  <td className="g-cat">{g.categoria ? <span className={`tag small ${g.auto ? "gas-auto" : ""}`} title={g.auto ? t("Pela regra do remetente") : ""}>{t(g.categoria)}{g.auto ? t(" · regra") : ""}{g.salvo ? " ✓" : ""}</span> : <span className="mu small">{t("sem categoria")}</span>}</td>
                  {editavel ? (
                    <td className="num-c g-val" onClick={(e) => e.stopPropagation()}><input className="gas-in num" inputMode="decimal" defaultValue={String(g.valor).replace(".", ",")}
                      onBlur={(e) => editar(i, "valor", numeroDe(e.target.value.trim().replace(/^[+\-−–]\s*/, "")) * (e.target.value.trim().startsWith("-") ? -1 : 1))} aria-label={t("Valor (negativo = gasto)")} /></td>
                  ) : <td className="num-c g-val" style={g.valor > 0 ? { color: "var(--ok)" } : undefined}>{dinheiro(g.valor, g.moeda)}</td>}
                  <td className="g-x"><button className="ghost" onClick={(e) => { e.stopPropagation(); tirar(i); }} aria-label={t("Tirar {0} da lista", g.descricao)} title={t("Tirar da lista")}>×</button></td>
                </tr>
              );
            })}
          </tbody></table>
        </div>
      )}
    </div>
  );
}

export default function Gastos({ api, avisar }) {
  const [mes, setMes] = useState(mesDe(new Date()));
  const [gastos, setGastos] = useState(null);
  const [cats, setCats] = useState(PADRAO);
  const [filtro, setFiltro] = useState(null);
  const [importando, setImportando] = useState(false);
  const [exp, setExp] = useState(null); // null | { de, ate } (exportar período)
  const [rascBanco, setRascBanco] = useState(null); // conferência pendente salva no banco (de qualquer aparelho)

  const ler = useCallback(async () => {
    const fim = somaMes(mes, 1);
    const [gs, rs, rb] = await Promise.all([
      api.db(`gastos?select=*&data=gte.${mes}-01&data=lt.${fim}-01&order=data.desc,descricao`, S),
      api.db("regras?select=categoria", S),
      lerRascunhoBanco(api).catch(() => null),
    ]);
    setRascBanco(rb);
    setGastos(gs);
    const salvas = api.usuario()?.finCats;
    setCats(salvas || [...new Set([...PADRAO, ...rs.map((r) => r.categoria), ...gs.map((g) => g.categoria)])].filter((c) => c !== IGNORAR));
  }, [api, mes]);
  useEffect(() => { ler().catch((e) => { avisar(e.message); setGastos([]); }); }, [ler, avisar]);

  const mudar = async (g, categoria) => {
    try {
      await api.db(`gastos?id=eq.${g.id}`, { ...S, method: "PATCH", body: { categoria } });
      // A regra do remetente acompanha a troca (próximas importações).
      await api.db("regras?on_conflict=user_id,remetente", { ...S, method: "POST", prefer: "resolution=merge-duplicates", body: [{ remetente: remetenteDe(g.descricao), categoria }] });
      setGastos((xs) => xs.map((x) => (x.id === g.id ? { ...x, categoria } : x))); }
    catch (e) { avisar(e.message); }
  };
  // Caixinha "No gráfico": escolhe se o lançamento entra no gráfico e nos totais do Resumo.
  const grafico = async (g) => {
    const no_grafico = g.no_grafico === false;
    setGastos((xs) => xs.map((x) => (x.id === g.id ? { ...x, no_grafico } : x)));
    try { await api.db(`gastos?id=eq.${g.id}`, { ...S, method: "PATCH", body: { no_grafico } }); }
    catch (e) { setGastos((xs) => xs.map((x) => (x.id === g.id ? { ...x, no_grafico: !no_grafico } : x))); avisar(e.message); }
  };
  const apagar = async (g) => {
    if (!confirm(t("Apagar o gasto \"{0}\"?", g.descricao))) return;
    try { await api.db(`gastos?id=eq.${g.id}`, { ...S, method: "DELETE" }); setGastos((xs) => xs.filter((x) => x.id !== g.id)); }
    catch (e) { avisar(e.message); }
  };

  // Exporta todas as movimentações do período em CSV (abre no Excel/Numbers; separador ";" e vírgula decimal).
  const exportar = async (e) => {
    e.preventDefault();
    if (!exp.de || !exp.ate || exp.ate < exp.de) return avisar(t("Escolha um período válido."));
    try {
      const gs = await api.db(`gastos?select=data,descricao,categoria,valor,moeda&data=gte.${exp.de}&data=lte.${exp.ate}&categoria=neq.${IGNORAR}&order=data,descricao`, S);
      if (!gs.length) return avisar(t("Nenhuma movimentação nesse período."));
      const cel = (v) => `"${String(v).replace(/"/g, '""')}"`;
      const linhas = [[t("Data"), t("Descrição"), t("Categoria"), t("Valor"), t("Moeda")], ...gs.map((g) => [g.data.split("-").reverse().join("/"), g.descricao, g.categoria, Number(g.valor).toFixed(2).replace(".", ","), g.moeda])];
      const blob = new Blob(["\uFEFF" + linhas.map((l) => l.map(cel).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `movimentacoes_${exp.de}_a_${exp.ate}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      setExp(null);
    } catch (err) { avisar(err.message); }
  };

  // Lista de categorias da pessoa (fica na conta, vale em qualquer aparelho).
  const salvarCats = async (lista) => {
    setCats(lista);
    try { await api.salvarPref({ financeiro_categorias: lista }); } catch (e) { avisar(e.message); }
  };
  const nova = async () => {
    const n = (prompt(t("Nome da nova categoria")) || "").trim().slice(0, 40);
    if (!n || n.toLowerCase() === IGNORAR.toLowerCase()) return null;
    const ja = cats.find((c) => c.toLowerCase() === n.toLowerCase());
    if (!ja) await salvarCats([...cats, n]);
    return ja || n;
  };
  const apagarCat = async (c) => {
    if (!confirm(t("Excluir a categoria \"{0}\"? Os gastos que já têm essa categoria continuam com ela, e o preenchimento automático dela deixa de valer.", c))) return;
    try {
      await api.db(`regras?categoria=eq.${encodeURIComponent(c)}`, { ...S, method: "DELETE" });
      await salvarCats(cats.filter((x) => x !== c));
      if (filtro === c) setFiltro(null);
    } catch (e) { avisar(e.message); }
  };

  const rasc = maisNovo(rascBanco, lerRascunho(api));
  const rascN = (rasc?.itens || []).filter(pendente).length;
  if (importando) return <Importar api={api} avisar={avisar} cats={cats} nova={nova} apagarCat={apagarCat} inicial={rascBanco} fechar={() => { setImportando(false); ler().catch((e) => avisar(e.message)); }} />;
  const vis = filtro ? (gastos || []).filter((g) => g.categoria === filtro) : gastos || [];

  return (
    <>
      <div className="fin-h">
        <h2>{t("Gastos")}</h2>
        <div className="fin-mes">
          <button className="ghost" onClick={() => setMes(somaMes(mes, -1))} aria-label={t("Mês anterior")}>‹</button>
          <span>{nomeMes(mes)}</span>
          <button className="ghost" onClick={() => setMes(somaMes(mes, 1))} aria-label={t("Próximo mês")}>›</button>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 10 }}>
          <button className="btn sm" style={{ background: "var(--s2)", color: "var(--tx)" }} onClick={() => setExp(exp ? null : { de: `${mes}-01`, ate: new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).toLocaleDateString("sv-SE") })}>{t("Exportar período")}</button>
          <button className="btn sm" onClick={() => setImportando(true)}>{rascN ? t("Continuar conferência ({0})", rascN) : t("Importar")}</button>
        </div>
      </div>
      {exp && (
        <form className="fin-form" onSubmit={exportar}>
          <label>{t("De")}<input type="date" required value={exp.de} onChange={(e) => setExp({ ...exp, de: e.target.value })} /></label>
          <label>{t("Até")}<input type="date" required value={exp.ate} onChange={(e) => setExp({ ...exp, ate: e.target.value })} /></label>
          <div className="fin-acoes"><button className="btn sm">{t("Baixar CSV")}</button><button type="button" className="ghost" onClick={() => setExp(null)}>{t("Cancelar")}</button></div>
        </form>
      )}
      {gastos === null ? <p className="mu small">{t("Carregando…")}</p> : !gastos.length ? <p className="mu small">{t("Nenhum gasto neste mês. Toque em \"Importar\".")}</p> : (
        <>
          <div className="gas-sel">
            <Seletor rotulo={filtro ? t("Filtro: {0}", filtro) : t("Filtrar por categoria")} todas={t("Todas as categorias")} categorias={[...new Set([...cats, ...gastos.map((g) => g.categoria)])].filter((c) => c !== IGNORAR)}
              lista={gastos} onEscolher={setFiltro} onNova={nova} onApagar={apagarCat} />
            {filtro && <button className="ghost small" onClick={() => setFiltro(null)} aria-label={t("Tirar o filtro")}>{t("× tirar filtro")}</button>}
          </div>
          <div className="fin-tab">
            <table>
              <thead><tr><th>{t("Data")}</th><th>{t("Descrição")}</th><th>{t("Categoria")}</th><th className="num-c">{t("Valor")}</th><th title={t("Desmarque para tirar o lançamento do gráfico e dos totais do Resumo.")}>{t("No gráfico")}</th><th></th></tr></thead>
              <tbody>
                {vis.map((g) => (
                  <tr key={g.id}>
                    <td className="mu">{ddmm(g.data)}</td>
                    <td><b>{g.descricao}</b></td>
                    <td><select className="gas-cat" value={g.categoria} onChange={(e) => mudar(g, e.target.value)} aria-label={t("Categoria de {0}", g.descricao)}>
                      {ordem(new Set([...cats, g.categoria])).map((c) => <option key={c} value={c}>{t(c)}</option>)}
                    </select></td>
                    <td className="num-c" style={g.valor > 0 ? { color: "var(--ok)" } : undefined}>{dinheiro(g.valor, g.moeda)}</td>
                    <td><input type="checkbox" checked={g.no_grafico !== false} onChange={() => grafico(g)} aria-label={t("{0} no gráfico do Resumo", g.descricao)} /></td>
                    <td><button className="ghost" onClick={() => apagar(g)} aria-label={t("Apagar {0}", g.descricao)}>×</button></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={3} className="mu">{t("Total")} {filtro ? `de ${filtro}` : t("do mês")}</td><td className="num-c">{somaTxt(vis)}</td><td colSpan={2} /></tr></tfoot>
            </table>
          </div>
        </>
      )}
    </>
  );
}
