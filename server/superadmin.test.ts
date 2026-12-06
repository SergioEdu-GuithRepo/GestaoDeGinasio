import { describe, expect, it } from "vitest";
import {
  calcularRenovacaoSaas,
  calcularResumoSaas,
  gerarSenhaTemporaria,
  validarNovoGinasioInput,
} from "./superadmin";

describe("superadmin helpers", () => {
  it("gera senha temporária forte e legível", () => {
    const s1 = gerarSenhaTemporaria();
    const s2 = gerarSenhaTemporaria();
    expect(s1.length).toBeGreaterThanOrEqual(10);
    expect(s1).not.toBe(s2);
  });

  it("valida criação de novo ginásio e normaliza WhatsApp angolano", () => {
    const res = validarNovoGinasioInput({
      nome: "Ginásio Talatona Fit",
      cidade_bairro: "Luanda - Talatona",
      whatsapp_dono: "923 456 789",
      valor_saas_kz: 30000,
      dias_iniciais: 30,
      dono_nome: "João Silva",
      dono_email: "  JOAO@TALATONA.AO ",
      dono_password: "",
    });

    expect(res.nome).toBe("Ginásio Talatona Fit");
    expect(res.whatsapp_dono).toBe("244923456789");
    expect(res.dono_email).toBe("joao@talatona.ao");
    expect(res.dono_password.length).toBeGreaterThanOrEqual(10);
    expect(res.valor_saas_kz).toBe(30000);
    expect(res.dias_iniciais).toBe(30);
  });

  it("rejeita WhatsApp inválido, e-mail inválido ou senha curta", () => {
    expect(() =>
      validarNovoGinasioInput({
        nome: "Gym X",
        whatsapp_dono: "12345",
        dono_nome: "Maria",
        dono_email: "maria@gym.ao",
      }),
    ).toThrow(/WhatsApp/i);

    expect(() =>
      validarNovoGinasioInput({
        nome: "Gym X",
        whatsapp_dono: "923456789",
        dono_nome: "Maria",
        dono_email: "email-invalido",
      }),
    ).toThrow(/e-mail/i);

    expect(() =>
      validarNovoGinasioInput({
        nome: "Gym X",
        whatsapp_dono: "923456789",
        dono_nome: "Maria",
        dono_email: "maria@gym.ao",
        dono_password: "123",
      }),
    ).toThrow(/6 caracteres/i);
  });

  it("calcula renovação SaaS a partir da maior data entre vencimento atual e hoje", () => {
    expect(calcularRenovacaoSaas("2026-12-20", 30, "2026-12-05")).toBe("2027-01-19");
    expect(calcularRenovacaoSaas("2026-11-10", 30, "2026-12-05")).toBe("2027-01-04");
  });

  it("calcula métricas agregadas de MRR e alertas SaaS", () => {
    const resumo = calcularResumoSaas(
      [
        { status_saas: "ativo", valor_saas_kz: 25000, vencimento_saas: "2026-12-25", total_alunos: 40 },
        { status_saas: "ativo", valor_saas_kz: 35000, vencimento_saas: "2026-12-08", total_alunos: 22 },
        { status_saas: "bloqueado", valor_saas_kz: 20000, vencimento_saas: "2026-11-28", total_alunos: 15 },
      ],
      "2026-12-05",
    );

    expect(resumo).toEqual({
      totalGinasios: 3,
      ativos: 2,
      bloqueados: 1,
      vencendoEmBreve: 1,
      totalAlunos: 77,
      mrrAtivoKz: 60000,
      receitaEmRiscoKz: 55000,
    });
  });
});
