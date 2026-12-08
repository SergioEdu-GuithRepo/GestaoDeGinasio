import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  adicionarDiasIso,
  gerarCodigoQr,
  hojeLuandaIso,
  normalizarWhatsappAngola,
} from "../src/lib/angola.js";
import type {
  Aluno,
  Checkin,
  Ginasio,
  Pagamento,
  PaymentMethod,
  Perfil,
  Plano,
} from "../src/types/database.js";
import {
  clearSessionCookie,
  createSessionCookie,
  parseCookies,
  SESSION_COOKIE_NAME,
  signSessionToken,
  validateDataUrl,
  verifyPassword,
  verifySessionToken,
} from "./auth.js";
import { type AcaoAutomacao, executarAutomacaoDiaria } from "./automacao.js";
import { getAuthSecret, getSql, isNeonConfigured, normalizarDataIso, normalizarTimestampIso } from "./db.js";
import {
  alterarEstadoRecepcionista,
  alterarPropriaSenha,
  atualizarAlunoGinasio,
  atualizarPlanoGinasio,
  criarPlanoGinasio,
  criarRecepcionistaGinasio,
  GymManagementError,
  listarEquipaGinasio,
  redefinirSenhaRecepcionista,
} from "./gymManagement.js";
import { captureServerException, createRequestId, logApiEvent } from "./observability.js";
import { resolveApiPathname } from "./routePath.js";
import {
  atualizarGinasioSuperAdmin,
  criarGinasioComDono,
  criarUsuarioGinasio,
  listarUsuariosGinasio,
  obterOverviewSuperAdmin,
  redefinirSenhaUsuario,
  SuperAdminError,
} from "./superadmin.js";
import {
  conectarInstanciaWhatsapp,
  desconectarInstanciaWhatsapp,
  dispararWhatsapp,
  isPlaceholderWhatsapp,
  obterEstadoInstanciaWhatsapp,
} from "./whatsapp.js";

const MAX_BODY_BYTES = 2.5 * 1024 * 1024;
const ALLOWED_PHOTO_MIMES = ["image/webp", "image/jpeg", "image/png"] as const;
const ALLOWED_RECEIPT_MIMES = ["image/webp", "image/jpeg", "image/png", "application/pdf"] as const;
const VALID_METHODS = new Set<PaymentMethod>(["dinheiro", "tpa", "transferencia", "express"]);
const VALID_ACOES = new Set<AcaoAutomacao>([
  "cobrancas",
  "resgate_sumidos",
  "fecho_noturno",
  "controle_saas",
]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isProdEnv(): boolean {
  return process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
}

function sendJson(res: ServerResponse, status: number, data: unknown, extraHeaders?: Record<string, string>) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.setHeader(k, v);
    }
  }
  res.end(JSON.stringify(data));
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (preParsed && typeof preParsed === "object" && !Buffer.isBuffer(preParsed)) {
    return preParsed as Record<string, unknown>;
  }
  if (typeof preParsed === "string") {
    return preParsed ? (JSON.parse(preParsed) as Record<string, unknown>) : {};
  }

  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      throw new HttpError(413, "Pedido demasiado grande.");
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new HttpError(400, "Corpo JSON inválido.");
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, "JSON malformado.");
  }
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface AuthUser {
  id: string;
  ginasio_id: string | null;
  nome: string;
  role: Perfil["role"];
}

interface GymAuthUser extends AuthUser {
  ginasio_id: string;
}

async function requireAuth(req: IncomingMessage): Promise<AuthUser> {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) throw new HttpError(401, "Sessão não iniciada.");

  const payload = verifySessionToken(token, getAuthSecret());
  if (!payload) throw new HttpError(401, "Sessão expirada ou inválida.");

  const sql = getSql();
  const rows = await sql`
    select id, ginasio_id, nome, role, ativo
    from public.usuarios
    where id = ${payload.sub}
    limit 1
  `;

  const user = rows[0];
  if (!user || !user.ativo) {
    throw new HttpError(401, "Utilizador inválido ou inativo.");
  }

  const role = user.role as Perfil["role"];
  const ginasioId = user.ginasio_id ? String(user.ginasio_id) : null;
  if (!ginasioId && role !== "superadmin") {
    throw new HttpError(401, "Utilizador sem ginásio associado.");
  }

  return {
    id: String(user.id),
    ginasio_id: ginasioId,
    nome: String(user.nome),
    role,
  };
}

async function requireGymUser(req: IncomingMessage): Promise<GymAuthUser> {
  const user = await requireAuth(req);
  if (!user.ginasio_id) {
    throw new HttpError(403, "Esta ação requer um ginásio associado.");
  }
  return { ...user, ginasio_id: user.ginasio_id };
}

async function requireSuperAdmin(req: IncomingMessage): Promise<AuthUser> {
  const user = await requireAuth(req);
  if (user.role !== "superadmin") {
    throw new HttpError(403, "Acesso restrito ao Superadmin do AcessoGym.");
  }
  return user;
}

function mapGinasio(row: Record<string, unknown>): Ginasio {
  return {
    id: String(row.id),
    nome: String(row.nome),
    cidade_bairro: row.cidade_bairro ? String(row.cidade_bairro) : null,
    whatsapp_dono: String(row.whatsapp_dono),
    dados_pagamento: row.dados_pagamento ? String(row.dados_pagamento) : null,
    evolution_instance: row.evolution_instance ? String(row.evolution_instance) : null,
    tolerancia_dias: Number(row.tolerancia_dias ?? 0),
    valor_saas_kz: Number(row.valor_saas_kz ?? 0),
    vencimento_saas: normalizarDataIso(row.vencimento_saas),
    status_saas: row.status_saas === "bloqueado" ? "bloqueado" : "ativo",
  };
}

function mapAluno(row: Record<string, unknown>): Aluno {
  return {
    id: String(row.id),
    ginasio_id: String(row.ginasio_id),
    codigo_qr: String(row.codigo_qr),
    nome: String(row.nome),
    whatsapp: String(row.whatsapp),
    foto_url: row.foto_url ? String(row.foto_url) : null,
    plano_id: row.plano_id ? String(row.plano_id) : null,
    data_vencimento: normalizarDataIso(row.data_vencimento),
    ultimo_checkin: row.ultimo_checkin ? normalizarTimestampIso(row.ultimo_checkin) : null,
    ativo: Boolean(row.ativo),
    created_at: normalizarTimestampIso(row.created_at),
  };
}

async function loadBootstrap(user: AuthUser) {
  const perfil: Perfil = {
    user_id: user.id,
    ginasio_id: user.ginasio_id,
    nome: user.nome,
    role: user.role,
  };

  if (!user.ginasio_id) {
    return {
      perfil,
      ginasio: null as Ginasio | null,
      planos: [] as Plano[],
      alunos: [] as Aluno[],
      checkins: [] as Checkin[],
      pagamentos: [] as Pagamento[],
    };
  }

  const sql = getSql();
  const gymRows = await sql`
    select * from public.ginasios
    where id = ${user.ginasio_id}
    limit 1
  `;
  if (!gymRows[0]) {
    throw new HttpError(404, "Ginásio não encontrado.");
  }

  const ginasio = mapGinasio(gymRows[0]);

  if (ginasio.status_saas === "bloqueado") {
    return {
      perfil,
      ginasio,
      planos: [] as Plano[],
      alunos: [] as Aluno[],
      checkins: [] as Checkin[],
      pagamentos: [] as Pagamento[],
    };
  }

  const [planosRows, alunosRows, checkinsRows, pagamentosRows] = await Promise.all([
    sql`
      select id, ginasio_id, nome, valor_kz, duracao_dias, ativo
      from public.planos
      where ginasio_id = ${ginasio.id} and ativo = true
      order by valor_kz asc
    `,
    sql`
      select *
      from public.alunos
      where ginasio_id = ${ginasio.id} and ativo = true
      order by nome asc
    `,
    sql`
      select
        c.id, c.ginasio_id, c.aluno_id, c.registrado_por, c.registrado_por_nome,
        c.resultado, c.motivo_excecao, c.created_at,
        a.nome as aluno_nome, a.codigo_qr as aluno_codigo_qr, a.foto_url as aluno_foto_url
      from public.checkins c
      left join public.alunos a on a.id = c.aluno_id
      where c.ginasio_id = ${ginasio.id}
      order by c.created_at desc
      limit 80
    `,
    sql`
      select
        p.id, p.ginasio_id, p.aluno_id, p.plano_id, p.valor_kz, p.metodo,
        p.comprovativo_url, p.registrado_por, p.registrado_por_nome, p.created_at,
        a.nome as aluno_nome, a.codigo_qr as aluno_codigo_qr,
        pl.nome as plano_nome
      from public.pagamentos p
      left join public.alunos a on a.id = p.aluno_id
      left join public.planos pl on pl.id = p.plano_id
      where p.ginasio_id = ${ginasio.id}
      order by p.created_at desc
      limit 80
    `,
  ]);

  const planos: Plano[] = planosRows.map((r) => ({
    id: String(r.id),
    ginasio_id: String(r.ginasio_id),
    nome: String(r.nome),
    valor_kz: Number(r.valor_kz),
    duracao_dias: Number(r.duracao_dias),
    ativo: Boolean(r.ativo),
  }));

  const alunos: Aluno[] = alunosRows.map((r) => mapAluno(r));

  const checkins: Checkin[] = checkinsRows.map((r) => ({
    id: String(r.id),
    ginasio_id: String(r.ginasio_id),
    aluno_id: String(r.aluno_id),
    registrado_por: r.registrado_por ? String(r.registrado_por) : null,
    registrado_por_nome: r.registrado_por_nome ? String(r.registrado_por_nome) : null,
    resultado: r.resultado as Checkin["resultado"],
    motivo_excecao: r.motivo_excecao ? String(r.motivo_excecao) : null,
    created_at: normalizarTimestampIso(r.created_at),
    aluno: r.aluno_nome
      ? {
          nome: String(r.aluno_nome),
          codigo_qr: String(r.aluno_codigo_qr ?? ""),
          foto_url: r.aluno_foto_url ? String(r.aluno_foto_url) : null,
        }
      : undefined,
  }));

  const pagamentos: Pagamento[] = pagamentosRows.map((r) => ({
    id: String(r.id),
    ginasio_id: String(r.ginasio_id),
    aluno_id: String(r.aluno_id),
    plano_id: r.plano_id ? String(r.plano_id) : null,
    valor_kz: Number(r.valor_kz),
    metodo: r.metodo as PaymentMethod,
    comprovativo_url: r.comprovativo_url ? String(r.comprovativo_url) : null,
    registrado_por: r.registrado_por ? String(r.registrado_por) : null,
    registrado_por_nome: r.registrado_por_nome ? String(r.registrado_por_nome) : null,
    created_at: normalizarTimestampIso(r.created_at),
    aluno: r.aluno_nome
      ? {
          nome: String(r.aluno_nome),
          codigo_qr: String(r.aluno_codigo_qr ?? ""),
        }
      : undefined,
    plano: r.plano_nome ? { nome: String(r.plano_nome) } : undefined,
  }));

  return { perfil, ginasio, planos, alunos, checkins, pagamentos };
}

function verifyCronSecret(req: IncomingMessage): boolean {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) return false;

  const headerSecret = req.headers["x-cron-secret"];
  const authHeader = req.headers.authorization;
  const candidate =
    typeof headerSecret === "string"
      ? headerSecret
      : typeof authHeader === "string" && authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : "";

  const expectedBuf = Buffer.from(expected, "utf8");
  const candidateBuf = Buffer.from(candidate, "utf8");
  if (expectedBuf.length !== candidateBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

export async function handleApiRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const startedAt = Date.now();
  const requestId = createRequestId();
  res.setHeader("X-Request-Id", requestId);

  const method = (req.method || "GET").toUpperCase();
  const fullUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = resolveApiPathname(fullUrl);

  res.once("finish", () => {
    const status = res.statusCode || 200;
    logApiEvent({
      level: status >= 500 ? "error" : status >= 400 ? "warn" : "info",
      requestId,
      method,
      path: pathname,
      status,
      durationMs: Date.now() - startedAt,
    });
  });

  try {
    // 1. Health check (informa ao frontend se DATABASE_URL está configurada)
    if (pathname === "/api/health" && method === "GET") {
      return sendJson(res, 200, { ok: true, neonConfigured: isNeonConfigured() });
    }

    // 2. Logout (funciona mesmo sem DB)
    if (pathname === "/api/auth/logout" && method === "POST") {
      return sendJson(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookie(isProdEnv()) });
    }

    if (!isNeonConfigured()) {
      return sendJson(res, 503, {
        error: "Base de dados Neon não configurada. Adicione DATABASE_URL no .env ou use o Modo Demo.",
      });
    }

    // 3. Login com email + palavra-passe (scrypt no Neon)
    if (pathname === "/api/auth/login" && method === "POST") {
      const body = await readJsonBody(req);
      const email = String(body.email ?? "")
        .trim()
        .toLowerCase();
      const password = String(body.password ?? "");

      if (!email || password.length < 6) {
        throw new HttpError(400, "E-mail ou palavra-passe inválidos.");
      }

      const sql = getSql();
      const rows = await sql`
        select id, ginasio_id, nome, role, password_hash, ativo
        from public.usuarios
        where lower(email) = ${email}
        limit 1
      `;

      const user = rows[0];
      if (!user || !user.ativo || !verifyPassword(password, String(user.password_hash))) {
        throw new HttpError(401, "E-mail ou palavra-passe incorretos.");
      }

      const role = user.role as Perfil["role"];
      const ginasioId = user.ginasio_id ? String(user.ginasio_id) : null;
      if (!ginasioId && role !== "superadmin") {
        throw new HttpError(403, "Utilizador sem ginásio vinculado.");
      }

      const authUser: AuthUser = {
        id: String(user.id),
        ginasio_id: ginasioId,
        nome: String(user.nome),
        role,
      };

      const token = signSessionToken(
        { sub: authUser.id, gid: authUser.ginasio_id, role: authUser.role },
        getAuthSecret(),
      );
      const data = await loadBootstrap(authUser);

      return sendJson(res, 200, data, {
        "Set-Cookie": createSessionCookie(token, isProdEnv()),
      });
    }

    // 4. Bootstrap da sessão atual
    if (pathname === "/api/bootstrap" && method === "GET") {
      const user = await requireAuth(req);
      const data = await loadBootstrap(user);
      return sendJson(res, 200, data);
    }

    // 4b. Alterar a própria palavra-passe (todos os perfis autenticados)
    if (pathname === "/api/auth/change-password" && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJsonBody(req);
      const result = await alterarPropriaSenha(user.id, body);
      return sendJson(res, 200, result);
    }

    // 5. Cadastrar novo aluno
    if (pathname === "/api/alunos" && method === "POST") {
      const user = await requireGymUser(req);
      const body = await readJsonBody(req);

      const nome = String(body.nome ?? "").trim();
      if (nome.length < 2 || nome.length > 120) {
        throw new HttpError(400, "Informe um nome válido (2 a 120 caracteres).");
      }

      const whatsappNorm = normalizarWhatsappAngola(String(body.whatsapp ?? ""));
      if (!whatsappNorm) {
        throw new HttpError(400, "Número de WhatsApp angolano inválido. Use 9 dígitos (ex: 923 000 000).");
      }

      const planoId = String(body.planoId ?? "");
      if (!UUID_RE.test(planoId)) {
        throw new HttpError(400, "Selecione um plano válido.");
      }

      let fotoUrl: string | null = null;
      try {
        fotoUrl = validateDataUrl(
          typeof body.fotoDataUrl === "string" ? body.fotoDataUrl : null,
          ALLOWED_PHOTO_MIMES,
          350 * 1024,
        );
      } catch (err) {
        throw new HttpError(400, err instanceof Error ? err.message : "Foto inválida.");
      }

      const enviarQrWhatsapp = Boolean(body.enviarQrWhatsapp);
      const sql = getSql();

      const [gymRows, planoRows] = await Promise.all([
        sql`select id, nome, status_saas from public.ginasios where id = ${user.ginasio_id} limit 1`,
        sql`
          select id, duracao_dias from public.planos
          where id = ${planoId} and ginasio_id = ${user.ginasio_id} and ativo = true
          limit 1
        `,
      ]);

      const gym = gymRows[0];
      if (!gym || gym.status_saas !== "ativo") {
        throw new HttpError(403, "Ginásio bloqueado ou inativo.");
      }
      const plano = planoRows[0];
      if (!plano) {
        throw new HttpError(400, "Plano inválido para este ginásio.");
      }

      const codigoQr = gerarCodigoQr(String(gym.nome));
      const dataVencimento = adicionarDiasIso(hojeLuandaIso(), Number(plano.duracao_dias));

      const inserted = await sql`
        insert into public.alunos (
          ginasio_id, codigo_qr, nome, whatsapp, foto_url, plano_id, data_vencimento
        )
        values (
          ${user.ginasio_id}, ${codigoQr}, ${nome}, ${whatsappNorm}, ${fotoUrl}, ${plano.id}, ${dataVencimento}::date
        )
        returning *
      `;

      const aluno = mapAluno(inserted[0]);
      let whatsappEnviado = false;
      let aviso: string | undefined;

      if (enviarQrWhatsapp) {
        try {
          await dispararWhatsapp({
            ginasioId: user.ginasio_id,
            tipo: "cartao_qr",
            alunoId: aluno.id,
          });
          whatsappEnviado = true;
        } catch (err) {
          aviso = `Aluno cadastrado, mas o envio no WhatsApp falhou: ${err instanceof Error ? err.message : "erro"}`;
        }
      }

      return sendJson(res, 201, { aluno, whatsappEnviado, aviso });
    }

    // 6. Registar check-in na portaria (RPC atómica no Neon)
    if (pathname === "/api/checkins" && method === "POST") {
      const user = await requireGymUser(req);
      const body = await readJsonBody(req);

      const alunoId = String(body.alunoId ?? "");
      if (!UUID_RE.test(alunoId)) {
        throw new HttpError(400, "Aluno inválido.");
      }

      const forcarExcecao = Boolean(body.forcarExcecao);
      const motivoExcecao =
        typeof body.motivoExcecao === "string" && body.motivoExcecao.trim()
          ? body.motivoExcecao.trim().slice(0, 300)
          : null;

      const sql = getSql();
      const rows = await sql`
        select public.registrar_checkin(
          ${user.ginasio_id}::uuid,
          ${user.id}::uuid,
          ${alunoId}::uuid,
          ${forcarExcecao}::boolean,
          ${motivoExcecao}::text
        ) as res
      `;

      const resObj = (rows[0]?.res ?? {}) as {
        resultado?: Checkin["resultado"];
        dias_atraso?: number;
        data_vencimento?: string;
      };

      return sendJson(res, 200, {
        resultado: resObj.resultado ?? "bloqueado_vencido",
        diasAtraso: Number(resObj.dias_atraso ?? 0),
        dataVencimento: normalizarDataIso(resObj.data_vencimento),
      });
    }

    // 7. Registar pagamento e renovar mensalidade (RPC atómica no Neon)
    if (pathname === "/api/pagamentos" && method === "POST") {
      const user = await requireGymUser(req);
      const body = await readJsonBody(req);

      const alunoId = String(body.alunoId ?? "");
      const planoId = String(body.planoId ?? "");
      const metodo = String(body.metodo ?? "") as PaymentMethod;

      if (!UUID_RE.test(alunoId) || !UUID_RE.test(planoId)) {
        throw new HttpError(400, "Aluno ou plano inválido.");
      }
      if (!VALID_METHODS.has(metodo)) {
        throw new HttpError(400, "Forma de pagamento inválida.");
      }

      let comprovativoUrl: string | null = null;
      try {
        comprovativoUrl = validateDataUrl(
          typeof body.comprovativoDataUrl === "string" ? body.comprovativoDataUrl : null,
          ALLOWED_RECEIPT_MIMES,
          1.5 * 1024 * 1024,
        );
      } catch (err) {
        throw new HttpError(400, err instanceof Error ? err.message : "Comprovativo inválido.");
      }

      const sql = getSql();
      const rows = await sql`
        select public.registrar_pagamento_e_renovar(
          ${user.ginasio_id}::uuid,
          ${user.id}::uuid,
          ${alunoId}::uuid,
          ${planoId}::uuid,
          ${metodo}::text,
          ${comprovativoUrl}::text
        ) as novo_vencimento
      `;

      return sendJson(res, 200, {
        novoVencimento: normalizarDataIso(rows[0]?.novo_vencimento),
      });
    }

    // 8. Atualizar configurações do ginásio (apenas dono ou superadmin)
    if (pathname === "/api/ginasio/config" && method === "PATCH") {
      const user = await requireGymUser(req);
      if (user.role !== "dono" && user.role !== "superadmin") {
        throw new HttpError(403, "Apenas o dono do ginásio pode alterar configurações.");
      }

      const body = await readJsonBody(req);
      const dadosPagamento =
        typeof body.dados_pagamento === "string" && body.dados_pagamento.trim()
          ? body.dados_pagamento.trim().slice(0, 400)
          : null;
      const tolerancia = Number(body.tolerancia_dias ?? 0);

      if (!Number.isInteger(tolerancia) || tolerancia < 0 || tolerancia > 15) {
        throw new HttpError(400, "Tolerância deve ser um número inteiro entre 0 e 15 dias.");
      }

      let whatsappDono: string | null = null;
      if (typeof body.whatsapp_dono === "string" && body.whatsapp_dono.trim()) {
        const normalizado = normalizarWhatsappAngola(body.whatsapp_dono);
        if (!normalizado) {
          throw new HttpError(400, "WhatsApp do dono inválido. Use 9 dígitos (ex: 923 456 789).");
        }
        if (isPlaceholderWhatsapp(normalizado)) {
          throw new HttpError(
            400,
            "Informe o WhatsApp real do dono (não use números de exemplo como 923 000 000).",
          );
        }
        whatsappDono = normalizado;
      }

      const sql = getSql();
      let updated: Record<string, unknown>[];

      if (user.role === "superadmin" && "evolution_instance" in body) {
        const rawInstance = typeof body.evolution_instance === "string" ? body.evolution_instance.trim() : "";
        const evolutionInstance = rawInstance ? rawInstance.slice(0, 80) : null;
        if (evolutionInstance && !/^[a-zA-Z0-9_-]{3,80}$/.test(evolutionInstance)) {
          throw new HttpError(
            400,
            "Nome da instância inválido. Use 3 a 80 caracteres (letras, números, hífen ou underscore).",
          );
        }

        if (evolutionInstance) {
          const conflict = await sql`
            select id from public.ginasios
            where id <> ${user.ginasio_id}
              and lower(evolution_instance) = lower(${evolutionInstance})
            limit 1
          `;
          if (conflict.length > 0) {
            throw new HttpError(409, "Esta instância WhatsApp já está associada a outro ginásio.");
          }
        }

        updated = await sql`
          update public.ginasios
          set dados_pagamento = ${dadosPagamento},
              evolution_instance = ${evolutionInstance},
              tolerancia_dias = ${tolerancia},
              whatsapp_dono = coalesce(${whatsappDono}, whatsapp_dono)
          where id = ${user.ginasio_id} and status_saas = 'ativo'
          returning *
        `;
      } else {
        updated = await sql`
          update public.ginasios
          set dados_pagamento = ${dadosPagamento},
              tolerancia_dias = ${tolerancia},
              whatsapp_dono = coalesce(${whatsappDono}, whatsapp_dono)
          where id = ${user.ginasio_id} and status_saas = 'ativo'
          returning *
        `;
      }

      if (!updated[0]) {
        throw new HttpError(403, "Ginásio bloqueado ou não encontrado.");
      }

      return sendJson(res, 200, { ginasio: mapGinasio(updated[0]) });
    }

    // 9. Gestão visual da instância WhatsApp do ginásio (dono ou superadmin)
    if (pathname === "/api/whatsapp/instance" && method === "GET") {
      const user = await requireGymUser(req);
      const status = await obterEstadoInstanciaWhatsapp(user.ginasio_id);
      return sendJson(res, 200, status);
    }

    if (pathname === "/api/whatsapp/instance/connect" && method === "POST") {
      const user = await requireGymUser(req);
      if (user.role !== "dono" && user.role !== "superadmin") {
        throw new HttpError(403, "Apenas o dono pode ligar o WhatsApp do ginásio.");
      }
      const result = await conectarInstanciaWhatsapp(user.ginasio_id);
      return sendJson(res, 200, result);
    }

    if (pathname === "/api/whatsapp/instance/logout" && method === "POST") {
      const user = await requireGymUser(req);
      if (user.role !== "dono" && user.role !== "superadmin") {
        throw new HttpError(403, "Apenas o dono pode desligar o WhatsApp do ginásio.");
      }
      const result = await desconectarInstanciaWhatsapp(user.ginasio_id);
      return sendJson(res, 200, result);
    }

    // 10. Enviar mensagem WhatsApp (Evolution API)
    if (pathname === "/api/whatsapp" && method === "POST") {
      const user = await requireGymUser(req);
      const body = await readJsonBody(req);
      const tipo = String(body.tipo ?? "");

      if (tipo !== "cartao_qr" && tipo !== "cobranca_manual" && tipo !== "teste") {
        throw new HttpError(400, "Tipo de envio WhatsApp inválido.");
      }

      const alunoId = typeof body.aluno_id === "string" ? body.aluno_id : undefined;
      if (alunoId && !UUID_RE.test(alunoId)) {
        throw new HttpError(400, "aluno_id inválido.");
      }

      const result = await dispararWhatsapp({
        ginasioId: user.ginasio_id,
        tipo,
        alunoId,
        mensagemCustom: typeof body.mensagem_custom === "string" ? body.mensagem_custom : undefined,
      });

      return sendJson(res, 200, result);
    }

    // 11. Painel Superadmin (gestão global do SaaS — exclusivo role='superadmin')
    if (pathname === "/api/admin/overview" && method === "GET") {
      await requireSuperAdmin(req);
      const overview = await obterOverviewSuperAdmin();
      return sendJson(res, 200, overview);
    }

    if (pathname === "/api/admin/ginasios" && method === "POST") {
      await requireSuperAdmin(req);
      const body = await readJsonBody(req);
      const created = await criarGinasioComDono(body);
      return sendJson(res, 201, created);
    }

    const adminGymMatch = pathname.match(
      /^\/api\/admin\/ginasios\/([0-9a-f-]{36})(?:\/(usuarios|reset-password))?$/i,
    );
    if (adminGymMatch) {
      await requireSuperAdmin(req);
      const [, gymId, subAction] = adminGymMatch;
      if (!UUID_RE.test(gymId)) {
        throw new HttpError(400, "ID de ginásio inválido.");
      }

      if (!subAction && method === "PATCH") {
        const body = await readJsonBody(req);
        const ginasio = await atualizarGinasioSuperAdmin(gymId, body);
        return sendJson(res, 200, { ginasio });
      }

      if (subAction === "usuarios" && method === "GET") {
        const usuarios = await listarUsuariosGinasio(gymId);
        return sendJson(res, 200, { usuarios });
      }

      if (subAction === "usuarios" && method === "POST") {
        const body = await readJsonBody(req);
        const created = await criarUsuarioGinasio(gymId, body);
        return sendJson(res, 201, created);
      }

      if (subAction === "reset-password" && method === "POST") {
        const body = await readJsonBody(req);
        const credenciais = await redefinirSenhaUsuario(gymId, body);
        return sendJson(res, 200, { credenciais });
      }
    }

    if (pathname === "/api/admin/automacao" && method === "POST") {
      await requireSuperAdmin(req);
      const body = await readJsonBody(req);
      const acao = String(body.acao ?? "") as AcaoAutomacao;
      if (!VALID_ACOES.has(acao)) {
        throw new HttpError(400, "Ação de automação inválida.");
      }
      const resumo = await executarAutomacaoDiaria(acao, Boolean(body.skipDelay));
      return sendJson(res, 200, resumo);
    }

    // 5b. Editar ou desativar aluno do próprio ginásio
    const alunoMatch = pathname.match(/^\/api\/alunos\/([0-9a-f-]{36})$/i);
    if (alunoMatch && method === "PATCH") {
      const user = await requireGymUser(req);
      const alunoId = alunoMatch[1];
      if (!UUID_RE.test(alunoId)) {
        throw new HttpError(400, "ID de aluno inválido.");
      }
      const body = await readJsonBody(req);
      const aluno = await atualizarAlunoGinasio(user.ginasio_id, alunoId, user.role, body);
      return sendJson(res, 200, { aluno });
    }

    // 8b. Gestão de planos do ginásio (dono ou superadmin)
    if (pathname === "/api/planos" && method === "POST") {
      const user = await requireGymUser(req);
      if (user.role !== "dono" && user.role !== "superadmin") {
        throw new HttpError(403, "Apenas o dono do ginásio pode criar planos.");
      }
      const body = await readJsonBody(req);
      const plano = await criarPlanoGinasio(user.ginasio_id, body);
      return sendJson(res, 201, { plano });
    }

    const planoMatch = pathname.match(/^\/api\/planos\/([0-9a-f-]{36})$/i);
    if (planoMatch && method === "PATCH") {
      const user = await requireGymUser(req);
      if (user.role !== "dono" && user.role !== "superadmin") {
        throw new HttpError(403, "Apenas o dono do ginásio pode alterar planos.");
      }
      const planoId = planoMatch[1];
      if (!UUID_RE.test(planoId)) {
        throw new HttpError(400, "ID de plano inválido.");
      }
      const body = await readJsonBody(req);
      const plano = await atualizarPlanoGinasio(user.ginasio_id, planoId, body);
      return sendJson(res, 200, { plano });
    }

    // 8c. Gestão de recepcionistas pelo dono (dono ou superadmin)
    if (pathname === "/api/equipa" && method === "GET") {
      const user = await requireGymUser(req);
      if (user.role !== "dono" && user.role !== "superadmin") {
        throw new HttpError(403, "Apenas o dono do ginásio pode gerir a equipa.");
      }
      const usuarios = await listarEquipaGinasio(user.ginasio_id);
      return sendJson(res, 200, { usuarios });
    }

    if (pathname === "/api/equipa" && method === "POST") {
      const user = await requireGymUser(req);
      if (user.role !== "dono" && user.role !== "superadmin") {
        throw new HttpError(403, "Apenas o dono do ginásio pode criar recepcionistas.");
      }
      const body = await readJsonBody(req);
      const created = await criarRecepcionistaGinasio(user.ginasio_id, body);
      return sendJson(res, 201, created);
    }

    const equipaMatch = pathname.match(/^\/api\/equipa\/([0-9a-f-]{36})(?:\/(reset-password))?$/i);
    if (equipaMatch) {
      const user = await requireGymUser(req);
      if (user.role !== "dono" && user.role !== "superadmin") {
        throw new HttpError(403, "Apenas o dono do ginásio pode gerir a equipa.");
      }
      const [, usuarioId, subAction] = equipaMatch;
      if (!UUID_RE.test(usuarioId)) {
        throw new HttpError(400, "ID de utilizador inválido.");
      }

      if (!subAction && method === "PATCH") {
        const body = await readJsonBody(req);
        if (typeof body.ativo !== "boolean") {
          throw new HttpError(400, "Campo 'ativo' (boolean) obrigatório.");
        }
        const usuario = await alterarEstadoRecepcionista(user.ginasio_id, user.id, usuarioId, body.ativo);
        return sendJson(res, 200, { usuario });
      }

      if (subAction === "reset-password" && method === "POST") {
        const credenciais = await redefinirSenhaRecepcionista(user.ginasio_id, usuarioId);
        return sendJson(res, 200, { credenciais });
      }
    }

    // 12. Automação diária (Vercel Cron GET ou n8n POST via CRON_SECRET)
    if (pathname === "/api/automacao-diaria" && (method === "POST" || method === "GET")) {
      if (!verifyCronSecret(req)) {
        throw new HttpError(401, "Não autorizado.");
      }

      const acaoParam = (fullUrl.searchParams.get("acao") || "cobrancas") as AcaoAutomacao;
      if (!VALID_ACOES.has(acaoParam)) {
        throw new HttpError(400, "Ação de automação inválida.");
      }

      const skipDelay = fullUrl.searchParams.get("teste") === "1";
      const resumo = await executarAutomacaoDiaria(acaoParam, skipDelay);
      return sendJson(res, 200, resumo);
    }

    return sendJson(res, 404, { error: "Rota API não encontrada." });
  } catch (err) {
    if (err instanceof HttpError || err instanceof SuperAdminError || err instanceof GymManagementError) {
      return sendJson(res, err.status, { error: err.message });
    }
    const message = err instanceof Error ? err.message : "Erro interno no servidor.";
    const status = message.includes("Ginásio") || message.includes("permissão") ? 403 : 500;
    if (status >= 500) {
      captureServerException(err, { requestId, method, path: pathname, status });
    }
    return sendJson(res, status, { error: message });
  }
}
