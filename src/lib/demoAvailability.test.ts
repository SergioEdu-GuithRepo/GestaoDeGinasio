import { describe, expect, it } from "vitest";
import { isDemoModeAvailable, isLocalHost } from "./demoAvailability";

describe("isLocalHost", () => {
  it("reconhece localhost, loopback e IPs privados locais", () => {
    expect(isLocalHost("localhost")).toBe(true);
    expect(isLocalHost("127.0.0.1")).toBe(true);
    expect(isLocalHost("::1")).toBe(true);
    expect(isLocalHost("192.168.1.235")).toBe(true);
    expect(isLocalHost("10.0.0.5")).toBe(true);
  });

  it("rejeita domínios públicos de produção e valores vazios", () => {
    expect(isLocalHost("acessogym.vercel.app")).toBe(false);
    expect(isLocalHost("app.acessogym.ao")).toBe(false);
    expect(isLocalHost("localhost.evil.com")).toBe(false);
    expect(isLocalHost(undefined)).toBe(false);
    expect(isLocalHost("")).toBe(false);
  });
});

describe("isDemoModeAvailable", () => {
  it("oculta Modo Demo em produção na Vercel mesmo quando backend está configurado", () => {
    expect(
      isDemoModeAvailable({
        backendConfigured: true,
        hostname: "acessogym.vercel.app",
      }),
    ).toBe(false);
  });

  it("oculta Modo Demo em produção mesmo se o backend falhar temporariamente", () => {
    expect(
      isDemoModeAvailable({
        backendConfigured: false,
        hostname: "acessogym.vercel.app",
      }),
    ).toBe(false);
  });

  it("oculta Modo Demo em localhost quando o backend real está configurado", () => {
    expect(
      isDemoModeAvailable({
        backendConfigured: true,
        hostname: "localhost",
      }),
    ).toBe(false);
  });

  it("permite Modo Demo em preview local / Playwright E2E sem backend configurado", () => {
    expect(
      isDemoModeAvailable({
        backendConfigured: false,
        hostname: "127.0.0.1",
      }),
    ).toBe(true);
    expect(
      isDemoModeAvailable({
        backendConfigured: false,
        hostname: "localhost",
      }),
    ).toBe(true);
  });

  it("permite Modo Demo explicitamente quando VITE_ENABLE_DEMO é true", () => {
    expect(
      isDemoModeAvailable({
        backendConfigured: true,
        enableDemoFlag: "true",
        hostname: "demo.acessogym.vercel.app",
      }),
    ).toBe(true);
  });
});
