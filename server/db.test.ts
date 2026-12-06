import { describe, expect, it } from "vitest";
import { normalizarDataIso } from "./db";

describe("normalizarDataIso", () => {
  it("mantém string ISO YYYY-MM-DD intacta", () => {
    expect(normalizarDataIso("2027-01-04")).toBe("2027-01-04");
  });

  it("extrai data de string ISO completa sem deslocar fuso", () => {
    expect(normalizarDataIso("2027-01-04T00:00:00.000Z")).toBe("2027-01-04");
  });

  it("preserva o dia civil quando recebe Date local à meia-noite (pg-types DATE)", () => {
    // Em fusos UTC+1 (ex.: Africa/Luanda), new Date(2027, 0, 4).toISOString() vira 2027-01-03T23:00:00.000Z
    const localMidnight = new Date(2027, 0, 4, 0, 0, 0);
    expect(normalizarDataIso(localMidnight)).toBe("2027-01-04");
  });

  it("faz zero-padding em meses e dias menores que 10", () => {
    const localDate = new Date(2026, 2, 9, 0, 0, 0); // 09/03/2026
    expect(normalizarDataIso(localDate)).toBe("2026-03-09");
  });
});
