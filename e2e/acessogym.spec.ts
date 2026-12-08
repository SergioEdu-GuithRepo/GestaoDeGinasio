import { expect, test } from "@playwright/test";

test.describe("AcessoGym E2E (Modo Demo)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    const demoBtn = page.getByRole("button", { name: /Modo Demo/i }).first();
    await expect(demoBtn).toBeVisible();
    await demoBtn.click();
    await expect(page.getByText("Portaria em Tempo Real")).toBeVisible();
  });

  test("valida check-in na portaria e exibe Acesso Liberado", async ({ page }) => {
    const busca = page.getByPlaceholder("Nome, código QR ou WhatsApp...");
    await busca.fill("Carlos Manuel");
    await page.getByRole("button", { name: "Validar" }).first().click();

    await expect(page.getByText("Acesso Liberado", { exact: true })).toBeVisible();
    await expect(page.getByText("Carlos Manuel").first()).toBeVisible();
  });

  test("cadastra e edita aluno com toast flutuante auto-dismiss", async ({ page }) => {
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    await nav.getByRole("button", { name: "Alunos" }).click();
    await expect(page.getByText("Gestão de Alunos")).toBeVisible();

    await page.getByRole("button", { name: "Novo Aluno" }).click();
    await page.locator("#aluno-nome").fill("Mateus Kiala");
    await page.locator("#aluno-whatsapp").fill("923888777");
    await page.getByRole("button", { name: "Cadastrar" }).click();

    const toast = page.locator('[role="status"]').first();
    await expect(toast).toBeVisible();

    // O cartão QR do aluno recém-criado já abre automaticamente; clique direto em Editar Dados
    await page.getByRole("button", { name: "Editar Dados" }).click();
    await page.locator("#ed-aluno-nome").fill("Mateus Kiala Júnior");
    await page.getByRole("button", { name: "Guardar Alterações" }).click();

    await expect(page.locator('[role="status"]').first()).toContainText(
      "Dados de Mateus Kiala Júnior atualizados",
    );
    // Garante que o toast flutuante desaparece sozinho após ~4s
    await expect(page.locator(".floating-toast")).toHaveCount(0, { timeout: 6000 });
  });

  test("regista pagamento no caixa e cria plano com valor inteiro em Kz", async ({ page }) => {
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    await nav.getByRole("button", { name: "Caixa" }).click();
    await expect(page.getByText("Caixa Registado")).toBeVisible();

    await page.getByRole("button", { name: /Confirmar/i }).click();
    await expect(page.locator('[role="status"]').first()).toContainText("Pagamento registado");

    // Vai para Análises -> Config e cria um novo plano com valor 17502 Kz (testa step=1)
    await nav.getByRole("button", { name: "Análises" }).click();
    await page.getByRole("tab", { name: "Config" }).click();
    await expect(page.getByText("Planos e Preços")).toBeVisible();

    await page.getByRole("button", { name: "Novo Plano" }).click();
    await page.locator("#pl-nome").fill("Quinzenal Teste");
    await page.locator("#pl-valor").fill("17502");
    await page.locator("#pl-dias").fill("15");
    await page.getByRole("button", { name: "Criar Plano" }).click();

    await expect(page.getByText("Quinzenal Teste", { exact: true })).toBeVisible();
    await expect(page.getByText("17.502 Kz • 15 dias")).toBeVisible();
  });
});

test.describe("Login em Produção (backend configurado)", () => {
  test("oculta todos os botões de Modo Demo quando o backend real está ativo", async ({ page }) => {
    await page.route("**/api/health", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", neonConfigured: true }),
      }),
    );
    await page.route("**/api/bootstrap", (route) =>
      route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: "Não autenticado" }),
      }),
    );

    await page.goto("/");
    await expect(page.getByRole("button", { name: "Começar Agora" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Modo Demo/i })).toHaveCount(0);

    await page.getByRole("button", { name: "Começar Agora" }).click();
    await expect(page.getByRole("heading", { name: "Entrar na Conta" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Modo Demo/i })).toHaveCount(0);
    await expect(page.getByText("Testar sem configurar servidor")).toHaveCount(0);
  });
});
