import { formatarDataPt, normalizarWhatsappAngola } from "../src/lib/angola.js";
import { getSql, normalizarDataIso } from "./db.js";

export type EvolutionConnectionState = "open" | "connecting" | "close" | "not_found" | "unconfigured";

export interface WhatsappEnvioInput {
  ginasioId: string;
  tipo: "cartao_qr" | "cobranca_manual" | "teste";
  alunoId?: string;
  mensagemCustom?: string;
}

export interface WhatsappInstanceStatus {
  evolutionConfigured: boolean;
  instanceName: string | null;
  state: EvolutionConnectionState;
  usesDefault: boolean;
}

export interface WhatsappConnectResult {
  instanceName: string;
  state: EvolutionConnectionState;
  qrBase64: string | null;
  pairingCode: string | null;
}

function getEvolutionConfig() {
  const url = process.env.EVOLUTION_URL?.trim().replace(/\/$/, "") || "";
  const apiKey = process.env.EVOLUTION_API_KEY?.trim() || "";
  const defaultInstance = process.env.EVOLUTION_DEFAULT_INSTANCE?.trim() || "";
  return { url, apiKey, defaultInstance, configured: Boolean(url && apiKey) };
}

export function gerarNomeInstanciaGinasio(nomeGinasio: string, ginasioId: string): string {
  const slug = nomeGinasio
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);

  const sufixo =
    ginasioId
      .replace(/[^a-z0-9]/gi, "")
      .toLowerCase()
      .slice(0, 6) || "000001";
  return `gym-${slug || "acesso"}-${sufixo}`;
}

export function normalizarEstadoEvolution(
  payload: unknown,
): Exclude<EvolutionConnectionState, "unconfigured" | "not_found"> {
  if (!payload || typeof payload !== "object") return "close";
  const obj = payload as Record<string, unknown>;
  const inst =
    obj.instance && typeof obj.instance === "object" ? (obj.instance as Record<string, unknown>) : null;
  const rawState = String(inst?.state ?? obj.state ?? "").toLowerCase();
  if (rawState === "open") return "open";
  if (rawState === "connecting") return "connecting";
  return "close";
}

export function extrairQrEvolution(payload: unknown): {
  qrBase64: string | null;
  pairingCode: string | null;
} {
  if (!payload || typeof payload !== "object") {
    return { qrBase64: null, pairingCode: null };
  }
  const obj = payload as Record<string, unknown>;
  const qrNested =
    obj.qrcode && typeof obj.qrcode === "object" ? (obj.qrcode as Record<string, unknown>) : null;

  const rawBase64 =
    typeof qrNested?.base64 === "string"
      ? qrNested.base64
      : typeof obj.base64 === "string"
        ? obj.base64
        : null;

  const qrBase64 = rawBase64
    ? rawBase64.startsWith("data:image/")
      ? rawBase64
      : `data:image/png;base64,${rawBase64}`
    : null;

  const rawPairing = qrNested?.pairingCode ?? obj.pairingCode;
  const pairingCode = typeof rawPairing === "string" && rawPairing.trim() ? rawPairing.trim() : null;

  return { qrBase64, pairingCode };
}

async function fetchEvolutionState(
  url: string,
  apiKey: string,
  instanceName: string,
): Promise<Exclude<EvolutionConnectionState, "unconfigured">> {
  const res = await fetch(`${url}/instance/connectionState/${encodeURIComponent(instanceName)}`, {
    method: "GET",
    headers: { apikey: apiKey },
  });

  if (res.status === 404) return "not_found";
  if (res.status === 401 || res.status === 403) {
    throw new Error("EVOLUTION_API_KEY rejeitada pela Evolution API. Verifique a chave no .env.");
  }
  if (!res.ok) return "close";

  const data = await res.json().catch(() => ({}));
  return normalizarEstadoEvolution(data);
}

export async function obterEstadoInstanciaWhatsapp(ginasioId: string): Promise<WhatsappInstanceStatus> {
  const evo = getEvolutionConfig();
  const sql = getSql();
  const rows = await sql`
    select evolution_instance from public.ginasios
    where id = ${ginasioId}
    limit 1
  `;

  const customInstance = String(rows[0]?.evolution_instance ?? "").trim();
  const instanceName = customInstance || evo.defaultInstance || null;
  const usesDefault = !customInstance && Boolean(evo.defaultInstance);

  if (!evo.configured) {
    return {
      evolutionConfigured: false,
      instanceName,
      state: "unconfigured",
      usesDefault,
    };
  }

  if (!instanceName) {
    return {
      evolutionConfigured: true,
      instanceName: null,
      state: "not_found",
      usesDefault: false,
    };
  }

  const state = await fetchEvolutionState(evo.url, evo.apiKey, instanceName);
  return {
    evolutionConfigured: true,
    instanceName,
    state,
    usesDefault,
  };
}

export async function conectarInstanciaWhatsapp(ginasioId: string): Promise<WhatsappConnectResult> {
  const evo = getEvolutionConfig();
  if (!evo.configured) {
    throw new Error("Configure EVOLUTION_URL e EVOLUTION_API_KEY nas variáveis de ambiente.");
  }

  const sql = getSql();
  const rows = await sql`
    select id, nome, evolution_instance, status_saas
    from public.ginasios
    where id = ${ginasioId}
    limit 1
  `;

  const gym = rows[0];
  if (!gym || gym.status_saas !== "ativo") {
    throw new Error("Ginásio bloqueado ou não encontrado.");
  }

  let instanceName = String(gym.evolution_instance ?? "").trim();
  if (!instanceName) {
    instanceName = gerarNomeInstanciaGinasio(String(gym.nome), String(gym.id));
    await sql`
      update public.ginasios
      set evolution_instance = ${instanceName}
      where id = ${gym.id}
    `;
  }

  const currentState = await fetchEvolutionState(evo.url, evo.apiKey, instanceName);
  if (currentState === "open") {
    return {
      instanceName,
      state: "open",
      qrBase64: null,
      pairingCode: null,
    };
  }

  if (currentState === "not_found") {
    const createRes = await fetch(`${evo.url}/instance/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: evo.apiKey },
      body: JSON.stringify({
        instanceName,
        integration: "WHATSAPP-BAILEYS",
        qrcode: true,
      }),
    });

    const createPayload = await createRes.json().catch(() => null);
    if (!createRes.ok) {
      throw new Error(
        `Falha ao criar instância na Evolution API (${createRes.status}): ${JSON.stringify(createPayload ?? "").slice(0, 220)}`,
      );
    }

    const { qrBase64, pairingCode } = extrairQrEvolution(createPayload);
    if (qrBase64 || pairingCode) {
      return { instanceName, state: "connecting", qrBase64, pairingCode };
    }
  }

  const connectRes = await fetch(`${evo.url}/instance/connect/${encodeURIComponent(instanceName)}`, {
    method: "GET",
    headers: { apikey: evo.apiKey },
  });

  const connectPayload = await connectRes.json().catch(() => null);
  if (!connectRes.ok) {
    throw new Error(
      `Falha ao gerar QR Code na Evolution API (${connectRes.status}): ${JSON.stringify(connectPayload ?? "").slice(0, 220)}`,
    );
  }

  const { qrBase64, pairingCode } = extrairQrEvolution(connectPayload);
  const stateAfter = qrBase64 ? "connecting" : normalizarEstadoEvolution(connectPayload);
  return { instanceName, state: stateAfter, qrBase64, pairingCode };
}

export async function desconectarInstanciaWhatsapp(ginasioId: string): Promise<{ ok: true }> {
  const evo = getEvolutionConfig();
  if (!evo.configured) {
    throw new Error("Configure EVOLUTION_URL e EVOLUTION_API_KEY nas variáveis de ambiente.");
  }

  const sql = getSql();
  const rows = await sql`
    select evolution_instance from public.ginasios
    where id = ${ginasioId}
    limit 1
  `;

  const instanceName = String(rows[0]?.evolution_instance ?? "").trim();
  if (!instanceName) {
    throw new Error("Este ginásio não tem instância exclusiva configurada.");
  }

  const res = await fetch(`${evo.url}/instance/logout/${encodeURIComponent(instanceName)}`, {
    method: "DELETE",
    headers: { apikey: evo.apiKey },
  });

  if (!res.ok && res.status !== 404) {
    const detail = (await res.text()).slice(0, 240);
    throw new Error(`Não foi possível desconectar a instância (${res.status}): ${detail}`);
  }

  return { ok: true };
}

export function isPlaceholderWhatsapp(raw: string): boolean {
  const normalized = normalizarWhatsappAngola(raw);
  if (!normalized) return false;
  return /^2449\d{2}(\d)\1{5}$/.test(normalized) || /^2449(\d)\1{7}$/.test(normalized);
}

export function montarMensagemTesteWhatsapp(nomeGinasio: string): string {
  return [
    `✅ WhatsApp do ${nomeGinasio} ligado com sucesso!`,
    "Os Cartões QR, lembretes de mensalidade e o Fecho Diário das 21h30 já estão ativos.",
  ].join("\n");
}

export async function enviarTextoEvolution(
  evolutionUrl: string,
  apiKey: string,
  instance: string,
  number: string,
  text: string,
): Promise<{ ok: boolean; detalhe?: string }> {
  const res = await fetch(`${evolutionUrl}/message/sendText/${encodeURIComponent(instance)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: apiKey },
    body: JSON.stringify({ number, text }),
  });

  if (!res.ok) {
    return { ok: false, detalhe: (await res.text()).slice(0, 500) };
  }
  return { ok: true };
}

export async function dispararWhatsapp(input: WhatsappEnvioInput): Promise<{
  ok: true;
  instance: string;
  destino: string;
}> {
  const evo = getEvolutionConfig();

  if (!evo.configured) {
    throw new Error("EVOLUTION_URL ou EVOLUTION_API_KEY não configurados nas variáveis de ambiente.");
  }

  const sql = getSql();
  const gymRows = await sql`
    select id, nome, whatsapp_dono, dados_pagamento, evolution_instance, status_saas
    from public.ginasios
    where id = ${input.ginasioId}
    limit 1
  `;

  const ginasio = gymRows[0];
  if (!ginasio || ginasio.status_saas !== "ativo") {
    throw new Error("Ginásio bloqueado ou não encontrado.");
  }

  const instanceName = String(ginasio.evolution_instance ?? "").trim() || evo.defaultInstance;
  if (!instanceName) {
    throw new Error("Nenhuma instância Evolution configurada para este ginásio nem instância padrão.");
  }

  if (input.tipo === "teste") {
    const numero = normalizarWhatsappAngola(String(ginasio.whatsapp_dono));
    if (!numero || isPlaceholderWhatsapp(numero)) {
      throw new Error("Configure primeiro o WhatsApp real do dono em Configurações do Ginásio.");
    }

    const envio = await enviarTextoEvolution(
      evo.url,
      evo.apiKey,
      instanceName,
      numero,
      montarMensagemTesteWhatsapp(String(ginasio.nome)),
    );
    if (!envio.ok) {
      throw new Error(`Erro na Evolution API: ${envio.detalhe ?? "falha desconhecida"}`);
    }
    return { ok: true, instance: instanceName, destino: numero };
  }

  if (!input.alunoId) {
    throw new Error("aluno_id é obrigatório.");
  }

  const alunoRows = await sql`
    select
      a.id, a.nome, a.whatsapp, a.codigo_qr, a.data_vencimento,
      p.nome as plano_nome, p.valor_kz as plano_valor_kz
    from public.alunos a
    left join public.planos p on p.id = a.plano_id
    where a.id = ${input.alunoId} and a.ginasio_id = ${ginasio.id}
    limit 1
  `;

  const aluno = alunoRows[0];
  if (!aluno) {
    throw new Error("Aluno não encontrado neste ginásio.");
  }

  const numeroDestino = normalizarWhatsappAngola(String(aluno.whatsapp));
  if (!numeroDestino) {
    throw new Error("Número de WhatsApp do aluno inválido.");
  }

  const vencFormatado = formatarDataPt(normalizarDataIso(aluno.data_vencimento));
  let ok = false;
  let detalhe: string | undefined;

  if (input.tipo === "cartao_qr") {
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=420x420&margin=16&data=${encodeURIComponent(String(aluno.codigo_qr))}`;
    const caption = [
      `🏋️ *${ginasio.nome}* — Cartão de Acesso`,
      ``,
      `Olá *${aluno.nome}*!`,
      `Guarde esta imagem para apresentar na recepção sempre que vier treinar.`,
      ``,
      `🔑 Código: *${aluno.codigo_qr}*`,
      `📅 Válido até: *${vencFormatado}*`,
    ].join("\n");

    const evoRes = await fetch(`${evo.url}/message/sendMedia/${encodeURIComponent(instanceName)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: evo.apiKey },
      body: JSON.stringify({
        number: numeroDestino,
        mediatype: "image",
        mimetype: "image/png",
        caption,
        media: qrUrl,
        fileName: `cartao-${aluno.codigo_qr}.png`,
      }),
    });

    ok = evoRes.ok;
    if (!ok) detalhe = (await evoRes.text()).slice(0, 500);
  } else {
    const valorTexto = aluno.plano_valor_kz
      ? `${Number(aluno.plano_valor_kz).toLocaleString("pt-PT")} Kz`
      : "o valor do seu plano";

    const texto =
      input.mensagemCustom?.trim() ||
      [
        `Olá *${aluno.nome}* 👋`,
        `Lembrete da sua mensalidade no *${ginasio.nome}* (${valorTexto}).`,
        `📅 Vencimento: *${vencFormatado}*`,
        ginasio.dados_pagamento ? `\n💳 Dados para pagamento:\n${ginasio.dados_pagamento}` : "",
        `\nRegularize na recepção ou envie o comprovativo aqui para manter o seu QR Code ativo.`,
      ]
        .filter(Boolean)
        .join("\n");

    const envio = await enviarTextoEvolution(evo.url, evo.apiKey, instanceName, numeroDestino, texto);
    ok = envio.ok;
    detalhe = envio.detalhe;
  }

  if (!ok) {
    const logTipo = input.tipo === "cartao_qr" ? "cartao_qr" : "cobranca_d1";
    await sql`
      insert into public.notificacoes_log (ginasio_id, aluno_id, tipo, status, detalhe)
      values (${ginasio.id}, ${aluno.id}, ${logTipo}, 'erro', ${detalhe ?? null})
    `;
    throw new Error(`Falha ao enviar via Evolution API: ${detalhe ?? "erro desconhecido"}`);
  }

  return { ok: true, instance: instanceName, destino: numeroDestino };
}
