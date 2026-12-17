import { t } from "./i18n.js";
// Leitura do CSV do extrato do Revolut (Type, Product, Started Date, Completed Date, Description, Amount, Fee, Currency, State, Balance).
// Só linhas COMPLETED entram (pendentes, recusadas e revertidas ficam de fora).

// CSV simples com aspas ("a, b" e "" dentro de aspas).
export function lerCsv(texto) {
  const linhas = [];
  let campo = "", linha = [], aspas = false;
  const t = texto.replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") { linha.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo); campo = "";
      if (linha.some((x) => x.trim())) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some((x) => x.trim())) linhas.push(linha);
  return linhas;
}

// Nome do remetente para a regra: maiúsculas, sem números (nº da loja muda) e sem espaços repetidos.
export const remetenteDe = (desc) => desc.toUpperCase().replace(/[0-9]+/g, " ").replace(/\s+/g, " ").trim() || desc.toUpperCase().trim();

// Devolve { itens, ignorados } ou lança erro com mensagem para a pessoa.
export function lerRevolut(texto) {
  const [cab, ...rows] = lerCsv(texto);
  const col = (n) => (cab || []).findIndex((h) => h.trim().toLowerCase() === n);
  const c = { ini: col("started date"), fim: col("completed date"), desc: col("description"), val: col("amount"), taxa: col("fee"), moeda: col("currency"), est: col("state"), saldo: col("balance") };
  if ([c.desc, c.val, c.moeda].some((x) => x < 0) || (c.ini < 0 && c.fim < 0)) throw new Error(t("Formato não reconhecido. Use o CSV do extrato do Revolut."));
  const itens = [];
  let ignorados = 0;
  for (const r of rows) {
    const estado = c.est >= 0 ? (r[c.est] || "").trim().toUpperCase() : "COMPLETED";
    const quando = ((c.fim >= 0 && r[c.fim]) || r[c.ini] || "").trim();
    const data = quando.slice(0, 10);
    const valor = Number(r[c.val]) - (c.taxa >= 0 ? Number(r[c.taxa] || 0) : 0);
    const descricao = (r[c.desc] || "").trim().slice(0, 200);
    if (estado !== "COMPLETED" || !/^\d{4}-\d{2}-\d{2}$/.test(data) || !Number.isFinite(valor) || !descricao) { ignorados++; continue; }
    itens.push({
      data, descricao, valor: Math.round(valor * 100) / 100,
      moeda: (r[c.moeda] || "EUR").trim().toUpperCase(),
      remetente: remetenteDe(descricao),
      chave: [quando, r[c.val], descricao, c.saldo >= 0 ? r[c.saldo] : ""].join("|").slice(0, 300),
    });
  }
  return { itens, ignorados };
}

// Texto lido de um print da tela do app do banco (OCR). Cada linha com valor em € vira um gasto para conferir.
// Datas: cabeçalhos "Today", "Yesterday", "12 November", "12 de novembro" valem para as linhas abaixo deles.
const MESES = ["jan", "feb|fev", "mar", "apr|abr", "may|mai", "jun", "jul", "aug|ago", "sep|set", "oct|out", "nov", "dec|dez"];
const pad2 = (n) => String(n).padStart(2, "0");
const ymdDe = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const numeroDe = (txt) => {
  const t = txt.replace(/\s/g, "");
  const m = t.match(/[.,](\d{1,2})$/);
  const inteiro = (m ? t.slice(0, -m[0].length) : t).replace(/[.,]/g, "");
  return Number(m ? `${inteiro}.${m[1]}` : inteiro);
};
export function lerPrint(texto, hoje = new Date()) {
  let data = ymdDe(hoje);
  const itens = [];
  for (const bruta of texto.split(/\n/)) {
    const l = bruta.trim();
    if (!l) continue;
    const low = l.toLowerCase();
    if (/^(today|hoje)\b/.test(low)) { data = ymdDe(hoje); continue; }
    if (/^(yesterday|ontem)\b/.test(low)) { const d = new Date(hoje); d.setDate(d.getDate() - 1); data = ymdDe(d); continue; }
    const dm = low.match(/^(?:[a-zà-ú]+,?\s+)?(\d{1,2})\s+(?:de\s+)?([a-zç]{3})[a-zç]*\.?(?:\s+(?:de\s+)?(\d{4}))?$/);
    if (dm) {
      const mi = MESES.findIndex((m) => new RegExp(`^(${m})`).test(dm[2]));
      if (mi >= 0) {
        let ano = dm[3] ? Number(dm[3]) : hoje.getFullYear();
        if (!dm[3] && new Date(ano, mi, Number(dm[1])) > hoje) ano--; // "28 December" visto em janeiro = ano passado
        data = `${ano}-${pad2(mi + 1)}-${pad2(Number(dm[1]))}`;
        continue;
      }
    }
    const vs = [...l.matchAll(/([+\-−–]?)\s*€\s*(\d[\d.,\s]*\d|\d)/g)];
    if (!vs.length) continue;
    const v = vs[vs.length - 1];
    const n = numeroDe(v[2]);
    const descricao = l.slice(0, v.index).replace(/\b\d{1,2}:\d{2}\b/g, "").replace(/[|•·]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
    if (!Number.isFinite(n) || !n || !descricao) continue;
    const valor = v[1] === "+" ? n : -n;
    itens.push({ data, descricao, valor, moeda: "EUR", remetente: remetenteDe(descricao), chave: `print|${data}|${valor}|${descricao}`.slice(0, 300), print: true });
  }
  return itens;
}

// Print da tela de pockets do Revolut: cada nome com o saldo em € (na mesma linha ou na linha de baixo).
export function lerPockets(texto) {
  const res = [];
  let anterior = "";
  for (const bruta of texto.split(/\n/)) {
    const l = bruta.trim();
    if (!l) continue;
    const v = [...l.matchAll(/([+\-−–]?)\s*€\s*(\d[\d.,\s]*\d|\d)/g)].pop();
    if (!v) { anterior = l.replace(/[|•·>›]+/g, " ").replace(/\s+/g, " ").trim(); continue; }
    // Tira lixo do ícone antes do nome ("= Aluguel", "0] All Savings").
    const nome = (l.slice(0, v.index).replace(/[|•·>›]+/g, " ").replace(/\s+/g, " ").trim() || anterior).replace(/^[^\p{L}]+/u, "").slice(0, 60);
    const n = numeroDe(v[2]);
    anterior = "";
    if (!nome || !Number.isFinite(n) || /^(total|balance|saldo|all savings|borrowed|personal loan)/i.test(nome)) continue;
    res.push({ nome, saldo: v[1] && v[1] !== "+" ? -n : n });
  }
  return res;
}
