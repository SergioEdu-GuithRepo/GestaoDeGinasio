# AGENTS.md — AcessoGym (GestaoDeGinasio)

Instruções obrigatórias para qualquer agente ou colaborador humano trabalhando neste repositório.

## 1. Fluxo GitHub Obrigatório (Issues + Pull Requests)

- **Toda tarefa** (Correção, Melhoria ou Nova função) deve estar ligada a uma **GitHub Issue** antes da entrega em `main`.
- **Nunca faça commits diretos de novas features em `main`** após o bootstrap inicial:
  1. Crie ou identifique a Issue correspondente no GitHub (`#<numero>`).
  2. Crie uma branch descritiva a partir de `main`:
     - `feat/issue-<N>-<slug>` (nova função)
     - `fix/issue-<N>-<slug>` (correção)
     - `refactor/issue-<N>-<slug>` (melhoria/refatoração)
     - `chore/issue-<N>-<slug>` (infra/CI/dependências)
  3. Faça commits atómicos seguindo **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`).
  4. Abra um **Pull Request** para `main` mencionando explicitamente `Closes #<N>` na descrição do PR.
  5. Só faça merge após o CI (`.github/workflows/ci.yml`) passar verde.

## 2. Princípios de Interface & Motion

- **Performance 60/120fps**: anime apenas propriedades compostas na GPU (`transform`, `opacity`). Nunca use `transition: all`.
- **Carregamento e Feedback**:
  - Todo estado assíncrono deve apresentar **Skeleton realista** (nunca texto cru *"A carregar..."* em ecrãs principais).
  - Páginas secundárias e bibliotecas pesadas (ex.: leitor QR `html5-qrcode`) devem usar **lazy loading** (`React.lazy` + `Suspense`).
  - Operações de rede devem exibir progresso global (`TopProgressBar`) e estado visual nos botões (`Loader2`), com confirmações via **toast flutuante auto-dismiss** (`ToastBanner`).
- **Coreografia e Acessibilidade**:
  - Uma entrada por contentor; sem stagger em elementos de alta frequência; entradas 30–50% mais longas que saídas.
  - Respeite sempre `@media (prefers-reduced-motion: reduce)`.

## 3. Qualidade, Testes e Observabilidade

Execute sempre os portões locais antes de abrir ou atualizar um PR:

```bash
npm run lint          # Biome (lint + formatação)
npm run knip          # Deteção de ficheiros/exports/dependências mortas
npm run build         # TypeScript strict (tsc -b) + Vite PWA bundle
npm run test:coverage # Testes unitários Vitest + relatório de cobertura
npm run test:e2e      # Testes ponta-a-ponta Playwright
```

- **TDD**: para novas funcionalidades ou correções de bugs, escreva/atualize o teste primeiro (RED), implemente a solução mínima (GREEN) e refatore.
- **Observabilidade**: erros de runtime no frontend passam pelo `ErrorBoundary` + `src/lib/observability.ts` (Sentry opcional via `VITE_SENTRY_DSN`); no servidor, use `server/observability.ts` (logs JSON estruturados + Sentry opcional via `SENTRY_DSN`, sem registar PII ou segredos).

## 4. Segurança & Multi-Tenancy

- **Segredos**: nunca faça commit de `.env`, tokens, chaves de API ou palavras-passe. Use sempre variáveis de ambiente.
- **Isolamento Multi-Tenant**: toda consulta/mutação operacional deve filtrar por `ginasio_id` vindo da sessão autenticada (`HttpOnly` cookie HMAC-SHA256) e validar `status_saas = 'ativo'`.
- **RBAC**: valide o `role` (`superadmin`, `dono`, `recepcionista`) no servidor em todas as rotas administrativas e sensíveis.
- **Datas Postgres**: colunas `DATE` retornam sempre como string ISO `"YYYY-MM-DD"` (parser configurado em `server/db.ts`) no fuso `Africa/Luanda`.
