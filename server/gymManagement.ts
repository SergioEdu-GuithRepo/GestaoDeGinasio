import { normalizarWhatsappAngola } from "../src/lib/angola";
import type { Aluno, Plano, UserRole } from "../src/types/database";
import { hashPassword, validateDataUrl, verifyPassword } from "./auth";
import { getSql, normalizarDataIso, normalizarTimestampIso } from "./db";
import { gerarSenhaTemporaria, type CredenciaisGeradas, type SuperAdminUserItem } from "./superadmin";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALLOWED_PHOTO_MIMES = ["image/webp", "image/jpeg", "image/png"] as const;

export class GymManagementError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface PlanoValidated {
  nome: string;
  valor_kz: number;
  duracao_dias: number;
}

export interface EdicaoAlunoValidated {
  nome?: string;
  whatsapp?: string;
  planoId?: string | null;
  fotoDataUrl?: string | null;
  hasFotoField: boolean;
  ativo?: boolean;
}

export interface NovoRecepcionistaValidated {
  nome: string;
  email: string;
  password: string;
}

export interface AlterarSenhaValidated {
  currentPassword: string;
  newPassword: string;
}

export function validarPlanoInput(body: Record<string, unknown>): PlanoValidated {
  const nome = String(body.nome ?? "").trim();
  if (nome.length < 2 || nome.length > 80) {
    throw new GymManagementError(400, "Informe o nome do plano (2 a 80 caracteres).");
  }

  const valor_kz = Math.round(Number(body.valor_kz));
  if (!Number.isFinite(valor_kz) || valor_kz < 1 || valor_kz > 10_000_000) {
    throw new GymManagementError(400, "Informe um valor em Kwanzas válido (maior que 0).");
  }

  const duracao_dias = Math.round(Number(body.duracao_dias));
  if (!Number.isInteger(duracao_dias) || duracao_dias < 1 || duracao_dias > 366) {
    throw new GymManagementError(400, "A duração do plano deve estar entre 1 e 366 dias.");
  }

  return { nome, valor_kz, duracao_dias };
}

export function validarEdicaoAlunoInput(body: Record<string, unknown>): EdicaoAlunoValidated {
  const result: EdicaoAlunoValidated = { hasFotoField: "fotoDataUrl" in body };

  if (body.nome !== undefined) {
    const nome = String(body.nome ?? "").trim();
    if (nome.length < 2 || nome.length > 120) {
      throw new GymManagementError(400, "Informe um nome válido (2 a 120 caracteres).");
    }
    result.nome = nome;
  }

  if (body.whatsapp !== undefined) {
    const whatsapp = normalizarWhatsappAngola(String(body.whatsapp ?? ""));
    if (!whatsapp) {
      throw new GymManagementError(
        400,
        "Número de WhatsApp angolano inválido. Use 9 dígitos (ex: 923 000 000).",
      );
    }
    result.whatsapp = whatsapp;
  }

  if (body.planoId !== undefined) {
    if (body.planoId === null || body.planoId === "") {
      result.planoId = null;
    } else {
      const planoId = String(body.planoId);
      if (!UUID_RE.test(planoId)) {
        throw new GymManagementError(400, "Plano inválido.");
      }
      result.planoId = planoId;
    }
  }

  if (result.hasFotoField) {
    if (body.fotoDataUrl === null || body.fotoDataUrl === "") {
      result.fotoDataUrl = null;
    } else if (typeof body.fotoDataUrl === "string") {
      try {
        result.fotoDataUrl = validateDataUrl(body.fotoDataUrl, ALLOWED_PHOTO_MIMES, 350 * 1024);
      } catch (err) {
        throw new GymManagementError(400, err instanceof Error ? err.message : "Foto inválida.");
      }
    } else {
      throw new GymManagementError(400, "Formato de foto inválido.");
    }
  }

  if (body.ativo !== undefined) {
    result.ativo = Boolean(body.ativo);
  }

  return result;
}

export function validarNovoRecepcionistaInput(
  body: Record<string, unknown>,
): NovoRecepcionistaValidated {
  const nome = String(body.nome ?? "").trim();
  if (nome.length < 2 || nome.length > 120) {
    throw new GymManagementError(400, "Informe o nome do recepcionista (2 a 120 caracteres).");
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    throw new GymManagementError(400, "Informe um endereço de e-mail válido.");
  }

  const rawPass = typeof body.password === "string" ? body.password.trim() : "";
  if (rawPass && rawPass.length < 6) {
    throw new GymManagementError(400, "A palavra-passe deve ter pelo menos 6 caracteres.");
  }

  return { nome, email, password: rawPass || gerarSenhaTemporaria() };
}

export function validarAlteracaoSenhaInput(body: Record<string, unknown>): AlterarSenhaValidated {
  const currentPassword = String(body.currentPassword ?? "");
  const newPassword = String(body.newPassword ?? "");

  if (!currentPassword) {
    throw new GymManagementError(400, "Informe a palavra-passe atual.");
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    throw new GymManagementError(
      400,
      "A nova palavra-passe deve ter pelo menos 6 caracteres (máximo 128).",
    );
  }
  if (currentPassword === newPassword) {
    throw new GymManagementError(400, "A nova palavra-passe deve ser diferente da atual.");
  }

  return { currentPassword, newPassword };
}

async function assertGinasioAtivo(ginasioId: string): Promise<void> {
  const sql = getSql();
  const rows = await sql`
    select status_saas from public.ginasios
    where id = ${ginasioId}
    limit 1
  `;
  if (!rows[0] || rows[0].status_saas !== "ativo") {
    throw new GymManagementError(403, "Ginásio bloqueado ou não encontrado.");
  }
}

function mapPlano(r: Record<string, unknown>): Plano {
  return {
    id: String(r.id),
    ginasio_id: String(r.ginasio_id),
    nome: String(r.nome),
    valor_kz: Number(r.valor_kz),
    duracao_dias: Number(r.duracao_dias),
    ativo: Boolean(r.ativo),
  };
}

function mapAlunoRow(r: Record<string, unknown>): Aluno {
  return {
    id: String(r.id),
    ginasio_id: String(r.ginasio_id),
    codigo_qr: String(r.codigo_qr),
    nome: String(r.nome),
    whatsapp: String(r.whatsapp),
    foto_url: r.foto_url ? String(r.foto_url) : null,
    plano_id: r.plano_id ? String(r.plano_id) : null,
    data_vencimento: normalizarDataIso(r.data_vencimento),
    ultimo_checkin: r.ultimo_checkin ? normalizarTimestampIso(r.ultimo_checkin) : null,
    ativo: Boolean(r.ativo),
    created_at: normalizarTimestampIso(r.created_at),
  };
}

export async function criarPlanoGinasio(
  ginasioId: string,
  body: Record<string, unknown>,
): Promise<Plano> {
  await assertGinasioAtivo(ginasioId);
  const input = validarPlanoInput(body);
  const sql = getSql();

  const rows = await sql`
    insert into public.planos (ginasio_id, nome, valor_kz, duracao_dias, ativo)
    values (${ginasioId}, ${input.nome}, ${input.valor_kz}, ${input.duracao_dias}, true)
    returning id, ginasio_id, nome, valor_kz, duracao_dias, ativo
  `;
  return mapPlano(rows[0]);
}

export async function atualizarPlanoGinasio(
  ginasioId: string,
  planoId: string,
  body: Record<string, unknown>,
): Promise<Plano> {
  await assertGinasioAtivo(ginasioId);
  const sql = getSql();

  const existing = await sql`
    select id, ginasio_id, nome, valor_kz, duracao_dias, ativo
    from public.planos
    where id = ${planoId} and ginasio_id = ${ginasioId}
    limit 1
  `;
  const current = existing[0];
  if (!current) {
    throw new GymManagementError(404, "Plano não encontrado neste ginásio.");
  }

  const nextAtivo = body.ativo !== undefined ? Boolean(body.ativo) : Boolean(current.ativo);
  if (!nextAtivo && Boolean(current.ativo)) {
    const others = await sql`
      select count(*)::int as total
      from public.planos
      where ginasio_id = ${ginasioId} and ativo = true and id <> ${planoId}
    `;
    if (Number(others[0]?.total ?? 0) < 1) {
      throw new GymManagementError(400, "O ginásio precisa de manter pelo menos 1 plano ativo.");
    }
  }

  const validated = validarPlanoInput({
    nome: body.nome ?? current.nome,
    valor_kz: body.valor_kz ?? current.valor_kz,
    duracao_dias: body.duracao_dias ?? current.duracao_dias,
  });

  const updated = await sql`
    update public.planos
    set nome = ${validated.nome},
        valor_kz = ${validated.valor_kz},
        duracao_dias = ${validated.duracao_dias},
        ativo = ${nextAtivo}
    where id = ${planoId} and ginasio_id = ${ginasioId}
    returning id, ginasio_id, nome, valor_kz, duracao_dias, ativo
  `;

  return mapPlano(updated[0]);
}

export async function atualizarAlunoGinasio(
  ginasioId: string,
  alunoId: string,
  actorRole: UserRole,
  body: Record<string, unknown>,
): Promise<Aluno> {
  await assertGinasioAtivo(ginasioId);
  const input = validarEdicaoAlunoInput(body);

  if (input.ativo === false && actorRole === "recepcionista") {
    throw new GymManagementError(403, "Apenas o dono do ginásio pode desativar alunos.");
  }

  const sql = getSql();
  const existing = await sql`
    select * from public.alunos
    where id = ${alunoId} and ginasio_id = ${ginasioId}
    limit 1
  `;
  const current = existing[0];
  if (!current) {
    throw new GymManagementError(404, "Aluno não encontrado neste ginásio.");
  }

  if (input.planoId) {
    const planoCheck = await sql`
      select id from public.planos
      where id = ${input.planoId} and ginasio_id = ${ginasioId} and ativo = true
      limit 1
    `;
    if (planoCheck.length === 0) {
      throw new GymManagementError(400, "Plano inválido para este ginásio.");
    }
  }

  const nextNome = input.nome ?? String(current.nome);
  const nextWhatsapp = input.whatsapp ?? String(current.whatsapp);
  const nextPlanoId =
    input.planoId !== undefined ? input.planoId : current.plano_id ? String(current.plano_id) : null;
  const nextFoto = input.hasFotoField
    ? (input.fotoDataUrl ?? null)
    : current.foto_url
      ? String(current.foto_url)
      : null;
  const nextAtivo = input.ativo !== undefined ? input.ativo : Boolean(current.ativo);

  const updated = await sql`
    update public.alunos
    set nome = ${nextNome},
        whatsapp = ${nextWhatsapp},
        plano_id = ${nextPlanoId},
        foto_url = ${nextFoto},
        ativo = ${nextAtivo}
    where id = ${alunoId} and ginasio_id = ${ginasioId}
    returning *
  `;

  return mapAlunoRow(updated[0]);
}

export async function listarEquipaGinasio(ginasioId: string): Promise<SuperAdminUserItem[]> {
  const sql = getSql();
  const rows = await sql`
    select id, nome, email, role, ativo, created_at
    from public.usuarios
    where ginasio_id = ${ginasioId} and role = 'recepcionista'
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

export async function criarRecepcionistaGinasio(
  ginasioId: string,
  body: Record<string, unknown>,
): Promise<{ usuario: SuperAdminUserItem; credenciais: CredenciaisGeradas }> {
  await assertGinasioAtivo(ginasioId);
  const input = validarNovoRecepcionistaInput(body);
  const sql = getSql();

  const dup = await sql`
    select id from public.usuarios
    where lower(email) = ${input.email}
    limit 1
  `;
  if (dup.length > 0) {
    throw new GymManagementError(409, "Este e-mail já está registado.");
  }

  const rows = await sql`
    insert into public.usuarios (ginasio_id, email, password_hash, nome, role, ativo)
    values (${ginasioId}, ${input.email}, ${hashPassword(input.password)}, ${input.nome}, 'recepcionista', true)
    returning id, nome, email, role, ativo, created_at
  `;
  const r = rows[0];

  return {
    usuario: {
      id: String(r.id),
      nome: String(r.nome),
      email: String(r.email),
      role: "recepcionista",
      ativo: Boolean(r.ativo),
      created_at: normalizarTimestampIso(r.created_at),
    },
    credenciais: {
      nome: input.nome,
      email: input.email,
      password: input.password,
      role: "recepcionista",
    },
  };
}

export async function alterarEstadoRecepcionista(
  ginasioId: string,
  actorId: string,
  usuarioId: string,
  ativo: boolean,
): Promise<SuperAdminUserItem> {
  await assertGinasioAtivo(ginasioId);
  if (actorId === usuarioId) {
    throw new GymManagementError(400, "Não pode desativar a sua própria conta.");
  }

  const sql = getSql();
  const rows = await sql`
    update public.usuarios
    set ativo = ${ativo}
    where id = ${usuarioId}
      and ginasio_id = ${ginasioId}
      and role = 'recepcionista'
    returning id, nome, email, role, ativo, created_at
  `;
  const r = rows[0];
  if (!r) {
    throw new GymManagementError(404, "Recepcionista não encontrado neste ginásio.");
  }

  return {
    id: String(r.id),
    nome: String(r.nome),
    email: String(r.email),
    role: "recepcionista",
    ativo: Boolean(r.ativo),
    created_at: normalizarTimestampIso(r.created_at),
  };
}

export async function redefinirSenhaRecepcionista(
  ginasioId: string,
  usuarioId: string,
): Promise<CredenciaisGeradas> {
  await assertGinasioAtivo(ginasioId);
  const password = gerarSenhaTemporaria();
  const sql = getSql();

  const rows = await sql`
    update public.usuarios
    set password_hash = ${hashPassword(password)}, ativo = true
    where id = ${usuarioId}
      and ginasio_id = ${ginasioId}
      and role = 'recepcionista'
    returning nome, email, role
  `;
  const r = rows[0];
  if (!r) {
    throw new GymManagementError(404, "Recepcionista não encontrado neste ginásio.");
  }

  return {
    nome: String(r.nome),
    email: String(r.email),
    password,
    role: "recepcionista",
  };
}

export async function alterarPropriaSenha(
  userId: string,
  body: Record<string, unknown>,
): Promise<{ ok: true }> {
  const { currentPassword, newPassword } = validarAlteracaoSenhaInput(body);
  const sql = getSql();

  const rows = await sql`
    select id, password_hash, ativo
    from public.usuarios
    where id = ${userId}
    limit 1
  `;
  const user = rows[0];
  if (!user || !user.ativo) {
    throw new GymManagementError(401, "Utilizador inválido.");
  }
  if (!verifyPassword(currentPassword, String(user.password_hash))) {
    throw new GymManagementError(401, "Palavra-passe atual incorreta.");
  }

  await sql`
    update public.usuarios
    set password_hash = ${hashPassword(newPassword)}
    where id = ${userId}
  `;
  return { ok: true };
}
