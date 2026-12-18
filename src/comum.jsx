import { createApi } from "./api.js";
import { t, LANG, claro } from "./i18n.js";

// Peças comuns a todas as telas (ícones, cores, datas, api).
export const api = createApi(window.PAINEL_CONFIG);
export const APPS_LOGIN_UNICO = ["https://fitflow.orbehub.app"];

/* ---------- ícones e cores ---------- */
export const P = {
  fitflow: "M6 6v12M18 6v12M3 9.5v5M21 9.5v5M6 12h12",
  etravel: "M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z",
  doses: "M10.5 20.5a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7zM8.5 8.5l7 7",
  meuchef: "M4 11h16v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM2 11h20M9 7.5c0-2 2-2 2-4M14 7.5c0-2 2-2 2-4",
  financeiro: "M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12M16 13.5h2",
  agenda: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  gerencia: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
  ias: "M12 3v3M8 6h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zM9.5 11v1M14.5 11v1M9.5 15h5M2 11v3M22 11v3",
  telacheia: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  estudos: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21a2 2 0 0 1 2-2h13v2H6M8 7h7",
  outro: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  bell: "M6 9a6 6 0 0 1 12 0c0 6 3 7 3 7H3s3-1 3-7M10 20a2 2 0 0 0 4 0",
  ext: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  home: "M3 11l9-7 9 7M5 10v10h14V10",
};
export const COR = { fitflow: "#bef264", etravel: "#7dd3fc", doses: "#f9a8d4", meuchef: "#fdba74", financeiro: "#6ee7b7", agenda: "#c4b5fd", gerencia: "#fde047", ias: "#67e8f9", estudos: "#fca5a5", telacheia: "#e2e8f0" };
// No modo claro, os mesmos tons mais escuros (leitura sobre fundo creme).
export const COR_CLARO = { fitflow: "#4d7c0f", etravel: "#0369a1", doses: "#be185d", meuchef: "#c2410c", financeiro: "#047857", agenda: "#6d28d9", gerencia: "#a16207", ias: "#0e7490", estudos: "#b91c1c", telacheia: "#475569" };
export const cor = (id) => (claro() ? COR_CLARO[id] || "#64748b" : COR[id] || "#94a3b8");
export const Ic = ({ k, size = 22 }) => (
  <svg className="ic" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={P[k] || P.outro} /></svg>
);
export const GoogleG = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-4z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.7-.4-4z"/></svg>
);
export const Logo = () => <div className="logo"><i className="orb" />orbe<b>hub</b></div>;

/* ---------- datas ---------- */
export const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hhmm = (iso) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const br = (s) => (s ? s.split("-").reverse().join("/") : "");
export const hojeLongo = () => new Date().toLocaleDateString(LANG, { weekday: "long", day: "numeric", month: "long" });
export const saudacao = () => { const h = new Date().getHours(); return h < 12 ? t("Bom dia") : h < 18 ? t("Boa tarde") : t("Boa noite"); };
export const mesmoDia = (iso, d = new Date()) => ymd(new Date(iso)) === ymd(d);
