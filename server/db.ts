import crypto from "node:crypto";
import { type NeonQueryFunction, neon, types } from "@neondatabase/serverless";

// Mantém colunas Postgres DATE como string ISO "YYYY-MM-DD" sem deslocamento de fuso horário
types.setTypeParser(types.builtins.DATE, (val: string) => val);

let cachedUrl = "";
let cachedSql: NeonQueryFunction<false, false> | null = null;

export function isNeonConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getSql(): NeonQueryFunction<false, false> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL não configurada. Adicione a ligação do Neon no ficheiro .env.");
  }
  if (!cachedSql || cachedUrl !== url) {
    cachedUrl = url;
    cachedSql = neon(url);
  }
  return cachedSql;
}

export function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;

  const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
  if (isProd) {
    throw new Error("AUTH_SECRET obrigatória em produção (mínimo 16 caracteres).");
  }

  // Derivação determinística apenas para desenvolvimento local quando AUTH_SECRET ainda não foi definida
  const seed = process.env.DATABASE_URL?.trim() || "acessogym-dev-only-secret";
  return crypto.createHash("sha256").update(`acessogym-local:${seed}`).digest("hex");
}

export function normalizarDataIso(value: unknown): string {
  if (value instanceof Date) {
    const ano = value.getFullYear();
    const mes = String(value.getMonth() + 1).padStart(2, "0");
    const dia = String(value.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
  }
  return String(value ?? "").slice(0, 10);
}

export function normalizarTimestampIso(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return String(value ?? "");
}
