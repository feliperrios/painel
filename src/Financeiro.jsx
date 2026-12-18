import { Fragment, useCallback, useEffect, useState } from "react";
import { t, LANG } from "./i18n.js";
import Gastos from "./Gastos.jsx";
import Resumo, { RegrasMetas } from "./Resumo.jsx";

// Financeiro, 1ª parte: contas a vencer (visual: tabela da opção 5 + cards de colunas da opção 3).
// Dados no Supabase compartilhado, schema "financeiro" (SQL 2026-12-16_v050_financeiro.sql).
const S = { schema: "financeiro" };
const PASSO = { mensal: 1, bimestral: 2, trimestral: 3, semestral: 6, anual: 12, unica: 0 };
const REPETE = { mensal: t("mensal"), bimestral: t("a cada 2 meses"), trimestral: t("a cada 3 meses"), semestral: t("a cada 6 meses"), anual: t("anual"), unica: t("uma vez") };
const MOEDA = { EUR: "€", BRL: "R$" };
const pad = (n) => String(n).padStart(2, "0");
export const mesDe = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export const somaMes = (m, n) => { const [a, b] = m.split("-").map(Number); return mesDe(new Date(a, b - 1 + n, 1)); };
const difMes = (a, b) => { const [x, y] = a.split("-").map(Number); const [z, w] = b.split("-").map(Number); return (x - z) * 12 + (y - w); };
export const nomeMes = (m) => { const [a, b] = m.split("-").map(Number); const tx = new Date(a, b - 1, 1).toLocaleDateString(LANG, { month: "long", year: "numeric" }); return tx.charAt(0).toUpperCase() + tx.slice(1); };
export const dinheiro = (v, moeda) => `${MOEDA[moeda] || moeda} ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// A conta vence neste mês? (respeita início, fim e repetição)
export const venceNoMes = (c, mes) => {
  const d = difMes(mes, c.inicio);
  if (d < 0 || (c.fim && difMes(mes, c.fim) > 0)) return false;
  const p = PASSO[c.repete];
  return p === 0 ? d === 0 : d % p === 0;
};
// Data do vencimento no mês (dia 31 em fevereiro vira o último dia).
export const vencimento = (c, mes) => {
  const [a, b] = mes.split("-").map(Number);
  return `${mes}-${pad(Math.min(c.dia, new Date(a, b, 0).getDate()))}`;
};

// Máscara do valor: digita só números e vira 1.234,56 (centavos entram pela direita).
const mascara = (txt) => { const d = String(txt).replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 12); return d ? (Number(d) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ""; };
const VAZIA = { nome: "", valor: "", moeda: "EUR", dia: "", repete: "mensal", inicio: "", fim: "", categoria: "" };
// Rascunho do formulário de conta: guardado no aparelho a cada tecla (sobrevive a troca de aba e recarregar).
const chaveConta = (api) => `orbe_fin_conta_${api.usuario()?.id || ""}`;
const lerConta = (api) => { try { return JSON.parse(localStorage.getItem(chaveConta(api)) || "null"); } catch { return null; } };
const CAMPOS = Object.keys(VAZIA);
const mudou = (r) => !!r && CAMPOS.some((k) => String(r.form[k] ?? "") !== String(r.orig[k] ?? ""));
// Último mês da conta (uma vez = o próprio mês; sem fim = "9999" para ir ao final ao ordenar).
const fimDe = (c) => (c.repete === "unica" ? c.inicio : c.fim || "9999");
// Ordenação da tabela ao clicar no cabeçalho.
const ORDEM = {
  pago: (a, b) => Number(a.pago) - Number(b.pago),
  nome: (a, b) => a.nome.localeCompare(b.nome, "pt-BR"),
  vence: (a, b) => a.vence.localeCompare(b.vence),
  repete: (a, b) => (PASSO[a.repete] || 99) - (PASSO[b.repete] || 99),
  fim: (a, b) => fimDe(a).localeCompare(fimDe(b)),
  categoria: (a, b) => (a.categoria || "").localeCompare(b.categoria || "", "pt-BR"),
  valor: (a, b) => a.moeda.localeCompare(b.moeda) || Number(a.valor) - Number(b.valor),
};

// Abas do módulo: Resumo | Contas a vencer | Gastos (extrato) | Regras e metas.
export default function Financeiro({ api, avisar }) {
  const [aba, setAba] = useState("resumo");
  return (
    <div className="fin">
      <div className="fin-abas" role="tablist">
        {[["resumo", t("Resumo")], ["contas", t("Contas a vencer")], ["gastos", t("Gastos")], ["regras", t("Regras e metas")]].map(([k, tx]) => (
          <button key={k} role="tab" aria-selected={aba === k} className={aba === k ? "on" : ""} onClick={() => setAba(k)}>{tx}</button>
        ))}
      </div>
      {aba === "resumo" ? <Resumo api={api} avisar={avisar} />
        : aba === "contas" ? <Contas api={api} avisar={avisar} />
        : aba === "gastos" ? <Gastos api={api} avisar={avisar} />
        : <RegrasMetas api={api} avisar={avisar} />}
    </div>
  );
}

function Contas({ api, avisar }) {
  const hoje = new Date();
  const hojeTxt = `${mesDe(hoje)}-${pad(hoje.getDate())}`;
  const [mes, setMes] = useState(mesDe(hoje));
  const [contas, setContas] = useState(null);
  const [pagos, setPagos] = useState(new Set()); // "contaId|AAAA-MM"
  const [filtro, setFiltro] = useState(null);   // null | atrasada | avencer | paga
  const [rasc, setRasc] = useState(() => lerConta(api)); // null | { form: {…conta} (com id = editar), orig }
  const form = rasc?.form || null;
  const setForm = (f) => setRasc((r) => { const form = typeof f === "function" ? f(r.form) : f; return form ? { ...r, form } : null; });
  useEffect(() => { if (rasc) localStorage.setItem(chaveConta(api), JSON.stringify(rasc)); else localStorage.removeItem(chaveConta(api)); }, [rasc, api]);
  const [ord, setOrd] = useState({ col: "vence", dir: 1 });
  const [salvando, setSalvando] = useState(false);

  const ler = useCallback(async () => {
    const [cs, ps] = await Promise.all([
      api.db("contas?select=*&order=dia,nome", S),
      api.db("pagamentos?select=conta_id,mes", S),
    ]);
    setContas(cs);
    setPagos(new Set(ps.map((p) => `${p.conta_id}|${p.mes}`)));
  }, [api]);
  useEffect(() => { ler().catch((e) => { avisar(e.message); setContas([]); }); }, [ler, avisar]);

  const linhas = (contas || []).filter((c) => venceNoMes(c, mes)).map((c) => {
    const vence = vencimento(c, mes);
    const pago = pagos.has(`${c.id}|${mes}`);
    return { ...c, vence, pago, sit: pago ? "paga" : vence < hojeTxt ? "atrasada" : "avencer" };
  }).sort((a, b) => ORDEM[ord.col](a, b) * ord.dir || a.vence.localeCompare(b.vence) || a.nome.localeCompare(b.nome));
  const totais = (lista) => ["EUR", "BRL"].map((m) => [m, lista.filter((l) => l.moeda === m).reduce((s, l) => s + Number(l.valor), 0)]).filter(([, v]) => v > 0);
  const txtTotais = (lista) => totais(lista).map(([m, v]) => dinheiro(v, m)).join(" + ") || "—";
  const grupos = [["atrasada", t("Atrasadas"), "var(--bad)"], ["avencer", t("A vencer"), "var(--warn)"], ["paga", t("Pagas"), "var(--ok)"]];
  const visiveis = filtro ? linhas.filter((l) => l.sit === filtro) : linhas;

  const marcar = async (l) => {
    const k = `${l.id}|${mes}`;
    const antes = pagos;
    const novo = new Set(pagos);
    if (l.pago) novo.delete(k); else novo.add(k);
    setPagos(novo);
    try {
      if (l.pago) await api.db(`pagamentos?conta_id=eq.${l.id}&mes=eq.${mes}`, { ...S, method: "DELETE" });
      else await api.db("pagamentos", { ...S, method: "POST", body: { conta_id: l.id, mes } });
    } catch (e) { setPagos(antes); avisar(e.message); }
  };

  // Nunca troca nem fecha um formulário com dados digitados sem perguntar.
  const abrirForm = (c) => {
    if (form && !c && !form.id) return document.querySelector(".fin-form input")?.focus(); // "+ Conta" com conta nova aberta: mantém o que foi digitado
    if (form && c && form.id === c.id) return;
    if (mudou(rasc) && !confirm(t("Você tem dados não salvos nesta conta. Descartar e abrir outra?"))) return;
    const f = c ? { ...VAZIA, ...c, valor: mascara(Number(c.valor).toFixed(2)), dia: String(c.dia), fim: c.fim || "", categoria: c.categoria || "" } : { ...VAZIA, inicio: mes };
    setRasc({ form: f, orig: f });
    setTimeout(() => document.querySelector(".fin-form")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 0);
  };
  const cancelar = () => { if (!mudou(rasc) || confirm(t("Descartar o que foi digitado nesta conta?"))) setRasc(null); };
  const ordenar = (col) => setOrd((o) => ({ col, dir: o.col === col ? -o.dir : 1 }));
  const th = (col, tx, cls) => (
    <th className={cls} aria-sort={ord.col === col ? (ord.dir > 0 ? "ascending" : "descending") : "none"}>
      <button type="button" className="fin-th" onClick={() => ordenar(col)}>{tx}{ord.col === col ? (ord.dir > 0 ? " ▲" : " ▼") : ""}</button>
    </th>
  );
  const salvar = async (e) => {
    e.preventDefault();
    const valor = Number(String(form.valor).replace(/\./g, "").replace(",", "."));
    const dia = Number(form.dia);
    if (!form.nome.trim()) return avisar(t("Dê um nome à conta."));
    if (!Number.isFinite(valor) || valor < 0) return avisar(t("Valor inválido. Use, por exemplo, 930,00."));
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) return avisar(t("Dia do vencimento: de 1 a 31."));
    if (!form.inicio) return avisar(t("Escolha o mês de início."));
    if (form.fim && form.fim < form.inicio) return avisar(t("O mês final vem antes do início."));
    const body = { nome: form.nome.trim(), valor, moeda: form.moeda, dia, repete: form.repete, inicio: form.inicio, fim: form.repete === "unica" ? null : form.fim || null, categoria: form.categoria.trim() || null };
    setSalvando(true);
    try {
      if (form.id) await api.db(`contas?id=eq.${form.id}`, { ...S, method: "PATCH", body });
      else await api.db("contas", { ...S, method: "POST", body });
      setForm(null);
      await ler();
      avisar(t("Conta salva."), true);
    } catch (err) { avisar(err.message); }
    finally { setSalvando(false); }
  };
  const apagar = async () => {
    if (!confirm(t("Apagar a conta \"{0}\" e todos os pagamentos marcados dela?", form.nome))) return;
    try { await api.db(`contas?id=eq.${form.id}`, { ...S, method: "DELETE" }); setForm(null); await ler(); avisar(t("Conta apagada."), true); }
    catch (err) { avisar(err.message); }
  };
  const campo = (k) => ({ value: form[k], onChange: (e) => setForm((f) => ({ ...f, [k]: e.target.value })) });

  // Editar abre a caixa logo abaixo da linha da conta (sem subir a tela); conta nova ou fora da lista, no topo.
  const emLinha = !!form?.id && visiveis.some((l) => l.id === form.id);
  const caixa = form && (
        <form className="fin-form" onSubmit={salvar}>
          <label>{t("Conta")}<input required maxLength={80} {...campo("nome")} placeholder={t("Aluguel")} /></label>
          <label>{t("Valor")}<input required inputMode="numeric" value={form.valor} onChange={(e) => setForm((f) => ({ ...f, valor: mascara(e.target.value) }))} placeholder="930,00" /></label>
          <label>{t("Moeda")}<select {...campo("moeda")}><option value="EUR">{t("€ euro")}</option><option value="BRL">{t("R$ real")}</option></select></label>
          <label>{t("Vence no dia")}<input required type="number" min="1" max="31" {...campo("dia")} /></label>
          <label>{t("Repete")}<select {...campo("repete")}>{Object.entries(REPETE).map(([k, tx]) => <option key={k} value={k}>{tx}</option>)}</select></label>
          <label>{form.repete === "unica" ? t("Mês") : t("Começa em")}<input required type="month" {...campo("inicio")} /></label>
          {form.repete !== "unica" && <label>{t("Termina em")} <span className="mu">{t("(opcional)")}</span><input type="month" {...campo("fim")} /></label>}
          <label>{t("Categoria")} <span className="mu">{t("(opcional)")}</span><input maxLength={40} {...campo("categoria")} placeholder={t("Casa")} /></label>
          <div className="fin-acoes">
            <button className="btn sm" disabled={salvando}>{salvando ? t("Salvando…") : t("Salvar")}</button>
            <button type="button" className="ghost" onClick={cancelar}>{t("Cancelar")}</button>
            {form.id && <button type="button" className="ghost fin-del" onClick={apagar}>{t("Apagar conta")}</button>}
          </div>
        </form>
  );

  return (
    <div className="fin">
      <div className="fin-h">
        <h2>{t("Contas a vencer")}</h2>
        <div className="fin-mes">
          <button className="ghost" onClick={() => setMes(somaMes(mes, -1))} aria-label={t("Mês anterior")}>‹</button>
          <span>{nomeMes(mes)}</span>
          <button className="ghost" onClick={() => setMes(somaMes(mes, 1))} aria-label={t("Próximo mês")}>›</button>
        </div>
        <button className="btn sm" style={{ marginLeft: "auto" }} onClick={() => abrirForm(null)}>{t("+ Conta")}</button>
      </div>

      <div className="fin-cards">
        {grupos.map(([k, tx, c]) => {
          const ls = linhas.filter((l) => l.sit === k);
          return (
            <button key={k} className={`fin-card ${filtro === k ? "on" : ""}`} style={{ "--c": c }} aria-pressed={filtro === k} onClick={() => setFiltro(filtro === k ? null : k)}>
              <b style={{ color: c }}>{tx} · {ls.length}</b>
              <span>{txtTotais(ls)}</span>
              {ls.slice(0, 3).map((l) => <span key={l.id} className="mu small">{l.nome} · {l.vence.slice(8)}/{l.vence.slice(5, 7)}</span>)}
              {ls.length > 3 && <span className="mu small">+ {ls.length - 3}</span>}
            </button>
          );
        })}
      </div>

      {form && !emLinha && caixa}

      <div className="fin-tab">
        {contas === null ? <p className="mu small">{t("Carregando…")}</p> : !visiveis.length ? (
          <p className="mu small">{!contas.length ? t("Nenhuma conta ainda. Toque em \"+ Conta\".") : filtro ? t("Nenhuma conta nesse grupo.") : t("Nenhuma conta vence neste mês.")}</p>
        ) : (
          <table>
            <thead><tr>{th("pago", t("Pago"))}{th("nome", t("Conta"))}{th("vence", t("Vence"))}{th("repete", t("Repete"), "hide-m")}{th("fim", t("Data fim"), "hide-m")}{th("categoria", t("Categoria"), "hide-m")}{th("valor", t("Valor"), "num-c")}<th><span className="sr">{t("Editar")}</span></th></tr></thead>
            <tbody>
              {visiveis.map((l) => (<Fragment key={l.id}>
                <tr className={l.pago ? "pago" : ""}>
                  <td><input type="checkbox" checked={l.pago} onChange={() => marcar(l)} aria-label={t("{0} paga", l.nome)} /></td>
                  <td><button className="fin-nome" onClick={() => abrirForm(l)} title={t("Editar")}>{l.nome}</button></td>
                  <td className={l.sit === "atrasada" ? "atr" : ""}>{l.vence.slice(8)}/{l.vence.slice(5, 7)}</td>
                  <td className="mu hide-m">{REPETE[l.repete]}</td>
                  <td className="mu hide-m">{fimDe(l) === "9999" ? t("sem fim") : `${fimDe(l).slice(5)}/${fimDe(l).slice(0, 4)}`}</td>
                  <td className="mu hide-m">{l.categoria || ""}</td>
                  <td className="num-c">{dinheiro(l.valor, l.moeda)}</td>
                  <td><button className="ghost" onClick={() => abrirForm(l)} aria-label={t("Editar {0}", l.nome)} title={t("Editar")}>✎</button></td>
                </tr>
                {form?.id === l.id && <tr className="fin-edit"><td colSpan={8}>{caixa}</td></tr>}
              </Fragment>))}
            </tbody>
            <tfoot>
              <tr><td colSpan={3} className="mu">{t("Total do mês")}</td><td colSpan={5} className="num-c">{txtTotais(linhas)}</td></tr>
              <tr><td colSpan={3} className="mu">{t("Falta pagar")}</td><td colSpan={5} className="num-c" style={{ color: "var(--ok)" }}>{txtTotais(linhas.filter((l) => !l.pago))}</td></tr>
            </tfoot>
          </table>
        )}
      </div>
    </div>
  );
}
