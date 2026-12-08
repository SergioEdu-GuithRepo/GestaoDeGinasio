import type {
  Aluno,
  Checkin,
  CheckinResult,
  Ginasio,
  Pagamento,
  PaymentMethod,
  Perfil,
  Plano,
  SaasStatus,
  UserRole,
} from "../types/database";
import { networkLoadingBus } from "./loadingBus";

export interface WorkspaceBootstrap {
  perfil: Perfil;
  ginasio: Ginasio | null;
  planos: Plano[];
  alunos: Aluno[];
  checkins: Checkin[];
  pagamentos: Pagamento[];
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  networkLoadingBus.start();
  try {
    const res = await fetch(path, {
      credentials: "same-origin",
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });

    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      const errMsg =
        parsed && typeof parsed === "object" && "error" in parsed && typeof parsed.error === "string"
          ? parsed.error
          : `Erro HTTP ${res.status}`;
      throw new ApiError(res.status, errMsg);
    }

    return parsed as T;
  } finally {
    networkLoadingBus.end();
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Falha ao ler ficheiro."));
    };
    reader.onerror = () => reject(new Error("Falha ao ler ficheiro."));
    reader.readAsDataURL(file);
  });
}

export function apiHealth(): Promise<{ ok: boolean; neonConfigured: boolean }> {
  return apiRequest("/api/health");
}

export function apiBootstrap(): Promise<WorkspaceBootstrap> {
  return apiRequest("/api/bootstrap");
}

export function apiLogin(email: string, password: string): Promise<WorkspaceBootstrap> {
  return apiRequest("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function apiLogout(): Promise<{ ok: boolean }> {
  return apiRequest("/api/auth/logout", { method: "POST" });
}

export function apiCriarAluno(payload: {
  nome: string;
  whatsapp: string;
  planoId: string;
  fotoDataUrl: string | null;
  enviarQrWhatsapp: boolean;
}): Promise<{ aluno: Aluno; whatsappEnviado: boolean; aviso?: string }> {
  return apiRequest("/api/alunos", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function apiRealizarCheckin(payload: {
  alunoId: string;
  forcarExcecao: boolean;
  motivoExcecao?: string;
}): Promise<{ resultado: CheckinResult; diasAtraso: number; dataVencimento: string }> {
  return apiRequest("/api/checkins", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function apiRegistrarPagamento(payload: {
  alunoId: string;
  planoId: string;
  metodo: PaymentMethod;
  comprovativoDataUrl: string | null;
}): Promise<{ novoVencimento: string }> {
  return apiRequest("/api/pagamentos", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function apiAtualizarConfig(
  dados: Pick<Ginasio, "dados_pagamento" | "evolution_instance" | "tolerancia_dias"> & {
    whatsapp_dono?: string;
  },
): Promise<{ ginasio: Ginasio }> {
  return apiRequest("/api/ginasio/config", {
    method: "PATCH",
    body: JSON.stringify(dados),
  });
}

export function apiEnviarWhatsapp(
  tipo: "cartao_qr" | "cobranca_manual" | "teste",
  alunoId?: string,
): Promise<{ ok: boolean; instance: string; destino: string }> {
  return apiRequest("/api/whatsapp", {
    method: "POST",
    body: JSON.stringify({ tipo, aluno_id: alunoId }),
  });
}

type WhatsappConnectionState = "open" | "connecting" | "close" | "not_found" | "unconfigured";

export interface WhatsappInstanceStatusResponse {
  evolutionConfigured: boolean;
  instanceName: string | null;
  state: WhatsappConnectionState;
  usesDefault: boolean;
}

export interface WhatsappConnectResponse {
  instanceName: string;
  state: WhatsappConnectionState;
  qrBase64: string | null;
  pairingCode: string | null;
}

export function apiWhatsappInstanceStatus(): Promise<WhatsappInstanceStatusResponse> {
  return apiRequest("/api/whatsapp/instance");
}

export function apiWhatsappInstanceConnect(): Promise<WhatsappConnectResponse> {
  return apiRequest("/api/whatsapp/instance/connect", { method: "POST" });
}

export function apiWhatsappInstanceLogout(): Promise<{ ok: boolean }> {
  return apiRequest("/api/whatsapp/instance/logout", { method: "POST" });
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

interface SuperAdminResumo {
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

export type AcaoAutomacaoClient = "cobrancas" | "resgate_sumidos" | "fecho_noturno" | "controle_saas";

export interface AutomacaoResumoResponse {
  ok: boolean;
  acao: AcaoAutomacaoClient;
  hoje: string;
  enviados: number;
  erros: number;
  bloqueados: number;
}

export function apiAdminOverview(): Promise<SuperAdminOverview> {
  return apiRequest("/api/admin/overview");
}

export function apiAdminCriarGinasio(payload: {
  nome: string;
  cidade_bairro?: string;
  whatsapp_dono: string;
  valor_saas_kz: number;
  dias_iniciais: number;
  dono_nome: string;
  dono_email: string;
  dono_password?: string;
}): Promise<{ ginasio: SuperAdminGymItem; credenciais: CredenciaisGeradas }> {
  return apiRequest("/api/admin/ginasios", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function apiAdminAtualizarGinasio(
  ginasioId: string,
  payload: {
    status_saas?: SaasStatus;
    renovar_dias?: number;
    valor_saas_kz?: number;
    vencimento_saas?: string;
    evolution_instance?: string | null;
  },
): Promise<{ ginasio: SuperAdminGymItem }> {
  return apiRequest(`/api/admin/ginasios/${encodeURIComponent(ginasioId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function apiAdminListarUsuarios(ginasioId: string): Promise<{ usuarios: SuperAdminUserItem[] }> {
  return apiRequest(`/api/admin/ginasios/${encodeURIComponent(ginasioId)}/usuarios`);
}

export function apiAdminCriarUsuario(
  ginasioId: string,
  payload: { nome: string; email: string; role: "dono" | "recepcionista"; password?: string },
): Promise<{ usuario: SuperAdminUserItem; credenciais: CredenciaisGeradas }> {
  return apiRequest(`/api/admin/ginasios/${encodeURIComponent(ginasioId)}/usuarios`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function apiAdminResetPassword(
  ginasioId: string,
  payload?: { usuario_id?: string; password?: string },
): Promise<{ credenciais: CredenciaisGeradas }> {
  return apiRequest(`/api/admin/ginasios/${encodeURIComponent(ginasioId)}/reset-password`, {
    method: "POST",
    body: JSON.stringify(payload ?? {}),
  });
}

export function apiAdminExecutarAutomacao(
  acao: AcaoAutomacaoClient,
  skipDelay = true,
): Promise<AutomacaoResumoResponse> {
  return apiRequest("/api/admin/automacao", {
    method: "POST",
    body: JSON.stringify({ acao, skipDelay }),
  });
}

export function apiAlterarPropriaSenha(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: true }> {
  return apiRequest("/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function apiAtualizarAluno(
  alunoId: string,
  payload: {
    nome?: string;
    whatsapp?: string;
    planoId?: string | null;
    fotoDataUrl?: string | null;
    ativo?: boolean;
  },
): Promise<{ aluno: Aluno }> {
  return apiRequest(`/api/alunos/${encodeURIComponent(alunoId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function apiCriarPlano(payload: {
  nome: string;
  valor_kz: number;
  duracao_dias: number;
}): Promise<{ plano: Plano }> {
  return apiRequest("/api/planos", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function apiAtualizarPlano(
  planoId: string,
  payload: {
    nome?: string;
    valor_kz?: number;
    duracao_dias?: number;
    ativo?: boolean;
  },
): Promise<{ plano: Plano }> {
  return apiRequest(`/api/planos/${encodeURIComponent(planoId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function apiListarEquipa(): Promise<{ usuarios: SuperAdminUserItem[] }> {
  return apiRequest("/api/equipa");
}

export function apiCriarRecepcionista(payload: {
  nome: string;
  email: string;
  password?: string;
}): Promise<{ usuario: SuperAdminUserItem; credenciais: CredenciaisGeradas }> {
  return apiRequest("/api/equipa", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function apiAlterarEstadoRecepcionista(
  usuarioId: string,
  ativo: boolean,
): Promise<{ usuario: SuperAdminUserItem }> {
  return apiRequest(`/api/equipa/${encodeURIComponent(usuarioId)}`, {
    method: "PATCH",
    body: JSON.stringify({ ativo }),
  });
}

export function apiResetSenhaRecepcionista(usuarioId: string): Promise<{ credenciais: CredenciaisGeradas }> {
  return apiRequest(`/api/equipa/${encodeURIComponent(usuarioId)}/reset-password`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}
