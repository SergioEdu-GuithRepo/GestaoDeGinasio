# Guia de Instâncias Evolution API (Teste vs. Clientes Reais)

## Como o AcessoGym foi programado
O backend (`server/whatsapp.ts` e `server/automacao.ts`, servidos via `/api/whatsapp` e `/api/automacao-diaria`) já está preparado para **ambos os modelos** automaticamente:

1. Primeiro lê `ginasios.evolution_instance` na base de dados.
2. Se estiver preenchido -> envia usando a **instância exclusiva daquele ginásio**.
3. Se estiver vazio (`NULL`) -> usa a variável `EVOLUTION_DEFAULT_INSTANCE` (a sua instância de teste/compartilhada).

---

## Como operar em cada fase (sem ser banido pelo WhatsApp)

### Fase 1 — Testes e Demonstração na Rua (0 a 3 ginásios)
- Use **1 única instância** (ex: `acessogym-teste` ligada ao seu WhatsApp de testes ou a um chip Unitel/Africell barato de 500 Kz dedicado para demos).
- Quando fizer a demo de 90 segundos num ginásio, o Cartão QR sai dessa instância para o WhatsApp do dono na hora.

### Fase 2 — Clientes Pagantes em Produção (O modelo certo: 1 instância por ginásio!)
- **SIM, na produção o ideal é 1 instância na Evolution API por ginásio** — rodando **todas dentro do MESMO servidor Evolution API** (você NÃO precisa de vários servidores!).
- **Como funciona na prática ao fechar um ginásio novo (leva 2 minutos):**
  1. Você cria a instância no painel da Evolution (ex: `gym-forca-luanda`).
  2. No onboarding presencial ou por chamada, o dono/recepção do ginásio **lê o QR Code da Evolution usando o WhatsApp comercial DO PRÓPRIO GINÁSIO**.
  3. Você cola o nome `gym-forca-luanda` no campo `evolution_instance` da tabela `ginasios`.
- **Por que 1 instância por ginásio é 10x melhor do que 1 número seu para todos:**
  - **Zero risco de efeito dominó:** Se um ginásio sofrer denúncia de spam, **não derruba os outros 20 clientes**.
  - **Confiança e resposta direta:** O aluno recebe o Cartão QR e a cobrança **do próprio número do ginásio** — e quando envia o comprovativo de pagamento em resposta, cai direto no WhatsApp da recepção do ginásio!
  - **Escala barata:** 1 único servidor VPS de 2 GB a 4 GB de RAM com Evolution API aguenta facilmente **20 a 40 instâncias** simultâneas (~5 a 10 EUR/mês no total).

### Resumo das 2 instâncias que convivem juntas
- **Instância `acessogym-master` (sua):** Usada para demos e para cobrar a **mensalidade do SEU SaaS** aos donos de ginásio (`acao=controle_saas`).
- **Instâncias `gym-<nome>` (1 por cliente):** Usadas para enviar Cartão QR, cobrança D-3/D+1, resgate de sumidos e fecho noturno aos alunos/dono daquele ginásio.
