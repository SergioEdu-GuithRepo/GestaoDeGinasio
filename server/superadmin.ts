import crypto from "node:crypto";
import {
  adicionarDiasIso,
  hojeLuandaIso,
  isoParaUtcMs,
  normalizarWhatsappAngola,
} from "../src/lib/angola.js";
import type { SaasStatus, UserRole } from "../src/types/database.js";
import { hashPassword } from "./auth.js";
import { getSql, normalizarDataIso, normalizarTimestampIso } from "./db.js";
import { gerarNomeInstanciaGinasio } from "./whatsapp.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const INSTANCE_RE = /^[a-zA-Z0-9_-]{3,80}$/;
const MS_POR_DIA = 86_400_000;

export class SuperAdminError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface SuperAdminGymItem {
  id: string;
  nome: string;
  cidade_bairro: string | null;
  whatsapp_dono: string;
  dados_pagamento: string | null;
  evolution_instance: string | null;
  tolerancia_dias: number;
  valor_saas_kz: number;
  vencimento_saas: string;
  status_saas: SaasStatus;
  created_at: string;
  total_alunos: number;
  total_usuarios: number;
  dono_nome: string | null;
  dono_email: string | null;
}

export interface SuperAdminResumo {
  totalGinasios: number;
  ativos: number;
  bloqueados: number;
  vencendoEmBreve: number;
  totalAlunos: number;
  mrrAtivoKz: number;
  receitaEmRiscoKz: number;
}

export interface SuperAdminOverview {
  resumo: SuperAdminResumo;
  ginasios: SuperAdminGymItem[];
}

export interface SuperAdminUserItem {
  id: string;
  nome: string;
  email: string;
  role: UserRole;
  ativo: boolean;
  created_at: string;
}

export interface CredenciaisGeradas {
  nome: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface NovoGinasioValidated {
  nome: string;
  cidade_bairro: string | null;
  whatsapp_dono: string;
  valor_saas_kz: number;
  dias_iniciais: number;
  dono_nome: string;
  dono_email: string;
  dono_password: string;
}

export function gerarSenhaTemporaria(): string {
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(10);
  let senha = "";
  for (let i = 0; i < 10; i++) {
    senha += alfabeto[bytes[i] % alfabeto.length];
  }
  return senha;
}

export function validarNovoGinasioInput(body: Record<string, unknown>): NovoGinasioValidated {
  const nome = String(body.nome ?? "").trim();
  if (nome.length < 2 || nome.length > 120) {
    throw new SuperAdminError(400, "Informe o nome do ginásio (2 a 120 caracteres).");
  }

  const cidadeRaw = typeof body.cidade_bairro === "string" ? body.cidade_bairro.trim() : "";
  const cidade_bairro = cidadeRaw ? cidadeRaw.slice(0, 120) : null;

  const whatsapp_dono = normalizarWhatsappAngola(String(body.whatsapp_dono ?? ""));
  if (!whatsapp_dono) {
    throw new SuperAdminError(400, "Número de WhatsApp angolano inválido (use 9 dígitos, ex: 923 000 000).");
  }

  const valor_saas_kz = Math.round(Number(body.valor_saas_kz ?? 25000));
  if (!Number.isFinite(valor_saas_kz) || valor_saas_kz < 0 || valor_saas_kz > 10_000_000) {
    throw new SuperAdminError(400, "Valor mensal do SaaS inválido.");
  }

  const dias_iniciais = Math.round(Number(body.dias_iniciais ?? 30));
  if (!Number.isInteger(dias_iniciais) || dias_iniciais < 1 || dias_iniciais > 366) {
    throw new SuperAdminError(400, "Dias iniciais devem estar entre 1 e 366.");
  }

  const dono_nome = String(body.dono_nome ?? "").trim();
  if (dono_nome.length < 2 || dono_nome.length > 120) {
    throw new SuperAdminError(400, "Informe o nome do dono do ginásio (2 a 120 caracteres).");
  }

  const dono_email = String(body.dono_email ?? "")
    .trim()
    .toLowerCase();
  if (!EMAIL_RE.test(dono_email) || dono_email.length > 254) {
    throw new SuperAdminError(400, "Informe um endereço de e-mail válido para o dono.");
  }

  const rawPass = typeof body.dono_password === "string" ? body.dono_password.trim() : "";
  if (rawPass && rawPass.length < 6) {
    throw new SuperAdminError(400, "A palavra-passe deve ter pelo menos 6 caracteres.");
  }

  return {
    nome,
    cidade_bairro,
    whatsapp_dono,
    valor_saas_kz,
    dias_iniciais,
    dono_nome,
    dono_email,
    dono_password: rawPass || gerarSenhaTemporaria(),
  };
}

export function calcularRenovacaoSaas(
  vencimentoAtual: string,
  dias: number,
  hojeIso: string = hojeLuandaIso(),
): string {
  const base = isoParaUtcMs(vencimentoAtual) >= isoParaUtcMs(hojeIso) ? vencimentoAtual : hojeIso;
  return adicionarDiasIso(base, dias);
}

export function calcularResumoSaas(
  ginasios: Array<{
    status_saas: SaasStatus;
    valor_saas_kz: number;
    vencimento_saas: string;
    total_alunos: number;
  }>,
  hojeIso: string = hojeLuandaIso(),
): SuperAdminResumo {
  let ativos = 0;
  let bloqueados = 0;
  let vencendoEmBreve = 0;
  let totalAlunos = 0;
  let mrrAtivoKz = 0;
  let receitaEmRiscoKz = 0;

  const hojeMs = isoParaUtcMs(hojeIso);

  for (const g of ginasios) {
    totalAlunos += g.total_alunos;
    if (g.status_saas === "bloqueado") {
      bloqueados++;
      receitaEmRiscoKz += g.valor_saas_kz;
      continue;
    }

    ativos++;
    mrrAtivoKz += g.valor_saas_kz;
    const diffDias = Math.round((isoParaUtcMs(g.vencimento_saas) - hojeMs) / MS_POR_DIA);
    if (diffDias <= 5) {
      vencendoEmBreve++;
      receitaEmRiscoKz += g.valor_saas_kz;
    }
  }

  return {
    totalGinasios: ginasios.length,
    ativos,
    bloqueados,
    vencendoEmBreve,
    totalAlunos,
    mrrAtivoKz,
    receitaEmRiscoKz,
  };
}

export async function obterOverviewSuperAdmin(): Promise<SuperAdminOverview> {
  const sql = getSql();
  const rows = await sql`
    select
      g.id, g.nome, g.cidade_bairro, g.whatsapp_dono, g.dados_pagamento,
      g.evolution_instance, g.tolerancia_dias, g.valor_saas_kz,
      g.vencimento_saas, g.status_saas, g.created_at,
      coalesce(a.total_alunos, 0)::int as total_alunos,
      coalesce(u.total_usuarios, 0)::int as total_usuarios,
      d.nome as dono_nome,
      d.email as dono_email
    from public.ginasios g
    left join (
      select ginasio_id, count(*)::int as total_alunos
      from public.alunos
      where ativo = true
      group by ginasio_id
    ) a on a.ginasio_id = g.id
    left join (
      select ginasio_id, count(*)::int as total_usuarios
      from public.usuarios
      where ativo = true
      group by ginasio_id
    ) u on u.ginasio_id = g.id
    left join lateral (
      select nome, email
      from public.usuarios
      where ginasio_id = g.id and role = 'dono' and ativo = true
      order by created_at asc
      limit 1
    ) d on true
    order by g.created_at desc
  `;

  const ginasios: SuperAdminGymItem[] = rows.map((r) => ({
    id: String(r.id),
    nome: String(r.nome),
    cidade_bairro: r.cidade_bairro ? String(r.cidade_bairro) : null,
    whatsapp_dono: String(r.whatsapp_dono),
    dados_pagamento: r.dados_pagamento ? String(r.dados_pagamento) : null,
    evolution_instance: r.evolution_instance ? String(r.evolution_instance) : null,
    tolerancia_dias: Number(r.tolerancia_dias ?? 0),
    valor_saas_kz: Number(r.valor_saas_kz ?? 0),
    vencimento_saas: normalizarDataIso(r.vencimento_saas),
    status_saas: r.status_saas === "bloqueado" ? "bloqueado" : "ativo",
    created_at: normalizarTimestampIso(r.created_at),
    total_alunos: Number(r.total_alunos ?? 0),
    total_usuarios: Number(r.total_usuarios ?? 0),
    dono_nome: r.dono_nome ? String(r.dono_nome) : null,
    dono_email: r.dono_email ? String(r.dono_email) : null,
  }));

  return {
    resumo: calcularResumoSaas(ginasios),
    ginasios,
  };
}

export async function criarGinasioComDono(body: Record<string, unknown>): Promise<{
  ginasio: SuperAdminGymItem;
  credenciais: CredenciaisGeradas;
}> {
  const input = validarNovoGinasioInput(body);
  const sql = getSql();

  const existingEmail = await sql`
    select id from public.usuarios
    where lower(email) = ${input.dono_email}
    limit 1
  `;
  if (existingEmail.length > 0) {
    throw new SuperAdminError(409, "Este e-mail já está registado noutro utilizador.");
  }

  const vencimentoSaas = adicionarDiasIso(hojeLuandaIso(), input.dias_iniciais);
  const insertedGym = await sql`
    insert into public.ginasios (
      nome, cidade_bairro, whatsapp_dono, valor_saas_kz, vencimento_saas, status_saas
    )
    values (
      ${input.nome}, ${input.cidade_bairro}, ${input.whatsapp_dono},
      ${input.valor_saas_kz}, ${vencimentoSaas}::date, 'ativo'
    )
    returning *
  `;

  const gymRow = insertedGym[0];
  const gymId = String(gymRow.id);
  const evolutionInstance = gerarNomeInstanciaGinasio(input.nome, gymId);

  try {
    await Promise.all([
      sql`
        update public.ginasios
        set evolution_instance = ${evolutionInstance}
        where id = ${gymId}
      `,
      sql`
        insert into public.usuarios (ginasio_id, email, password_hash, nome, role)
        values (${gymId}, ${input.dono_email}, ${hashPassword(input.dono_password)}, ${input.dono_nome}, 'dono')
      `,
      sql`
        insert into public.planos (ginasio_id, nome, valor_kz, duracao_dias)
        values
          (${gymId}, 'Mensal Musculação', 15000, 30),
          (${gymId}, 'Trimestral VIP', 40000, 90),
          (${gymId}, 'Diária Avulsa', 2000, 1)
      `,
    ]);
  } catch (err) {
    await sql`delete from public.ginasios where id = ${gymId}`.catch(() => undefined);
    throw err;
  }

  return {
    ginasio: {
      id: gymId,
      nome: input.nome,
      cidade_bairro: input.cidade_bairro,
      whatsapp_dono: input.whatsapp_dono,
      dados_pagamento: null,
      evolution_instance: evolutionInstance,
      tolerancia_dias: 0,
      valor_saas_kz: input.valor_saas_kz,
      vencimento_saas: vencimentoSaas,
      status_saas: "ativo",
      created_at: normalizarTimestampIso(gymRow.created_at),
      total_alunos: 0,
      total_usuarios: 1,
      dono_nome: input.dono_nome,
      dono_email: input.dono_email,
    },
    credenciais: {
      nome: input.dono_nome,
      email: input.dono_email,
      password: input.dono_password,
      role: "dono",
    },
  };
}

export async function atualizarGinasioSuperAdmin(
  ginasioId: string,
  body: Record<string, unknown>,
): Promise<SuperAdminGymItem> {
  const sql = getSql();
  const currentRows = await sql`
    select * from public.ginasios
    where id = ${ginasioId}
    limit 1
  `;
  const current = currentRows[0];
  if (!current) {
    throw new SuperAdminError(404, "Ginásio não encontrado.");
  }

  let statusSaas: SaasStatus = current.status_saas === "bloqueado" ? "bloqueado" : "ativo";
  let vencimentoSaas = normalizarDataIso(current.vencimento_saas);
  let valorSaasKz = Number(current.valor_saas_kz ?? 25000);
  let evolutionInstance: string | null = current.evolution_instance
    ? String(current.evolution_instance)
    : null;

  if (body.status_saas !== undefined) {
    if (body.status_saas !== "ativo" && body.status_saas !== "bloqueado") {
      throw new SuperAdminError(400, "status_saas deve ser 'ativo' ou 'bloqueado'.");
    }
    statusSaas = body.status_saas;
  }

  if (body.valor_saas_kz !== undefined) {
    const val = Math.round(Number(body.valor_saas_kz));
    if (!Number.isFinite(val) || val < 0 || val > 10_000_000) {
      throw new SuperAdminError(400, "Valor mensal do SaaS inválido.");
    }
    valorSaasKz = val;
  }

  if (body.vencimento_saas !== undefined) {
    const rawDate = String(body.vencimento_saas ?? "").trim();
    if (!ISO_DATE_RE.test(rawDate)) {
      throw new SuperAdminError(400, "Data de vencimento deve estar no formato YYYY-MM-DD.");
    }
    vencimentoSaas = rawDate;
  }

  if (body.renovar_dias !== undefined) {
    const dias = Math.round(Number(body.renovar_dias));
    if (!Number.isInteger(dias) || dias < 1 || dias > 366) {
      throw new SuperAdminError(400, "Dias de renovação devem estar entre 1 e 366.");
    }
    vencimentoSaas = calcularRenovacaoSaas(vencimentoSaas, dias);
    statusSaas = "ativo";
  }

  if (body.evolution_instance !== undefined) {
    const rawInst = typeof body.evolution_instance === "string" ? body.evolution_instance.trim() : "";
    if (rawInst && !INSTANCE_RE.test(rawInst)) {
      throw new SuperAdminError(400, "Nome da instância Evolution inválido (3-80 caracteres).");
    }
    if (rawInst) {
      const conflict = await sql`
        select id from public.ginasios
        where id <> ${ginasioId} and lower(evolution_instance) = lower(${rawInst})
        limit 1
      `;
      if (conflict.length > 0) {
        throw new SuperAdminError(409, "Esta instância Evolution já está em uso noutro ginásio.");
      }
    }
    evolutionInstance = rawInst || null;
  }

  await sql`
    update public.ginasios
    set status_saas = ${statusSaas},
        vencimento_saas = ${vencimentoSaas}::date,
        valor_saas_kz = ${valorSaasKz},
        evolution_instance = ${evolutionInstance}
    where id = ${ginasioId}
  `;

  const overview = await obterOverviewSuperAdmin();
  const updated = overview.ginasios.find((g) => g.id === ginasioId);
  if (!updated) {
    throw new SuperAdminError(404, "Ginásio não encontrado após atualização.");
  }
  return updated;
}

export async function listarUsuariosGinasio(ginasioId: string): Promise<SuperAdminUserItem[]> {
  const sql = getSql();
  const rows = await sql`
    select id, nome, email, role, ativo, created_at
    from public.usuarios
    where ginasio_id = ${ginasioId}
    order by created_at asc
  `;

  return rows.map((r) => ({
    id: String(r.id),
    nome: String(r.nome),
    email: String(r.email),
    role: r.role as UserRole,
    ativo: Boolean(r.ativo),
    created_at: normalizarTimestampIso(r.created_at),
  }));
}

export async function criarUsuarioGinasio(
  ginasioId: string,
  body: Record<string, unknown>,
): Promise<{ usuario: SuperAdminUserItem; credenciais: CredenciaisGeradas }> {
  const nome = String(body.nome ?? "").trim();
  if (nome.length < 2 || nome.length > 120) {
    throw new SuperAdminError(400, "Informe o nome do utilizador (2 a 120 caracteres).");
  }

  const email = String(body.email ?? "")
    .trim()
    .toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    throw new SuperAdminError(400, "Informe um e-mail válido.");
  }

  const role = body.role === "dono" ? "dono" : "recepcionista";
  const rawPass = typeof body.password === "string" ? body.password.trim() : "";
  if (rawPass && rawPass.length < 6) {
    throw new SuperAdminError(400, "A palavra-passe deve ter pelo menos 6 caracteres.");
  }
  const password = rawPass || gerarSenhaTemporaria();

  const sql = getSql();
  const gymExists = await sql`select id from public.ginasios where id = ${ginasioId} limit 1`;
  if (gymExists.length === 0) {
    throw new SuperAdminError(404, "Ginásio não encontrado.");
  }

  const dup = await sql`select id from public.usuarios where lower(email) = ${email} limit 1`;
  if (dup.length > 0) {
    throw new SuperAdminError(409, "Este e-mail já está registado.");
  }

  const rows = await sql`
    insert into public.usuarios (ginasio_id, email, password_hash, nome, role)
    values (${ginasioId}, ${email}, ${hashPassword(password)}, ${nome}, ${role})
    returning id, nome, email, role, ativo, created_at
  `;
  const row = rows[0];

  return {
    usuario: {
      id: String(row.id),
      nome: String(row.nome),
      email: String(row.email),
      role: row.role as UserRole,
      ativo: Boolean(row.ativo),
      created_at: normalizarTimestampIso(row.created_at),
    },
    credenciais: { nome, email, password, role },
  };
}

export async function redefinirSenhaUsuario(
  ginasioId: string,
  body: Record<string, unknown>,
): Promise<CredenciaisGeradas> {
  const rawPass = typeof body.password === "string" ? body.password.trim() : "";
  if (rawPass && rawPass.length < 6) {
    throw new SuperAdminError(400, "A nova palavra-passe deve ter pelo menos 6 caracteres.");
  }
  const password = rawPass || gerarSenhaTemporaria();
  const usuarioId = typeof body.usuario_id === "string" ? body.usuario_id.trim() : "";

  const sql = getSql();
  const rows = usuarioId
    ? await sql`
        select id, nome, email, role from public.usuarios
        where id = ${usuarioId} and ginasio_id = ${ginasioId}
        limit 1
      `
    : await sql`
        select id, nome, email, role from public.usuarios
        where ginasio_id = ${ginasioId} and role = 'dono'
        order by created_at asc
        limit 1
      `;

  const user = rows[0];
  if (!user) {
    throw new SuperAdminError(404, "Utilizador não encontrado neste ginásio.");
  }

  await sql`
    update public.usuarios
    set password_hash = ${hashPassword(password)}, ativo = true
    where id = ${user.id}
  `;

  return {
    nome: String(user.nome),
    email: String(user.email),
    password,
    role: user.role as UserRole,
  };
}
