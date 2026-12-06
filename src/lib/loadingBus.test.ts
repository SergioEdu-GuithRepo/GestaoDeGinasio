import { describe, expect, it, vi } from "vitest";
import { createLoadingBus } from "./loadingBus";

describe("loadingBus", () => {
  it("acompanha múltiplas requisições concorrentes e notifica apenas quando o estado muda", () => {
    const bus = createLoadingBus();
    const listener = vi.fn();
    const unsub = bus.subscribe(listener);

    expect(bus.isLoading()).toBe(false);

    bus.start();
    expect(bus.isLoading()).toBe(true);
    expect(listener).toHaveBeenCalledWith(true);

    // Segunda requisição concorrente mantém ativo sem notificação duplicada
    bus.start();
    expect(bus.isLoading()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    // Primeira termina, segunda continua ativa
    bus.end();
    expect(bus.isLoading()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    // Última termina → volta a false
    bus.end();
    expect(bus.isLoading()).toBe(false);
    expect(listener).toHaveBeenLastCalledWith(false);
    expect(listener).toHaveBeenCalledTimes(2);

    // Nunca fica negativo com end() extra
    bus.end();
    expect(bus.isLoading()).toBe(false);

    unsub();
  });
});
