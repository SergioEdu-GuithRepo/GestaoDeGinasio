import { describe, expect, it } from "vitest";
import {
  calcularNovoVencimento,
  calcularResumoCaixa,
  calcularStatusAluno,
  formatarDataPt,
  formatarKwanza,
  gerarCodigoQr,
  normalizarWhatsappAngola,
  obterIniciais,
  saudacaoPorHora,
} from "./angola";

describe("normalizarWhatsappAngola", () => {
  it("normaliza número local de 9 dígitos começando por 9", () => {
    expect(normalizarWhatsappAngola("923 456 789")).toBe("244923456789");
  });

  it("normaliza número com +244 e formatação", () => {
    expect(normalizarWhatsappAngola("+244 912-345-678")).toBe("244912345678");
  });

  it("normaliza número com prefixo 00244", () => {
    expect(normalizarWhatsappAngola("00244941000111")).toBe("244941000111");
  });

  it("retorna null para números inválidos", () => {
    expect(normalizarWhatsappAngola("12345")).toBeNull();
    expect(normalizarWhatsappAngola("244812345678")).toBeNull();
  });
});

describe("formatarKwanza", () => {
  it("formata valores inteiros em Kwanzas legíveis", () => {
    expect(formatarKwanza(15000)).toBe("15.000 Kz");
    expect(formatarKwanza(0)).toBe("0 Kz");
    expect(formatarKwanza(1250000)).toBe("1.250.000 Kz");
  });
});

describe("formatarDataPt", () => {
  it("converte YYYY-MM-DD para DD/MM/AAAA", () => {
    expect(formatarDataPt("2026-12-05")).toBe("05/12/2026");
  });
});

describe("calcularStatusAluno", () => {
  const hoje = "2026-11-29";

  it("marca aluno ativo quando faltam mais de 3 dias", () => {
    const res = calcularStatusAluno("2026-12-15", hoje, 0);
    expect(res.estado).toBe("ativo");
    expect(res.diasRestantes).toBe(16);
    expect(res.diasAtraso).toBe(0);
    expect(res.acessoLiberado).toBe(true);
  });

  it("marca aluno em vence_breve quando faltam 0 a 3 dias", () => {
    const res = calcularStatusAluno("2026-12-01", hoje, 0);
    expect(res.estado).toBe("vence_breve");
    expect(res.diasRestantes).toBe(2);
    expect(res.acessoLiberado).toBe(true);
  });

  it("bloqueia acesso quando venceu e tolerância é 0", () => {
    const res = calcularStatusAluno("2026-11-25", hoje, 0);
    expect(res.estado).toBe("vencido");
    expect(res.diasAtraso).toBe(4);
    expect(res.acessoLiberado).toBe(false);
  });

  it("permite acesso se atraso estiver dentro da tolerância configurada", () => {
    const res = calcularStatusAluno("2026-11-27", hoje, 3);
    expect(res.estado).toBe("vencido");
    expect(res.diasAtraso).toBe(2);
    expect(res.acessoLiberado).toBe(true);
  });
});

describe("calcularNovoVencimento", () => {
  const hoje = "2026-11-29";

  it("soma dias a partir do vencimento atual se ainda não venceu", () => {
    expect(calcularNovoVencimento("2026-12-05", 30, hoje)).toBe("2027-01-04");
  });

  it("soma dias a partir de hoje se já estiver vencido", () => {
    expect(calcularNovoVencimento("2026-11-10", 30, hoje)).toBe("2026-12-29");
  });
});

describe("gerarCodigoQr", () => {
  it("gera código padronizado com prefixo do ginásio", () => {
    const codigo = gerarCodigoQr("Ginásio Força Luanda");
    expect(codigo).toMatch(/^GIN-[A-Z0-9]{6}$/);
  });
});

describe("calcularResumoCaixa", () => {
  it("separa totais em dinheiro vs digital e soma geral corretamente", () => {
    const resumo = calcularResumoCaixa([
      { valor_kz: 15000, metodo: "dinheiro" },
      { valor_kz: 25000, metodo: "tpa" },
      { valor_kz: 15000, metodo: "express" },
      { valor_kz: 40000, metodo: "transferencia" },
    ]);

    expect(resumo.totalGeral).toBe(95000);
    expect(resumo.dinheiro).toBe(15000);
    expect(resumo.digital).toBe(80000);
    expect(resumo.porMetodo.express).toBe(15000);
  });
});

describe("saudacaoPorHora", () => {
  it("retorna saudação apropriada para manhã, tarde e noite", () => {
    expect(saudacaoPorHora(8)).toBe("Bom dia");
    expect(saudacaoPorHora(14)).toBe("Boa tarde");
    expect(saudacaoPorHora(21)).toBe("Boa noite");
  });
});

describe("obterIniciais", () => {
  it("extrai até duas iniciais em maiúsculas", () => {
    expect(obterIniciais("Carlos Manuel")).toBe("CM");
    expect(obterIniciais("Ana Paula Neto")).toBe("AN");
    expect(obterIniciais("Pedro")).toBe("PE");
    expect(obterIniciais("   ")).toBe("AG");
  });
});
