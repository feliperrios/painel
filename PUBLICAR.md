# Painel Orbe Hub — publicar

Endereço: https://painel.orbehub.app · Banco: Supabase **e-travel** (schema `painel`) · Código: ~/Documents/SaaS/painel · GitHub privado feliperrios/painel · Vercel projeto painel.

## 1ª vez (0.1.0) — nesta ordem
1. **SQL antes de tudo**: Supabase → projeto e-travel → SQL Editor → cole e rode `supabase/2026-12-16_v010_painel.sql` (pode rodar de novo sem estragar).
2. Supabase → Project Settings → **Data API → Exposed schemas**: adicionar `painel` → Save.
3. Supabase → Authentication → URL Configuration → **Redirect URLs** → Add: `https://painel.orbehub.app/**` (e `http://localhost:5173/**` para testar no Mac).
4. GitHub: crie o repositório **privado** `painel` (vazio, sem README).
5. Terminal (com o zip baixado em ~/Downloads):
```
mkdir -p ~/Documents/SaaS/painel && cd ~/Documents/SaaS/painel
mv ~/Downloads/painel-0.1.0.zip .
unzip -o painel-0.1.0.zip
npm install
git init -b main
git add package.json package-lock.json vite.config.js vercel.json index.html .gitignore PUBLICAR.md src public supabase docs
git commit -m "Painel Orbe Hub 0.1.0 beta"
git remote add origin https://github.com/feliperrios/painel.git
git push -u origin main
```
6. Vercel → Add New → Project → importe `feliperrios/painel` (Vite, sem mudar nada) → Deploy.
7. Vercel → projeto painel → Settings → Domains → `painel.orbehub.app`. No Cloudflare (DNS de orbehub.app): CNAME `painel` → `cname.vercel-dns.com`, **nuvem cinza** (DNS only).
8. Abra https://painel.orbehub.app e entre com feliperrios@gmail.com.

## Próximas versões
SQL da versão (se houver) **antes** do push. Depois:
```
cd ~/Documents/SaaS/painel
unzip -o painel-X.Y.Z.zip
git status
git ls-files --deleted | xargs git restore --
git add package.json package-lock.json vite.config.js vercel.json index.html .gitignore PUBLICAR.md src public supabase docs
git commit -m "Painel X.Y.Z"
git push
```
Liberar/bloquear: tela **Gerência** no painel, ou `supabase/comandos_admin.sql`.
