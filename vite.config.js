import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const commit = process.env.VERCEL_GIT_COMMIT_SHA ? process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7) : "local";
export default defineConfig({
  plugins: [react()],
  define: { __PAINEL_BUILD__: JSON.stringify(`${commit} · ${new Date().toISOString().slice(0, 16).replace("T", " ")}`) },
});
