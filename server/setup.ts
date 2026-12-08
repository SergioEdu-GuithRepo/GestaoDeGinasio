import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { Pool } from "@neondatabase/serverless";
import { adicionarDiasIso, hojeLuandaIso } from "../src/lib/angola.js";
import { hashPassword } from "./auth.js";

function loadDotEnvIfPresent() {
  if (typeof process.loadEnvFile === "function") {
    try {
      process.loadEnvFile(path.resolve(process.cwd(), ".env"));
    } catch {
      // .env opcional (pode vir de variáveis de ambiente do sistema)
    }
  }
}

async function main() {
  loadDotEnvIfPresent();

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.error("❌ DATABASE_URL não encontrada no .env.");
    console.error("   1. Crie o seu projeto gratuito em https://neon.com/");
    console.error("   2. Copie a Connection String e cole em DATABASE_URL no ficheiro .env");
    console.error("   3. Execute novamente: npm run db:setup");
    process.exit(1);
  }

  const schemaPath = path.resolve(process.cwd(), "neon/001_schema_inicial.sql");
  const schemaSql = await fs.readFile(schemaPath, "utf8");

  const pool = new Pool({ connectionString: databaseUrl });

  try {
    console.log("🔌 A ligar ao Neon Postgres e a aplicar schema...");
    await pool.query(schemaSql);
    console.log("✅ Schema aplicado com sucesso (tabelas, índices e funções atómicas).");

    const shouldSeed = !process.argv.includes("--schema-only");
    if (!shouldSeed) {
      return;
    }

    const existing = await pool.query("select count(*)::int as total from public.ginasios");
    if (existing.rows[0]?.total > 0) {
      console.log("ℹ️ Base de dados já contém ginásios — seed inicial ignorado.");
      return;
    }

    const adminEmail = (process.env.SEED_ADMIN_EMAIL?.trim() || "dono@acessogym.ao").toLowerCase();
    const generatedPassword = crypto.randomBytes(9).toString("base64url");
    const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim() || generatedPassword;
    const whatsappDono = process.env.SEED_WHATSAPP_DONO?.trim() || "244923000000";
    const evolutionInstance = process.env.EVOLUTION_DEFAULT_INSTANCE?.trim() || "acessogym-teste";
    const hoje = hojeLuandaIso();

    const gymRes = await pool.query(
      `
        insert into public.ginasios (
          nome, cidade_bairro, whatsapp_dono, dados_pagamento,
          evolution_instance, valor_saas_kz, vencimento_saas, status_saas
        )
        values ($1, $2, $3, $4, $5, $6, $7::date, 'ativo')
        returning id
      `,
      [
        "Ginásio Força Luanda",
        "Luanda - Kilamba",
        whatsappDono,
        "MCX Express: 923 000 000 | IBAN BAI: AO06 0040 0000 0000 0000 0000 0",
        evolutionInstance,
        25000,
        adicionarDiasIso(hoje, 30),
      ],
    );
    const ginasioId = gymRes.rows[0].id as string;

    await pool.query(
      `
        insert into public.usuarios (ginasio_id, email, password_hash, nome, role)
        values ($1, $2, $3, $4, 'dono')
      `,
      [ginasioId, adminEmail, hashPassword(adminPassword), "Dono do Ginásio"],
    );

    const mensalRes = await pool.query(
      `insert into public.planos (ginasio_id, nome, valor_kz, duracao_dias)
       values ($1, 'Mensal Musculação', 15000, 30) returning id`,
      [ginasioId],
    );
    const trimestralRes = await pool.query(
      `insert into public.planos (ginasio_id, nome, valor_kz, duracao_dias)
       values ($1, 'Trimestral VIP', 40000, 90) returning id`,
      [ginasioId],
    );
    await pool.query(
      `insert into public.planos (ginasio_id, nome, valor_kz, duracao_dias)
       values ($1, 'Diária Avulsa', 2000, 1)`,
      [ginasioId],
    );

    const planoMensalId = mensalRes.rows[0].id as string;
    const planoTrimestralId = trimestralRes.rows[0].id as string;

    await pool.query(
      `
        insert into public.alunos (ginasio_id, codigo_qr, nome, whatsapp, plano_id, data_vencimento, ultimo_checkin)
        values
          ($1, 'FOR-A1029B', 'Carlos Manuel', '244923111222', $2, $4::date, now() - interval '1 day'),
          ($1, 'FOR-B4401K', 'Ana Paula Neto', '244924555666', $2, $5::date, now() - interval '12 days'),
          ($1, 'FOR-C8892P', 'Pedro Domingos', '244912777888', $3, $6::date, now() - interval '4 days')
      `,
      [
        ginasioId,
        planoMensalId,
        planoTrimestralId,
        adicionarDiasIso(hoje, 18),
        adicionarDiasIso(hoje, 2),
        adicionarDiasIso(hoje, -4),
      ],
    );

    console.log("🌱 Seed inicial criado com sucesso!");
    console.log(`   E-mail de acesso: ${adminEmail}`);
    if (process.env.SEED_ADMIN_PASSWORD?.trim()) {
      console.log("   Palavra-passe: definida via SEED_ADMIN_PASSWORD.");
    } else {
      console.log(`   Palavra-passe gerada (guarde agora): ${generatedPassword}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("❌ Erro no setup Neon:", err instanceof Error ? err.message : err);
  process.exit(1);
});
