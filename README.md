# AcessoGym — Portaria QR, Mensalidades e Caixa para Ginásios (Angola)

Aplicação PWA em **React + TypeScript + Tailwind + Neon Serverless Postgres + Evolution API**.

## Estrutura do Projeto

- `src/` — Aplicação React PWA (Portaria QR, Alunos, Caixa, Análises do Ginásio e Tela de Bloqueio SaaS)
- `neon/001_schema_inicial.sql` — 7 tabelas multi-tenant em Postgres puro e funções atómicas (`Africa/Luanda`)
- `server/` — API backend segura (`@neondatabase/serverless`, auth `scrypt` + cookie `HttpOnly`, WhatsApp Evolution API e automações diárias)
- `api/[...route].ts` + `vercel.json` — Serverless Function e Cron Jobs prontos para deploy na Vercel
- `automacao/n8n-fluxo-acessogym.json` — Fluxo opcional pronto para importar no n8n
- `automacao/GUIA-INSTANCIAS-EVOLUTION.md` — Estratégia de 1 instância de teste vs. 1 instância por ginásio cliente

## Como Rodar Agora (Local / Modo Demo)

```bash
npm install
npm run dev
```

Abra `http://localhost:5173` e clique em **"Modo Demo"** para testar imediatamente antes mesmo de criar a base de dados no Neon.

## Como Ligar o Neon Postgres (3 passos)

1. Crie um projeto gratuito em [neon.com](https://neon.com/) e copie a **Connection String** (`postgresql://...`).
2. Cole no ficheiro `.env` (sem prefixo `VITE_`):
   ```env
   DATABASE_URL="postgresql://usuario:senha@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require"
   AUTH_SECRET="gere-com-openssl-rand-hex-32"
   ```
3. Crie todas as tabelas, funções atómicas e o ginásio inicial com um único comando:
   ```bash
   npm run db:setup
   ```
   *(Para aplicar apenas o schema sem dados de teste, use `npm run db:schema`.)*

4. Reinicie `npm run dev` e entre com o e-mail/palavra-passe apresentados no terminal.

## Deploy na Vercel (com Cron automático)

1. Suba o repositório na **Vercel** (HTTPS obrigatório para a câmera do QR Code funcionar no telemóvel).
2. Em **Project Settings > Environment Variables**, adicione:
   - `DATABASE_URL` (Connection String do Neon)
   - `AUTH_SECRET` (mínimo 32 caracteres aleatórios)
   - `EVOLUTION_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_DEFAULT_INSTANCE`
   - `CRON_SECRET` (usado automaticamente pelo Vercel Cron e pelo n8n)
   - `SAAS_DADOS_PAGAMENTO`
3. O ficheiro `vercel.json` já agenda automaticamente as 4 rotinas diárias no fuso de Luanda (`07:00`, `07:30`, `08:00` às segundas e `20:30` UTC).
