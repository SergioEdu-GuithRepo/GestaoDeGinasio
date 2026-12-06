export type UserRole = "superadmin" | "dono" | "recepcionista";
export type SaasStatus = "ativo" | "bloqueado";
export type PaymentMethod = "dinheiro" | "tpa" | "transferencia" | "express";
export type CheckinResult = "liberado" | "bloqueado_vencido" | "liberado_excecao";

export interface Ginasio {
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
}

export interface Perfil {
  user_id: string;
  ginasio_id: string | null;
  nome: string;
  role: UserRole;
}

export interface Plano {
  id: string;
  ginasio_id: string;
  nome: string;
  valor_kz: number;
  duracao_dias: number;
  ativo: boolean;
}

export interface Aluno {
  id: string;
  ginasio_id: string;
  codigo_qr: string;
  nome: string;
  whatsapp: string;
  foto_url: string | null;
  plano_id: string | null;
  data_vencimento: string; // YYYY-MM-DD
  ultimo_checkin: string | null; // ISO timestamptz
  ativo: boolean;
  created_at: string;
}

export interface Checkin {
  id: string;
  ginasio_id: string;
  aluno_id: string;
  registrado_por: string | null;
  registrado_por_nome: string | null;
  resultado: CheckinResult;
  motivo_excecao: string | null;
  created_at: string;
  aluno?: Pick<Aluno, "nome" | "codigo_qr" | "foto_url">;
}

export interface Pagamento {
  id: string;
  ginasio_id: string;
  aluno_id: string;
  plano_id: string | null;
  valor_kz: number;
  metodo: PaymentMethod;
  comprovativo_url: string | null;
  registrado_por: string | null;
  registrado_por_nome: string | null;
  created_at: string;
  aluno?: Pick<Aluno, "nome" | "codigo_qr">;
  plano?: Pick<Plano, "nome">;
}
