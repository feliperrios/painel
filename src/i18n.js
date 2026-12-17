// Idioma (pt-BR | en-US) e tema (escuro | claro) do painel, como no FitFlow: a escolha fica no aparelho;
// sem escolha, o idioma segue o navegador (português → pt-BR, outro → en-US) e o tema começa escuro.
// Trocar o idioma recarrega a página (textos fixos são traduzidos ao carregar).
import EN from "./i18n_en.js";

const ler = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const salvar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento: vale só agora */ } };

const salvo = ler("orbe_painel_lang");
export const LANG = salvo === "en-US" || salvo === "pt-BR" ? salvo : /^pt/i.test(navigator.language || "pt") ? "pt-BR" : "en-US";
export const EN_US = LANG === "en-US";
export const setLang = (l) => { salvar("orbe_painel_lang", l); window.location.reload(); };

// t("Texto em português {0}", valor): devolve no idioma escolhido; o que faltar no dicionário fica em português.
export const t = (txt, ...args) => {
  const s = EN_US && EN[txt] != null ? EN[txt] : txt;
  return args.length ? String(s).replace(/\{(\d+)\}/g, (_, i) => args[i] ?? "") : s;
};

export const TEMA_INICIAL = ler("orbe_painel_tema") === "light" ? "light" : "dark";
let temaAtual = TEMA_INICIAL;
export const claro = () => temaAtual === "light";
export const aplicarTema = (tema) => {
  temaAtual = tema;
  salvar("orbe_painel_tema", tema);
  document.documentElement.dataset.tema = tema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", tema === "light" ? "#f4f6f1" : "#0b0f14");
};

document.documentElement.lang = LANG;
document.documentElement.dataset.tema = TEMA_INICIAL;
