import { describe, expect, it } from "vitest";
import {
  validarAlteracaoSenhaInput,
  validarEdicaoAlunoInput,
  validarNovoRecepcionistaInput,
  validarPlanoInput,
} from "./gymManagement";

describe("gymManagement validators", () => {
  it("valida criação/edição de plano com limites corretos", () => {
    const p = validarPlanoInput({
      nome: "  Mensal VIP ",
      valor_kz: 22500,
      duracao_dias: 30,
    });
    expect(p).toEqual({ nome: "Mensal VIP", valor_kz: 22500, duracao_dias: 30 });

    expect(() => validarPlanoInput({ nome: "A", valor_kz: 1000, duracao_dias: 30 })).toThrow(/nome/i);
    expect(() => validarPlanoInput({ nome: "Plano", valor_kz: 0, duracao_dias: 30 })).toThrow(/valor/i);
    expect(() => validarPlanoInput({ nome: "Plano", valor_kz: 5000, duracao_dias: 400 })).toThrow(/duração/i);
  });

  it("valida edição de aluno normalizando WhatsApp angolano e rejeitando inválidos", () => {
    const res = validarEdicaoAlunoInput({
      nome: "Sergio Eduardo",
      whatsapp: "923 111 222",
      planoId: "11111111-1111-1111-1111-111111111111",
    });
    expect(res.nome).toBe("Sergio Eduardo");
    expect(res.whatsapp).toBe("244923111222");
    expect(res.planoId).toBe("11111111-1111-1111-1111-111111111111");

    expect(() => validarEdicaoAlunoInput({ nome: "X" })).toThrow(/nome/i);
    expect(() => validarEdicaoAlunoInput({ whatsapp: "12345" })).toThrow(/WhatsApp/i);
    expect(() => validarEdicaoAlunoInput({ planoId: "nao-uuid" })).toThrow(/plano/i);
  });

  it("valida novo recepcionista e gera palavra-passe forte se omitida", () => {
    const rec = validarNovoRecepcionistaInput({
      nome: "Carla Mendes",
      email: "  CARLA@GYM.AO ",
      password: "",
    });
    expect(rec.nome).toBe("Carla Mendes");
    expect(rec.email).toBe("carla@gym.ao");
    expect(rec.password.length).toBeGreaterThanOrEqual(10);

    expect(() =>
      validarNovoRecepcionistaInput({ nome: "Carla", email: "invalido" }),
    ).toThrow(/e-mail/i);
    expect(() =>
      validarNovoRecepcionistaInput({ nome: "Carla", email: "c@g.ao", password: "123" }),
    ).toThrow(/6 caracteres/i);
  });

  it("valida alteração da própria palavra-passe rejeitando senhas iguais ou curtas", () => {
    const ok = validarAlteracaoSenhaInput({
      currentPassword: "old-password",
      newPassword: "new-password-123",
    });
    expect(ok).toEqual({ currentPassword: "old-password", newPassword: "new-password-123" });

    expect(() =>
      validarAlteracaoSenhaInput({ currentPassword: "", newPassword: "new-password" }),
    ).toThrow(/atual/i);
    expect(() =>
      validarAlteracaoSenhaInput({ currentPassword: "old-password", newPassword: "123" }),
    ).toThrow(/6 caracteres/i);
    expect(() =>
      validarAlteracaoSenhaInput({ currentPassword: "same-password", newPassword: "same-password" }),
    ).toThrow(/diferente/i);
  });
});
