import { describe, expect, it } from "vitest";
import { createRequestId, sanitizeLogMeta } from "./observability";

describe("server observability", () => {
  it("gera request IDs únicos de 12 caracteres hex", () => {
    const id1 = createRequestId();
    const id2 = createRequestId();
    expect(id1).toMatch(/^[0-9a-f]{12}$/);
    expect(id1).not.toBe(id2);
  });

  it("redige automaticamente segredos e trunca strings muito longas", () => {
    const clean = sanitizeLogMeta({
      path: "/api/auth/login",
      password: "super-secret-password",
      authorization: "Bearer xyz",
      apiKey: "evo-key-123",
      detail: "x".repeat(300),
    });

    expect(clean.path).toBe("/api/auth/login");
    expect(clean.password).toBe("[REDACTED]");
    expect(clean.authorization).toBe("[REDACTED]");
    expect(clean.apiKey).toBe("[REDACTED]");
    expect(String(clean.detail).length).toBe(241);
  });
});
