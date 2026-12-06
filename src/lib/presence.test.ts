import { describe, expect, it } from "vitest";
import { nextPresenceState } from "./presence";

describe("nextPresenceState", () => {
  it("monta imediatamente quando show passa para true", () => {
    expect(nextPresenceState("unmounted", true)).toBe("open");
  });

  it("entra em estado closing ao fechar um elemento montado", () => {
    expect(nextPresenceState("open", false)).toBe("closing");
  });

  it("reabre instantaneamente se interrompido a meio do fechamento", () => {
    expect(nextPresenceState("closing", true)).toBe("open");
  });

  it("mantém unmounted quando continua fechado", () => {
    expect(nextPresenceState("unmounted", false)).toBe("unmounted");
  });
});
