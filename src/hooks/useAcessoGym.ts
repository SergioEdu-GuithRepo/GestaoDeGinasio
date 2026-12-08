import { useCallback, useEffect, useState } from "react";
import {
  adicionarDiasIso,
  calcularNovoVencimento,
  calcularStatusAluno,
  gerarCodigoQr,
  hojeLuandaIso,
  normalizarWhatsappAngola,
} from "../lib/angola";
import {
  ApiError,
  apiAlterarPropriaSenha,
  apiAtualizarAluno,
  apiAtualizarConfig,
  apiAtualizarPlano,
  apiBootstrap,
  apiCriarAluno,
  apiCriarPlano,
  apiEnviarWhatsapp,
  apiHealth,
  apiLogin,
  apiLogout,
  apiRealizarCheckin,
  apiRegistrarPagamento,
  apiWhatsappInstanceConnect,
  apiWhatsappInstanceLogout,
  apiWhatsappInstanceStatus,
  fileToDataUrl,
  type WhatsappConnectResponse,
  type WhatsappInstanceStatusResponse,
  type WorkspaceBootstrap,
} from "../lib/api";
import { comprimirFotoAluno } from "../lib/compressImage";
import { criarDadosDemo } from "../lib/demoStore";
import type {
  Aluno,
  Checkin,
  CheckinResult,
  Ginasio,
  Pagamento,
  PaymentMethod,
  Perfil,
  Plano,
} from "../types/database";

export interface NovoAlunoInput {
  nome: string;
  whatsapp: string;
  planoId: string;
  fotoFile: File | null;
  enviarQrWhatsapp: boolean;
}

export interface EditarAlunoInput {
  nome?: string;
  whatsapp?: string;
  planoId?: string | null;
  fotoFile?: File | null;
  removerFoto?: boolean;
  ativo?: boolean;
}

export interface RegistrarPagamentoInput {
  alunoId: string;
  planoId: string;
  metodo: PaymentMethod;
  comprovativoFile?: File | null;
}

export interface CheckinFeedback {
  aluno: Aluno;
  resultado: CheckinResult;
  diasAtraso: number;
  dataVencimento: string;
}

export function useAcessoGym() {
  const [loading, setLoading] = useState(true);
  const [backendConfigured, setBackendConfigured] = useState(false);
  const [modoDemo, setModoDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authenticated, setAuthenticated] = useState(false);

  const [ginasio, setGinasio] = useState<Ginasio | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [planos, setPlanos] = useState<Plano[]>([]);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [pagamentos, setPagamentos] = useState<Pagamento[]>([]);

  const aplicarDados = useCallback((data: WorkspaceBootstrap) => {
    setPerfil(data.perfil);
    setGinasio(data.ginasio);
    setPlanos(data.planos);
    setAlunos(data.alunos);
    setCheckins(data.checkins);
    setPagamentos(data.pagamentos);
    setAuthenticated(true);
    setError(null);
  }, []);

  const recarregar = useCallback(async () => {
    const data = await apiBootstrap();
    aplicarDados(data);
  }, [aplicarDados]);

  useEffect(() => {
    let active = true;

    async function inicializar() {
      try {
        const health = await apiHealth();
        if (!active) return;
        setBackendConfigured(Boolean(health.neonConfigured));

        if (!health.neonConfigured) {
          setLoading(false);
          return;
        }

        const data = await apiBootstrap();
        if (!active) return;
        aplicarDados(data);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          setAuthenticated(false);
        } else {
          // Preview estático sem backend /api ou Neon offline: permite Modo Demo
          setBackendConfigured(false);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void inicializar();
    return () => {
      active = false;
    };
  }, [aplicarDados]);

  const entrarDemo = useCallback(() => {
    const demo = criarDadosDemo();
    setModoDemo(true);
    aplicarDados(demo);
  }, [aplicarDados]);

  const entrar = useCallback(
    async (email: string, password: string) => {
      const data = await apiLogin(email, password);
      setModoDemo(false);
      aplicarDados(data);
    },
    [aplicarDados],
  );

  const sair = useCallback(async () => {
    if (!modoDemo && backendConfigured) {
      await apiLogout().catch(() => undefined);
    }
    setModoDemo(false);
    setAuthenticated(false);
    setGinasio(null);
    setPerfil(null);
    setPlanos([]);
    setAlunos([]);
    setCheckins([]);
    setPagamentos([]);
  }, [backendConfigured, modoDemo]);

  const criarAluno = useCallback(
    async (input: NovoAlunoInput): Promise<{ aluno: Aluno; whatsappEnviado: boolean; aviso?: string }> => {
      if (!ginasio) throw new Error("Ginásio não carregado.");

      const whatsappNorm = normalizarWhatsappAngola(input.whatsapp);
      if (!whatsappNorm) {
        throw new Error("Número de WhatsApp angolano inválido. Use 9 dígitos (ex: 923 000 000).");
      }

      const plano = planos.find((p) => p.id === input.planoId);
      if (!plano) throw new Error("Selecione um plano válido.");

      if (modoDemo) {
        let fotoUrl: string | null = null;
        if (input.fotoFile) {
          const compressed = await comprimirFotoAluno(input.fotoFile);
          fotoUrl = URL.createObjectURL(compressed);
        }

        const novo: Aluno = {
          id: `aluno-${Date.now()}`,
          ginasio_id: ginasio.id,
          codigo_qr: gerarCodigoQr(ginasio.nome),
          nome: input.nome.trim(),
          whatsapp: whatsappNorm,
          foto_url: fotoUrl,
          plano_id: plano.id,
          data_vencimento: adicionarDiasIso(hojeLuandaIso(), plano.duracao_dias),
          ultimo_checkin: null,
          ativo: true,
          created_at: new Date().toISOString(),
        };

        setAlunos((prev) => [...prev, novo].sort((a, b) => a.nome.localeCompare(b.nome)));
        return {
          aluno: novo,
          whatsappEnviado: false,
          aviso: "Modo Demo: ligue o Neon Postgres + Evolution API para disparar o Cartão QR no WhatsApp.",
        };
      }

      let fotoDataUrl: string | null = null;
      if (input.fotoFile) {
        const compressed = await comprimirFotoAluno(input.fotoFile);
        fotoDataUrl = await fileToDataUrl(compressed);
      }

      const res = await apiCriarAluno({
        nome: input.nome.trim(),
        whatsapp: whatsappNorm,
        planoId: plano.id,
        fotoDataUrl,
        enviarQrWhatsapp: input.enviarQrWhatsapp,
      });

      setAlunos((prev) => [...prev, res.aluno].sort((a, b) => a.nome.localeCompare(b.nome)));
      return res;
    },
    [ginasio, modoDemo, planos],
  );

  const realizarCheckin = useCallback(
    async (aluno: Aluno, forcarExcecao = false, motivoExcecao?: string): Promise<CheckinFeedback> => {
      if (!ginasio) throw new Error("Ginásio não carregado.");

      if (modoDemo) {
        const st = calcularStatusAluno(aluno.data_vencimento, hojeLuandaIso(), ginasio.tolerancia_dias);
        let resultado: CheckinResult = "liberado";
        if (!st.acessoLiberado) {
          if (forcarExcecao) {
            if (!motivoExcecao || motivoExcecao.trim().length < 3) {
              throw new Error("Informe o motivo da liberação manual.");
            }
            resultado = "liberado_excecao";
          } else {
            resultado = "bloqueado_vencido";
          }
        }

        const nowIso = new Date().toISOString();
        const novoCheckin: Checkin = {
          id: `chk-${Date.now()}`,
          ginasio_id: ginasio.id,
          aluno_id: aluno.id,
          registrado_por: perfil?.user_id ?? null,
          registrado_por_nome: perfil?.nome ?? "Recepção",
          resultado,
          motivo_excecao: resultado === "liberado_excecao" ? motivoExcecao!.trim() : null,
          created_at: nowIso,
          aluno: { nome: aluno.nome, codigo_qr: aluno.codigo_qr, foto_url: aluno.foto_url },
        };

        setCheckins((prev) => [novoCheckin, ...prev]);
        if (resultado !== "bloqueado_vencido") {
          setAlunos((prev) => prev.map((a) => (a.id === aluno.id ? { ...a, ultimo_checkin: nowIso } : a)));
        }

        return {
          aluno,
          resultado,
          diasAtraso: st.diasAtraso,
          dataVencimento: aluno.data_vencimento,
        };
      }

      const data = await apiRealizarCheckin({
        alunoId: aluno.id,
        forcarExcecao,
        motivoExcecao,
      });

      await recarregar();

      return {
        aluno,
        resultado: data.resultado,
        diasAtraso: data.diasAtraso,
        dataVencimento: data.dataVencimento || aluno.data_vencimento,
      };
    },
    [ginasio, modoDemo, perfil, recarregar],
  );

  const registrarPagamento = useCallback(
    async (input: RegistrarPagamentoInput): Promise<string> => {
      if (!ginasio) throw new Error("Ginásio não carregado.");
      const aluno = alunos.find((a) => a.id === input.alunoId);
      const plano = planos.find((p) => p.id === input.planoId);
      if (!aluno || !plano) throw new Error("Aluno ou plano inválido.");

      if (modoDemo) {
        const novoVenc = calcularNovoVencimento(aluno.data_vencimento, plano.duracao_dias);
        const novoPag: Pagamento = {
          id: `pag-${Date.now()}`,
          ginasio_id: ginasio.id,
          aluno_id: aluno.id,
          plano_id: plano.id,
          valor_kz: plano.valor_kz,
          metodo: input.metodo,
          comprovativo_url: null,
          registrado_por: perfil?.user_id ?? null,
          registrado_por_nome: perfil?.nome ?? "Recepção",
          created_at: new Date().toISOString(),
          aluno: { nome: aluno.nome, codigo_qr: aluno.codigo_qr },
          plano: { nome: plano.nome },
        };

        setPagamentos((prev) => [novoPag, ...prev]);
        setAlunos((prev) =>
          prev.map((a) => (a.id === aluno.id ? { ...a, data_vencimento: novoVenc, plano_id: plano.id } : a)),
        );
        return novoVenc;
      }

      let comprovativoDataUrl: string | null = null;
      if (input.comprovativoFile) {
        comprovativoDataUrl = await fileToDataUrl(input.comprovativoFile);
      }

      const { novoVencimento } = await apiRegistrarPagamento({
        alunoId: aluno.id,
        planoId: plano.id,
        metodo: input.metodo,
        comprovativoDataUrl,
      });

      await recarregar();
      return novoVencimento;
    },
    [alunos, ginasio, modoDemo, perfil, planos, recarregar],
  );

  const enviarWhatsapp = useCallback(
    async (tipo: "cartao_qr" | "cobranca_manual" | "teste", alunoId?: string) => {
      if (modoDemo) {
        throw new Error("Envio real de WhatsApp requer Neon + Evolution API configurados.");
      }
      return apiEnviarWhatsapp(tipo, alunoId);
    },
    [modoDemo],
  );

  const obterEstadoWhatsapp = useCallback(async (): Promise<WhatsappInstanceStatusResponse> => {
    if (modoDemo) {
      return {
        evolutionConfigured: false,
        instanceName: ginasio?.evolution_instance ?? "acessogym-teste",
        state: "unconfigured",
        usesDefault: false,
      };
    }
    return apiWhatsappInstanceStatus();
  }, [ginasio?.evolution_instance, modoDemo]);

  const conectarWhatsapp = useCallback(async (): Promise<WhatsappConnectResponse> => {
    if (modoDemo) {
      throw new Error("Para gerar o QR Code real do WhatsApp, entre com a sua conta ligada ao Neon.");
    }
    const res = await apiWhatsappInstanceConnect();
    setGinasio((prev) => (prev ? { ...prev, evolution_instance: res.instanceName } : prev));
    return res;
  }, [modoDemo]);

  const desconectarWhatsapp = useCallback(async () => {
    if (modoDemo) {
      throw new Error("Disponível apenas com conta real ligada ao Neon.");
    }
    return apiWhatsappInstanceLogout();
  }, [modoDemo]);

  const atualizarConfigGinasio = useCallback(
    async (
      dados: Pick<Ginasio, "dados_pagamento" | "evolution_instance" | "tolerancia_dias"> & {
        whatsapp_dono?: string;
      },
    ) => {
      if (!ginasio) return;
      if (modoDemo) {
        const normalizado = dados.whatsapp_dono
          ? normalizarWhatsappAngola(dados.whatsapp_dono)
          : ginasio.whatsapp_dono;
        if (dados.whatsapp_dono && !normalizado) {
          throw new Error("WhatsApp do dono inválido. Use 9 dígitos (ex: 923 456 789).");
        }
        setGinasio((prev) =>
          prev
            ? {
                ...prev,
                dados_pagamento: dados.dados_pagamento,
                evolution_instance: dados.evolution_instance,
                tolerancia_dias: dados.tolerancia_dias,
                whatsapp_dono: normalizado ?? prev.whatsapp_dono,
              }
            : prev,
        );
        return;
      }
      const { ginasio: updated } = await apiAtualizarConfig(dados);
      setGinasio(updated);
    },
    [ginasio, modoDemo],
  );

  const atualizarAluno = useCallback(
    async (alunoId: string, input: EditarAlunoInput): Promise<Aluno> => {
      let fotoDataUrl: string | null | undefined;
      if (input.removerFoto) {
        fotoDataUrl = null;
      } else if (input.fotoFile) {
        const comprimida = await comprimirFotoAluno(input.fotoFile);
        fotoDataUrl = await fileToDataUrl(comprimida);
      }

      if (modoDemo) {
        const current = alunos.find((a) => a.id === alunoId);
        if (!current) throw new Error("Aluno não encontrado.");
        const whatsappNorm =
          input.whatsapp !== undefined ? normalizarWhatsappAngola(input.whatsapp) : current.whatsapp;
        if (!whatsappNorm) {
          throw new Error("Número de WhatsApp angolano inválido. Use 9 dígitos (ex: 923 000 000).");
        }
        const updated: Aluno = {
          ...current,
          nome: input.nome !== undefined ? input.nome.trim() : current.nome,
          whatsapp: whatsappNorm,
          plano_id: input.planoId !== undefined ? input.planoId : current.plano_id,
          foto_url: fotoDataUrl !== undefined ? fotoDataUrl : current.foto_url,
          ativo: input.ativo !== undefined ? input.ativo : current.ativo,
        };
        setAlunos((prev) =>
          updated.ativo
            ? prev.map((a) => (a.id === alunoId ? updated : a))
            : prev.filter((a) => a.id !== alunoId),
        );
        return updated;
      }

      const payload: Parameters<typeof apiAtualizarAluno>[1] = {};
      if (input.nome !== undefined) payload.nome = input.nome;
      if (input.whatsapp !== undefined) payload.whatsapp = input.whatsapp;
      if (input.planoId !== undefined) payload.planoId = input.planoId;
      if (fotoDataUrl !== undefined) payload.fotoDataUrl = fotoDataUrl;
      if (input.ativo !== undefined) payload.ativo = input.ativo;

      const { aluno } = await apiAtualizarAluno(alunoId, payload);
      setAlunos((prev) =>
        aluno.ativo ? prev.map((a) => (a.id === alunoId ? aluno : a)) : prev.filter((a) => a.id !== alunoId),
      );
      return aluno;
    },
    [alunos, modoDemo],
  );

  const criarPlano = useCallback(
    async (dados: { nome: string; valor_kz: number; duracao_dias: number }): Promise<Plano> => {
      if (!ginasio) throw new Error("Ginásio não carregado.");
      if (modoDemo) {
        const novo: Plano = {
          id: `plano-${Date.now()}`,
          ginasio_id: ginasio.id,
          nome: dados.nome.trim(),
          valor_kz: Math.round(dados.valor_kz),
          duracao_dias: Math.round(dados.duracao_dias),
          ativo: true,
        };
        setPlanos((prev) => [...prev, novo].sort((a, b) => a.valor_kz - b.valor_kz));
        return novo;
      }
      const { plano } = await apiCriarPlano(dados);
      setPlanos((prev) => [...prev, plano].sort((a, b) => a.valor_kz - b.valor_kz));
      return plano;
    },
    [ginasio, modoDemo],
  );

  const atualizarPlano = useCallback(
    async (
      planoId: string,
      dados: { nome?: string; valor_kz?: number; duracao_dias?: number; ativo?: boolean },
    ): Promise<Plano> => {
      if (modoDemo) {
        const current = planos.find((p) => p.id === planoId);
        if (!current) throw new Error("Plano não encontrado.");
        if (dados.ativo === false && planos.length <= 1) {
          throw new Error("O ginásio precisa de manter pelo menos 1 plano ativo.");
        }
        const updated: Plano = {
          ...current,
          nome: dados.nome !== undefined ? dados.nome.trim() : current.nome,
          valor_kz: dados.valor_kz !== undefined ? Math.round(dados.valor_kz) : current.valor_kz,
          duracao_dias:
            dados.duracao_dias !== undefined ? Math.round(dados.duracao_dias) : current.duracao_dias,
          ativo: dados.ativo !== undefined ? dados.ativo : current.ativo,
        };
        setPlanos((prev) =>
          updated.ativo
            ? prev.map((p) => (p.id === planoId ? updated : p)).sort((a, b) => a.valor_kz - b.valor_kz)
            : prev.filter((p) => p.id !== planoId),
        );
        return updated;
      }
      const { plano } = await apiAtualizarPlano(planoId, dados);
      setPlanos((prev) =>
        plano.ativo
          ? prev.map((p) => (p.id === planoId ? plano : p)).sort((a, b) => a.valor_kz - b.valor_kz)
          : prev.filter((p) => p.id !== planoId),
      );
      return plano;
    },
    [modoDemo, planos],
  );

  const alterarPropriaSenha = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (modoDemo) {
        throw new Error("A alteração de palavra-passe só está disponível com conta real ligada ao Neon.");
      }
      return apiAlterarPropriaSenha({ currentPassword, newPassword });
    },
    [modoDemo],
  );

  return {
    loading,
    backendConfigured,
    error,
    modoDemo,
    authenticated,
    ginasio,
    perfil,
    planos,
    alunos,
    checkins,
    pagamentos,
    entrarDemo,
    entrar,
    sair,
    recarregar,
    criarAluno,
    atualizarAluno,
    criarPlano,
    atualizarPlano,
    realizarCheckin,
    registrarPagamento,
    enviarWhatsapp,
    obterEstadoWhatsapp,
    conectarWhatsapp,
    desconectarWhatsapp,
    atualizarConfigGinasio,
    alterarPropriaSenha,
  };
}
