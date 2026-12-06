import { describe, expect, it } from "vitest";
import {
  extrairQrEvolution,
  gerarNomeInstanciaGinasio,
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
