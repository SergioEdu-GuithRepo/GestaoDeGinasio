import type { Aluno, Checkin, Ginasio, Pagamento, Perfil, Plano } from "../types/database";
import { adicionarDiasIso, hojeLuandaIso } from "./angola";

export interface DemoData {
  ginasio: Ginasio;
  perfil: Perfil;
  planos: Plano[];
  alunos: Aluno[];
  checkins: Checkin[];
  pagamentos: Pagamento[];
}

export function criarDadosDemo(): DemoData {
  const hoje = hojeLuandaIso();
  const ginasioId = "demo-gym-luanda";

  const ginasio: Ginasio = {
    id: ginasioId,
    nome: "Ginásio Força Luanda (Demo)",
    cidade_bairro: "Luanda — Kilamba",
    whatsapp_dono: "244923000000",
    dados_pagamento: "MCX Express: 923 000 000 | IBAN BAI: AO06 0040 0000 0000 0000 0000 0",
    evolution_instance: "acessogym-teste",
    tolerancia_dias: 0,
    valor_saas_kz: 25000,
    vencimento_saas: adicionarDiasIso(hoje, 24),
    status_saas: "ativo",
  };

  const perfil: Perfil = {
    user_id: "demo-user",
    ginasio_id: ginasioId,
    nome: "Dono (Modo Demo)",
    role: "dono",
  };

  const planos: Plano[] = [
    {
      id: "plano-mensal",
      ginasio_id: ginasioId,
      nome: "Mensal Musculação",
      valor_kz: 15000,
      duracao_dias: 30,
      ativo: true,
    },
    {
      id: "plano-trimestral",
      ginasio_id: ginasioId,
      nome: "Trimestral VIP",
      valor_kz: 40000,
      duracao_dias: 90,
      ativo: true,
    },
    {
      id: "plano-diaria",
      ginasio_id: ginasioId,
      nome: "Diária Avulsa",
      valor_kz: 2000,
      duracao_dias: 1,
      ativo: true,
    },
  ];

  const alunos: Aluno[] = [
    {
      id: "aluno-1",
      ginasio_id: ginasioId,
      codigo_qr: "FOR-A1029B",
      nome: "Carlos Manuel",
      whatsapp: "244923111222",
      foto_url: null,
      plano_id: "plano-mensal",
      data_vencimento: adicionarDiasIso(hoje, 16),
      ultimo_checkin: new Date(Date.now() - 20 * 3600 * 1000).toISOString(),
      ativo: true,
      created_at: new Date().toISOString(),
    },
    {
      id: "aluno-2",
      ginasio_id: ginasioId,
      codigo_qr: "FOR-B4401K",
      nome: "Ana Paula Neto",
      whatsapp: "244924555666",
      foto_url: null,
      plano_id: "plano-mensal",
      data_vencimento: adicionarDiasIso(hoje, 2),
      ultimo_checkin: new Date(Date.now() - 13 * 86400 * 1000).toISOString(),
      ativo: true,
      created_at: new Date().toISOString(),
    },
    {
      id: "aluno-3",
      ginasio_id: ginasioId,
      codigo_qr: "FOR-C8892P",
      nome: "Pedro Domingos",
      whatsapp: "244912777888",
      foto_url: null,
      plano_id: "plano-trimestral",
      data_vencimento: adicionarDiasIso(hoje, -4),
      ultimo_checkin: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
      ativo: true,
      created_at: new Date().toISOString(),
    },
    {
      id: "aluno-4",
      ginasio_id: ginasioId,
      codigo_qr: "FOR-D9013M",
      nome: "Jéssica Baptista",
      whatsapp: "244941333444",
      foto_url: null,
      plano_id: "plano-mensal",
      data_vencimento: adicionarDiasIso(hoje, -1),
      ultimo_checkin: new Date(Date.now() - 2 * 86400 * 1000).toISOString(),
      ativo: true,
      created_at: new Date().toISOString(),
    },
  ];

  const checkins: Checkin[] = [
    {
      id: "chk-1",
      ginasio_id: ginasioId,
      aluno_id: "aluno-1",
      registrado_por: "demo-user",
      registrado_por_nome: "Recepção Manhã",
      resultado: "liberado",
      motivo_excecao: null,
      created_at: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      aluno: { nome: "Carlos Manuel", codigo_qr: "FOR-A1029B", foto_url: null },
    },
    {
      id: "chk-2",
      ginasio_id: ginasioId,
      aluno_id: "aluno-3",
      registrado_por: "demo-user",
      registrado_por_nome: "Recepção Manhã",
      resultado: "bloqueado_vencido",
      motivo_excecao: null,
      created_at: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
      aluno: { nome: "Pedro Domingos", codigo_qr: "FOR-C8892P", foto_url: null },
    },
  ];

  const pagamentos: Pagamento[] = [
    {
      id: "pag-1",
      ginasio_id: ginasioId,
      aluno_id: "aluno-1",
      plano_id: "plano-mensal",
      valor_kz: 15000,
      metodo: "express",
      comprovativo_url: null,
      registrado_por: "demo-user",
      registrado_por_nome: "Recepção Manhã",
      created_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
      aluno: { nome: "Carlos Manuel", codigo_qr: "FOR-A1029B" },
      plano: { nome: "Mensal Musculação" },
    },
    {
      id: "pag-2",
      ginasio_id: ginasioId,
      aluno_id: "aluno-2",
      plano_id: "plano-mensal",
      valor_kz: 15000,
      metodo: "dinheiro",
      comprovativo_url: null,
      registrado_por: "demo-user",
      registrado_por_nome: "Recepção Manhã",
      created_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      aluno: { nome: "Ana Paula Neto", codigo_qr: "FOR-B4401K" },
      plano: { nome: "Mensal Musculação" },
    },
  ];

  return { ginasio, perfil, planos, alunos, checkins, pagamentos };
}
