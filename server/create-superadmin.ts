import crypto from "node:crypto";
import path from "node:path";
import { hashPassword } from "./auth.js";
import { getSql } from "./db.js";

function loadDotEnvIfPresent() {
  if (typeof process.loadEnvFile === "function") {
    try {
      process.loadEnvFile(path.resolve(process.cwd(), ".env"));
    } catch {
      // .env opcional
    }
  }
}

function readArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1]?.trim();
  }
  return undefined;
}

async function main() {
  loadDotEnvIfPresent();

  if (!process.env.DATABASE_URL?.trim()) {
    console.error("❌ DATABASE_URL não encontrada no .env.");
    process.exit(1);
  }

  const email = (
    readArg("--email") ||
    process.env.SUPERADMIN_EMAIL?.trim() ||
    "admin@acessogym.ao"
  ).toLowerCase();
  const nome = readArg("--nome") || process.env.SUPERADMIN_NOME?.trim() || "Superadmin AcessoGym";
  const providedPass = readArg("--password") || process.env.SUPERADMIN_PASSWORD?.trim();
  const password = providedPass || crypto.randomBytes(9).toString("base64url");

  if (password.length < 6) {
    console.error("❌ A palavra-passe deve ter pelo menos 6 caracteres.");
    process.exit(1);
  }

  const sql = getSql();
  const existing = await sql`
    select id from public.usuarios
    where lower(email) = ${email}
    limit 1
  `;

  if (existing.length > 0) {
    await sql`
      update public.usuarios
      set role = 'superadmin',
          ginasio_id = null,
          nome = ${nome},
          password_hash = ${hashPassword(password)},
          ativo = true
      where id = ${existing[0].id}
    `;
    console.log("✅ Conta Superadmin atualizada no Neon!");
  } else {
    await sql`
      insert into public.usuarios (ginasio_id, email, password_hash, nome, role, ativo)
      values (null, ${email}, ${hashPassword(password)}, ${nome}, 'superadmin', true)
    `;
    console.log("✅ Conta Superadmin criada no Neon!");
  }

  console.log(`   E-mail: ${email}`);
  if (providedPass) {
    console.log("   Palavra-passe: definida via argumento/variável.");
  } else {
    console.log(`   Palavra-passe gerada (guarde agora): ${password}`);
  }
}

main().catch((err) => {
  console.error("❌ Erro ao criar Superadmin:", err instanceof Error ? err.message : err);
  process.exit(1);
});
