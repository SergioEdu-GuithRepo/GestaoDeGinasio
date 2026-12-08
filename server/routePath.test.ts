import { describe, expect, it } from "vitest";
import { resolveApiPathname } from "./routePath";

describe("resolveApiPathname", () => {
  it("preserva caminhos diretos no servidor local ou quando a Vercel mantém req.url", () => {
    expect(resolveApiPathname(new URL("https://acessogym.vercel.app/api/health"))).toBe("/api/health");
    expect(resolveApiPathname(new URL("https://acessogym.vercel.app/api/auth/login"))).toBe(
      "/api/auth/login",
    );
    expect(resolveApiPathname(new URL("http://localhost:5174/api/alunos/abc-123/"))).toBe(
      "/api/alunos/abc-123",
    );
  });

  it("reconstrói caminhos multi-segmento reescritos pela Vercel via /api/index?__route=", () => {
    expect(resolveApiPathname(new URL("https://acessogym.vercel.app/api/index?__route=health"))).toBe(
      "/api/health",
    );
    expect(resolveApiPathname(new URL("https://acessogym.vercel.app/api/index?__route=auth/login"))).toBe(
      "/api/auth/login",
    );
    expect(
      resolveApiPathname(
        new URL("https://acessogym.vercel.app/api/index?__route=superadmin/ginasios/123/usuarios/"),
      ),
    ).toBe("/api/superadmin/ginasios/123/usuarios");
  });

  it("mantém outros parâmetros de query intactos para Cron Jobs", () => {
    const url = new URL("https://acessogym.vercel.app/api/index?__route=automacao-diaria&acao=cobrancas");
    expect(resolveApiPathname(url)).toBe("/api/automacao-diaria");
    expect(url.searchParams.get("acao")).toBe("cobrancas");
  });

  it("devolve /api/index quando chamado diretamente sem __route", () => {
    expect(resolveApiPathname(new URL("https://acessogym.vercel.app/api/index"))).toBe("/api/index");
  });
});
