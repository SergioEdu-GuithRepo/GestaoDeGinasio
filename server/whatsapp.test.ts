import { describe, expect, it } from "vitest";
import {
  extrairQrEvolution,
  gerarNomeInstanciaGinasio,
  isPlaceholderWhatsapp,
  montarMensagemTesteWhatsapp,
  normalizarEstadoEvolution,
} from "./whatsapp";

describe("gerarNomeInstanciaGinasio", () => {
  it("gera slug seguro sem acentos nem caracteres especiais com sufixo do ginásio", () => {
    const slug = gerarNomeInstanciaGinasio(
      "Ginásio Força Luanda (Teste)",
      "a1b2c3d4-5678-90ab-cdef-1234567890ab",
    );
    expect(slug).toBe("gym-ginasio-forca-luanda-teste-a1b2c3");
    expect(slug).toMatch(/^[a-z0-9-]+$/);
    expect(slug.length).toBeLessThanOrEqual(48);
  });

  it("usa fallback seguro quando o nome só contém símbolos", () => {
    const slug = gerarNomeInstanciaGinasio("!!!", "ff001122-0000-0000-0000-000000000000");
    expect(slug).toBe("gym-acesso-ff0011");
  });
});

describe("normalizarEstadoEvolution", () => {
  it("normaliza estados open, connecting e close da Evolution v2", () => {
    expect(normalizarEstadoEvolution({ instance: { state: "open" } })).toBe("open");
    expect(normalizarEstadoEvolution({ instance: { state: "connecting" } })).toBe("connecting");
    expect(normalizarEstadoEvolution({ instance: { state: "close" } })).toBe("close");
    expect(normalizarEstadoEvolution({ state: "open" })).toBe("open");
    expect(normalizarEstadoEvolution({})).toBe("close");
  });
});

describe("extrairQrEvolution", () => {
  it("extrai QR base64 tanto de /instance/create quanto de /instance/connect", () => {
    const fromCreate = extrairQrEvolution({
      qrcode: { base64: "data:image/png;base64,AAA", pairingCode: "ABCD-1234" },
    });
    expect(fromCreate.qrBase64).toBe("data:image/png;base64,AAA");
    expect(fromCreate.pairingCode).toBe("ABCD-1234");

    const fromConnect = extrairQrEvolution({
      base64: "BBB==",
      pairingCode: null,
    });
    expect(fromConnect.qrBase64).toBe("data:image/png;base64,BBB==");
    expect(fromConnect.pairingCode).toBeNull();
  });
});

describe("isPlaceholderWhatsapp", () => {
  it("identifica números fictícios/placeholder usados em exemplos", () => {
    expect(isPlaceholderWhatsapp("244923000000")).toBe(true);
    expect(isPlaceholderWhatsapp("923 000 000")).toBe(true);
    expect(isPlaceholderWhatsapp("244900000000")).toBe(true);
    expect(isPlaceholderWhatsapp("244999999999")).toBe(true);
  });

  it("aceita números angolanos reais", () => {
    expect(isPlaceholderWhatsapp("244946133426")).toBe(false);
    expect(isPlaceholderWhatsapp("946 133 426")).toBe(false);
    expect(isPlaceholderWhatsapp("244923456789")).toBe(false);
  });
});

describe("montarMensagemTesteWhatsapp", () => {
  it("gera mensagem white-label sem expor Evolution API nem nome técnico da instância", () => {
    const msg = montarMensagemTesteWhatsapp("Ginásio Força Luanda");
    expect(msg).toContain("Ginásio Força Luanda");
    expect(msg).toContain("Fecho Diário");
    expect(msg.toLowerCase()).not.toContain("evolution");
    expect(msg.toLowerCase()).not.toContain("instância");
  });
});
