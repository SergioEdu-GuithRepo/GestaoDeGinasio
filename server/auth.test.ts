import { describe, expect, it } from "vitest";
import {
  clearSessionCookie,
  createSessionCookie,
  hashPassword,
  parseCookies,
  signSessionToken,
  validateDataUrl,
  verifyPassword,
  verifySessionToken,
} from "./auth";

describe("password hashing (scrypt)", () => {
  it("hashes with unique random salts and verifies matching passwords", () => {
    const h1 = hashPassword("SenhaForte123!");
    const h2 = hashPassword("SenhaForte123!");

    expect(h1).not.toBe(h2);
    expect(h1.startsWith("scrypt:")).toBe(true);
    expect(verifyPassword("SenhaForte123!", h1)).toBe(true);
    expect(verifyPassword("SenhaErrada", h1)).toBe(false);
    expect(verifyPassword("SenhaForte123!", "invalid-format")).toBe(false);
  });
});

describe("signed session tokens (HMAC-SHA256)", () => {
  const secret = "test-secret-with-at-least-32-characters-long";

  it("signs and verifies a valid session payload", () => {
    const token = signSessionToken(
      { sub: "user-1", gid: "gym-1", role: "dono" },
      secret,
      3600,
    );
    const decoded = verifySessionToken(token, secret);

    expect(decoded).not.toBeNull();
    expect(decoded?.sub).toBe("user-1");
    expect(decoded?.gid).toBe("gym-1");
    expect(decoded?.role).toBe("dono");
  });

  it("rejects tampered tokens or wrong secrets", () => {
    const token = signSessionToken({ sub: "user-1", gid: "gym-1", role: "dono" }, secret, 3600);
    const [payload, sig] = token.split(".");
    const tampered = `${payload}.${sig.slice(0, -1)}${sig.endsWith("A") ? "B" : "A"}`;

    expect(verifySessionToken(tampered, secret)).toBeNull();
    expect(verifySessionToken(token, "wrong-secret-0000000000000000000000")).toBeNull();
    expect(verifySessionToken("not-a-valid-token", secret)).toBeNull();
  });

  it("rejects expired tokens", () => {
    const token = signSessionToken({ sub: "user-1", gid: "gym-1", role: "dono" }, secret, 60);
    const futureSec = Math.floor(Date.now() / 1000) + 120;

    expect(verifySessionToken(token, secret, futureSec)).toBeNull();
  });
});

describe("session cookie helpers", () => {
  it("parses cookie headers and formats HttpOnly flags properly", () => {
    const parsed = parseCookies("foo=bar; acessogym_session=tok.sig; theme=dark");
    expect(parsed.acessogym_session).toBe("tok.sig");
    expect(parsed.foo).toBe("bar");

    const prodCookie = createSessionCookie("abc.def", true);
    expect(prodCookie).toContain("HttpOnly");
    expect(prodCookie).toContain("SameSite=Lax");
    expect(prodCookie).toContain("Secure");

    const clear = clearSessionCookie(false);
    expect(clear).toContain("Max-Age=0");
  });
});

describe("validateDataUrl", () => {
  const tinyWebp = `data:image/webp;base64,${Buffer.from("webp-bytes").toString("base64")}`;

  it("accepts allowed MIME types within byte limit", () => {
    expect(validateDataUrl(tinyWebp, ["image/webp", "image/jpeg"], 1024)).toBe(tinyWebp);
    expect(validateDataUrl(null, ["image/webp"], 1024)).toBeNull();
  });

  it("rejects disallowed MIME types such as SVG/HTML to prevent XSS", () => {
    const svg = `data:image/svg+xml;base64,${Buffer.from("<svg onload=alert(1)>").toString("base64")}`;
    expect(() => validateDataUrl(svg, ["image/webp", "image/png"], 4096)).toThrow();
  });

  it("rejects payloads exceeding the byte limit", () => {
    const large = `data:image/webp;base64,${Buffer.alloc(2048).toString("base64")}`;
    expect(() => validateDataUrl(large, ["image/webp"], 512)).toThrow();
  });
});
