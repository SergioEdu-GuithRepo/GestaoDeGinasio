import {
  AlertTriangle,
  BarChart3,
  ChevronRight,
  Loader2,
  MessageSquare,
  Power,
  QrCode,
  RefreshCw,
  Save,
  Settings,
  Sprout,
  TrendingUp,
  Wifi,
  WifiOff,
} from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  DonutBreakdownChart,
  type DonutSlice,
  TrendBarChart,
  type TrendBarItem,
} from "../components/AnalyticsCharts";
import { AnimatedPresence } from "../components/AnimatedPresence";
import { EquipaManagerSection, PlanosManagerSection } from "../components/GymConfigSections";
import { SegmentedControl, type SegmentedOption } from "../components/SegmentedControl";
import { Skeleton } from "../components/Skeletons";
import { ToastBanner } from "../components/ToastBanner";
import { useCountUp } from "../hooks/useCountUp";
import {
  alunoEstaSumido,
  calcularResumoCaixa,
  calcularStatusAluno,
  formatarDataPt,
  formatarHoraLuanda,
  formatarKwanza,
  formatarWhatsappVisual,
  hojeLuandaIso,
} from "../lib/angola";
import type { WhatsappConnectResponse, WhatsappInstanceStatusResponse } from "../lib/api";
import type { Aluno, Checkin, Ginasio, Pagamento, Perfil, Plano } from "../types/database";
import type { FiltroAluno } from "./AlunosPage";

type AbaAnalytics = "resumo" | "caixa" | "alunos" | "config";

interface DashboardPageProps {
  perfilRole: Perfil["role"];
  modoDemo: boolean;
  ginasio: Ginasio;
  alunos: Aluno[];
  planos: Plano[];
  checkins: Checkin[];
  pagamentos: Pagamento[];
  onAtualizarConfig: (
    dados: Pick<Ginasio, "dados_pagamento" | "evolution_instance" | "tolerancia_dias"> & {
      whatsapp_dono?: string;
    },
  ) => Promise<void>;
  onCriarPlano: (dados: { nome: string; valor_kz: number; duracao_dias: number }) => Promise<Plano>;
  onAtualizarPlano: (
    planoId: string,
    dados: { nome?: string; valor_kz?: number; duracao_dias?: number; ativo?: boolean },
  ) => Promise<Plano>;
  onTestarWhatsapp: () => Promise<unknown>;
  onObterEstadoWhatsapp: () => Promise<WhatsappInstanceStatusResponse>;
  onConectarWhatsapp: () => Promise<WhatsappConnectResponse>;
  onDesconectarWhatsapp: () => Promise<unknown>;
  onIrParaAlunosFiltrado: (filtro: FiltroAluno) => void;
  onIrParaCaixa: () => void;
}

const OPCOES_ANALYTICS_DONO: ReadonlyArray<SegmentedOption<AbaAnalytics>> = [
  { value: "resumo", label: "Resumo" },
  { value: "caixa", label: "Caixa" },
  { value: "alunos", label: "Alunos" },
  { value: "config", label: "Config" },
];

const OPCOES_ANALYTICS_RECEPCAO: ReadonlyArray<SegmentedOption<AbaAnalytics>> = [
  { value: "resumo", label: "Resumo" },
  { value: "caixa", label: "Caixa" },
  { value: "alunos", label: "Alunos" },
];

export function DashboardPage({
  perfilRole,
  modoDemo,
  ginasio,
  alunos,
  planos,
  checkins,
  pagamentos,
  onAtualizarConfig,
  onCriarPlano,
  onAtualizarPlano,
  onTestarWhatsapp,
  onObterEstadoWhatsapp,
  onConectarWhatsapp,
  onDesconectarWhatsapp,
  onIrParaAlunosFiltrado,
  onIrParaCaixa,
}: DashboardPageProps) {
  const podeConfigurar = perfilRole === "dono" || perfilRole === "superadmin";
  const isSuperAdmin = perfilRole === "superadmin";
  const opcoesAnalytics = podeConfigurar ? OPCOES_ANALYTICS_DONO : OPCOES_ANALYTICS_RECEPCAO;

  const [subAba, setSubAba] = useState<AbaAnalytics>("resumo");
  const [whatsappDono, setWhatsappDono] = useState(
    ginasio.whatsapp_dono ? ginasio.whatsapp_dono.replace(/^244/, "") : "",
  );
  const [dadosPagamento, setDadosPagamento] = useState(ginasio.dados_pagamento ?? "");
  const [evolutionInstance, setEvolutionInstance] = useState(ginasio.evolution_instance ?? "");
  const [toleranciaDias, setToleranciaDias] = useState(ginasio.tolerancia_dias);
  const [salvando, setSalvando] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const [wppStatus, setWppStatus] = useState<WhatsappInstanceStatusResponse | null>(null);
  const [wppQr, setWppQr] = useState<{ qrBase64: string | null; pairingCode: string | null } | null>(null);
  const [wppLoading, setWppLoading] = useState(false);
  const [wppFeedback, setWppFeedback] = useState<string | null>(null);
  const [wppErro, setWppErro] = useState<string | null>(null);

  const carregarEstadoWhatsapp = useCallback(async () => {
    try {
      const st = await onObterEstadoWhatsapp();
      setWppStatus(st);
      setWppErro(null);
      if (st.state === "open") {
        setWppQr(null);
      }
    } catch (err) {
      setWppErro(err instanceof Error ? err.message : "Não foi possível consultar a Evolution API.");
    }
  }, [onObterEstadoWhatsapp]);

  useEffect(() => {
    setEvolutionInstance(ginasio.evolution_instance ?? "");
  }, [ginasio.evolution_instance]);

  useEffect(() => {
    setWhatsappDono(ginasio.whatsapp_dono ? ginasio.whatsapp_dono.replace(/^244/, "") : "");
  }, [ginasio.whatsapp_dono]);

  useEffect(() => {
    if (subAba === "config") {
      void carregarEstadoWhatsapp();
    }
  }, [subAba, carregarEstadoWhatsapp]);

  // Polling suave enquanto aguarda leitura do QR Code na tela de Config
  useEffect(() => {
    if (subAba !== "config" || !wppQr) return;
    const timer = window.setInterval(() => {
      void carregarEstadoWhatsapp();
    }, 3500);
    return () => window.clearInterval(timer);
  }, [subAba, wppQr, carregarEstadoWhatsapp]);

  const handleConectarWhatsapp = async () => {
    setWppLoading(true);
    setWppErro(null);
    setWppFeedback(null);
    try {
      const res = await onConectarWhatsapp();
      setEvolutionInstance(res.instanceName);
      setWppStatus({
        evolutionConfigured: true,
        instanceName: res.instanceName,
        state: res.state,
        usesDefault: false,
      });
      if (res.state === "open") {
        setWppQr(null);
        setWppFeedback(`WhatsApp conectado na instância ${res.instanceName}!`);
      } else {
        setWppQr({ qrBase64: res.qrBase64, pairingCode: res.pairingCode });
      }
    } catch (err) {
      setWppErro(err instanceof Error ? err.message : "Erro ao gerar QR Code do WhatsApp.");
    } finally {
      setWppLoading(false);
    }
  };

  const handleDesconectarWhatsapp = async () => {
    setWppLoading(true);
    setWppErro(null);
    setWppFeedback(null);
    try {
      await onDesconectarWhatsapp();
      setWppQr(null);
      await carregarEstadoWhatsapp();
      setWppFeedback("WhatsApp desconectado com sucesso.");
    } catch (err) {
      setWppErro(err instanceof Error ? err.message : "Erro ao desconectar WhatsApp.");
    } finally {
      setWppLoading(false);
    }
  };

  const hoje = hojeLuandaIso();
  const resumoCaixa = useMemo(() => calcularResumoCaixa(pagamentos), [pagamentos]);

  const metricas = useMemo(() => {
    let emDiaLimpo = 0;
    let venceBreve = 0;
    let vencidosCount = 0;
    let sumidosCount = 0;
    let dinheiroNaRuaKz = 0;

    for (const a of alunos) {
      const st = calcularStatusAluno(a.data_vencimento, hoje, ginasio.tolerancia_dias);
      if (st.estado === "vencido") {
        vencidosCount++;
        const plano = planos.find((p) => p.id === a.plano_id);
        dinheiroNaRuaKz += plano?.valor_kz ?? 15000;
      } else {
        if (st.estado === "vence_breve") venceBreve++;
        else emDiaLimpo++;
        if (alunoEstaSumido(a.ultimo_checkin)) sumidosCount++;
      }
    }

    const ativosCount = emDiaLimpo + venceBreve;
    const taxaEmDia = alunos.length > 0 ? Math.round((ativosCount / alunos.length) * 100) : 100;
    return {
      emDiaLimpo,
      venceBreve,
      vencidosCount,
      sumidosCount,
      ativosCount,
      dinheiroNaRuaKz,
      taxaEmDia,
    };
  }, [alunos, ginasio.tolerancia_dias, hoje, planos]);

  const caixaAnim = useCountUp(resumoCaixa.totalGeral);
  const ruaAnim = useCountUp(metricas.dinheiroNaRuaKz);
  const excecoesManuais = useMemo(
    () => checkins.filter((c) => c.resultado === "liberado_excecao"),
    [checkins],
  );

  // Donut Slices for Caixa vs Alunos (Organic Botanical Forest Palette from Screen 3)
  const slicesCaixa = useMemo<DonutSlice[]>(
    () => [
      {
        id: "express",
        label: "MCX Express",
        value: resumoCaixa.porMetodo.express,
        color: "#16402B",
        formattedValue: formatarKwanza(resumoCaixa.porMetodo.express),
      },
      {
        id: "dinheiro",
        label: "Dinheiro",
        value: resumoCaixa.porMetodo.dinheiro,
        color: "#40916C",
        formattedValue: formatarKwanza(resumoCaixa.porMetodo.dinheiro),
      },
      {
        id: "tpa",
        label: "TPA",
        value: resumoCaixa.porMetodo.tpa,
        color: "#74C69D",
        formattedValue: formatarKwanza(resumoCaixa.porMetodo.tpa),
      },
      {
        id: "transferencia",
        label: "IBAN",
        value: resumoCaixa.porMetodo.transferencia,
        color: "#B4C2B8",
        formattedValue: formatarKwanza(resumoCaixa.porMetodo.transferencia),
      },
    ],
    [resumoCaixa],
  );

  const slicesAlunos = useMemo<DonutSlice[]>(
    () => [
      {
        id: "ativo",
        label: "Em Dia",
        value: metricas.emDiaLimpo,
        color: "#16402B",
        formattedValue: `${metricas.emDiaLimpo} aluno(s)`,
      },
      {
        id: "breve",
        label: "Vence ≤ 3d",
        value: metricas.venceBreve,
        color: "#52B788",
        formattedValue: `${metricas.venceBreve} aluno(s)`,
      },
      {
        id: "vencido",
        label: "Vencidos",
        value: metricas.vencidosCount,
        color: "#9BB5A2",
        formattedValue: `${metricas.vencidosCount} aluno(s)`,
      },
      {
        id: "sumido",
        label: "Sumidos +10d",
        value: metricas.sumidosCount,
        color: "#C8D3CB",
        formattedValue: `${metricas.sumidosCount} aluno(s)`,
      },
    ],
    [metricas],
  );

  // Trend Bars matching Screen 3 (clickable bars with dark forest active state + pill tooltip)
  const barsCaixa = useMemo<TrendBarItem[]>(
    () => [
      {
        id: "express",
        label: "Express",
        value: resumoCaixa.porMetodo.express,
        tooltip: formatarKwanza(resumoCaixa.porMetodo.express),
      },
      {
        id: "dinheiro",
        label: "Dinheiro",
        value: resumoCaixa.porMetodo.dinheiro,
        tooltip: formatarKwanza(resumoCaixa.porMetodo.dinheiro),
      },
      {
        id: "tpa",
        label: "TPA",
        value: resumoCaixa.porMetodo.tpa,
        tooltip: formatarKwanza(resumoCaixa.porMetodo.tpa),
      },
      {
        id: "transferencia",
        label: "IBAN",
        value: resumoCaixa.porMetodo.transferencia,
        tooltip: formatarKwanza(resumoCaixa.porMetodo.transferencia),
      },
    ],
    [resumoCaixa],
  );

  const barsPlanos = useMemo<TrendBarItem[]>(() => {
    const porPlano = planos.map((p) => {
      const qtd = alunos.filter((a) => a.plano_id === p.id).length;
      return {
        id: p.id,
        label: p.nome.split(" ")[0],
        value: qtd,
        tooltip: `${qtd} aluno(s)`,
      };
    });
    return porPlano.length > 0
      ? porPlano
      : [{ id: "total", label: "Alunos", value: alunos.length, tooltip: `${alunos.length} aluno(s)` }];
  }, [alunos, planos]);

  const handleSalvarConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setFeedback(null);
    setErro(null);
    try {
      await onAtualizarConfig({
        whatsapp_dono: whatsappDono.trim() || undefined,
        dados_pagamento: dadosPagamento.trim() || null,
        evolution_instance: evolutionInstance.trim() || null,
        tolerancia_dias: Number(toleranciaDias),
      });
      setFeedback("Configurações guardadas com sucesso.");
      void carregarEstadoWhatsapp();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao guardar configurações.");
    } finally {
      setSalvando(false);
    }
  };

  const handleTestarEvolution = async () => {
    setSalvando(true);
    setFeedback(null);
    setErro(null);
    setWppFeedback(null);
    setWppErro(null);
    try {
      await onTestarWhatsapp();
      const msg = "Mensagem de teste enviada no WhatsApp do dono!";
      setFeedback(msg);
      setWppFeedback(msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Falha no teste WhatsApp.";
      setErro(msg);
      setWppErro(msg);
    } finally {
      setSalvando(false);
    }
  };

  const mostrandoAlunos = subAba === "alunos";

  return (
    <div className="space-y-5">
      <ToastBanner
        message={wppFeedback ?? feedback}
        onDismiss={() => {
          setWppFeedback(null);
          setFeedback(null);
        }}
      />
      {/* Hero Verde Floresta — mesma linguagem visual da Portaria e Caixa */}
      <section className="surface-hero relative overflow-hidden rounded-[28px] p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/14 text-[#b7e4c7]">
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-xs font-semibold text-[#d8f3dc]/90">Análises do Ginásio</span>
          </div>

          <div aria-hidden="true" className="flex items-end gap-1 opacity-85">
            <span className="h-2.5 w-1 rounded-full bg-[#b7e4c7]/55" />
            <span className="h-4 w-1 rounded-full bg-[#b7e4c7]/80" />
            <span className="h-5 w-1 rounded-full bg-[#d8f3dc]" />
          </div>
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="tabular-nums text-[2rem] leading-none font-extrabold tracking-tight text-white">
              {formatarKwanza(caixaAnim)}
            </p>
            <p className="mt-1.5 text-xs font-medium text-[#c8e6c9]/75">
              Assinatura até{" "}
              <strong className="tabular-nums text-white">{formatarDataPt(ginasio.vencimento_saas)}</strong>
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#224e38] px-2.5 py-1 text-[11px] font-bold text-[#a8e0b7]">
              <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{metricas.taxaEmDia}% em dia</span>
            </span>
            <span className="mt-1 tabular-nums text-[11px] text-[#c8e6c9]/70">
              {checkins.length} entrada(s)
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-3.5">
          <div className="rounded-2xl bg-white/[0.07] px-3 py-2">
            <p className="text-[11px] font-medium text-[#c8e6c9]/75">Dinheiro na Rua</p>
            <p className="tabular-nums mt-0.5 text-sm font-extrabold text-white">{formatarKwanza(ruaAnim)}</p>
          </div>
          <div className="rounded-2xl bg-white/[0.07] px-3 py-2">
            <p className="text-[11px] font-medium text-[#c8e6c9]/75">Alunos em Dia</p>
            <p className="tabular-nums mt-0.5 text-sm font-extrabold text-[#b7e4c7]">
              {metricas.ativosCount} de {alunos.length}
            </p>
          </div>
        </div>
      </section>

      {/* Screen 3 Signature: Sliding Forest Pill Segmented Bar */}
      <SegmentedControl
        options={opcoesAnalytics}
        value={subAba}
        onChange={setSubAba}
        ariaLabel="Secções do painel de análises"
        fullWidth
      />

      {subAba !== "config" || !podeConfigurar ? (
        <div key={subAba} className="tab-panel-enter space-y-6">
          {/* Screen 3 Signature: Donut Chart diretamente no canvas (sem caixa) */}
          <section className="pt-1">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-base font-extrabold tracking-tight">
                {mostrandoAlunos ? "Estado dos Alunos" : "Receita por Método"}
              </h3>
              <span className="text-xs font-semibold text-muted">
                {mostrandoAlunos ? "Toque numa fatia" : "Toque para detalhar"}
              </span>
            </div>

            {mostrandoAlunos ? (
              <DonutBreakdownChart
                slices={slicesAlunos}
                centerValue={`${metricas.ativosCount}/${alunos.length}`}
                centerLabel="Alunos em Dia"
              />
            ) : (
              <DonutBreakdownChart
                slices={slicesCaixa}
                centerValue={formatarKwanza(caixaAnim)}
                centerLabel="Total em Caixa"
                formatSliceValue={formatarKwanza}
              />
            )}
          </section>

          {/* Screen 3 Signature: Soft Sage Insight Banner (flat, sem borda) */}
          {metricas.vencidosCount > 0 ? (
            <button
              type="button"
              onClick={() => onIrParaAlunosFiltrado("vencidos")}
              className="pressable surface-insight flex w-full items-center justify-between gap-3 rounded-[20px] p-4 text-left"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-card)] text-[var(--brand-mid)]">
                  <Sprout className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-[var(--text-primary)]">
                    {formatarKwanza(ruaAnim)} por recuperar
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">
                    {metricas.vencidosCount} aluno(s) vencido(s). Toque para cobrar no WhatsApp ou renovar.
                  </p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onIrParaCaixa}
              className="pressable surface-insight flex w-full items-center justify-between gap-3 rounded-[20px] p-4 text-left"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-card)] text-[var(--brand-mid)]">
                  <Sprout className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-[var(--text-primary)]">
                    {metricas.taxaEmDia}% dos alunos em dia!
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">
                    Excelente saúde de mensalidades este mês. Toque para ver o caixa.
                  </p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
            </button>
          )}

          {/* Screen 3 Signature: Interactive Trend Bar Chart diretamente no canvas (sem caixa) */}
          <section className="pt-1">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold tracking-tight">
                  {mostrandoAlunos ? "Alunos por Plano" : "Distribuição do Caixa"}
                </h3>
                <p className="text-xs text-muted">Toque numa barra para comparar valores</p>
              </div>
            </div>

            <TrendBarChart
              items={mostrandoAlunos ? barsPlanos : barsCaixa}
              axisFormatter={mostrandoAlunos ? (v) => String(Math.round(v)) : undefined}
            />
          </section>

          {/* Auditoria de exceções manuais */}
          {excecoesManuais.length > 0 && (
            <section className="rounded-2xl bg-amber-500/10 p-4">
              <h3 className="mb-2.5 flex items-center gap-2 text-sm font-extrabold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                Auditoria: Entradas Liberadas por Exceção
              </h3>
              <ul className="space-y-2 text-xs">
                {excecoesManuais.slice(0, 5).map((ex) => (
                  <li key={ex.id} className="rounded-xl bg-black/[0.04] p-3 dark:bg-white/[0.05]">
                    <strong>{ex.aluno?.nome ?? "Aluno"}</strong> às{" "}
                    <span className="tabular-nums">{formatarHoraLuanda(ex.created_at)}</span> por{" "}
                    <em>{ex.registrado_por_nome ?? "Recepção"}</em>
                    <p className="mt-0.5 text-muted">Motivo: {ex.motivo_excecao}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        /* Gestão WhatsApp + Configurações diretamente no canvas limpo */
        <div key="config-panel" className="tab-panel-enter space-y-6 pt-1">
          {/* Painel de Conexão WhatsApp (Evolution API v2) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-ink)]">
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold tracking-tight">WhatsApp do Ginásio</h3>
                  <p className="text-xs text-muted">
                    {isSuperAdmin && wppStatus?.instanceName
                      ? `Instância: ${wppStatus.instanceName}`
                      : "Envio automático de cartões QR e cobranças"}
                  </p>
                </div>
              </div>

              {wppStatus ? (
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    wppStatus.state === "open"
                      ? "bg-emerald-600/12 text-emerald-800 dark:bg-emerald-500/18 dark:text-emerald-300"
                      : wppStatus.state === "connecting"
                        ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                        : "surface-well text-muted"
                  }`}
                >
                  {wppStatus.state === "open" ? (
                    <Wifi className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <WifiOff className="h-3 w-3" aria-hidden="true" />
                  )}
                  {wppStatus.state === "open"
                    ? "Conectado"
                    : wppStatus.state === "connecting"
                      ? "A ligar..."
                      : wppStatus.state === "unconfigured"
                        ? "Sem API Key"
                        : "Desconectado"}
                </span>
              ) : (
                <Skeleton className="h-6 w-24 shrink-0 rounded-full" />
              )}
            </div>

            <AnimatedPresence show={Boolean(wppQr)} variant="scale">
              {wppQr && (
                <div className="surface-hero rounded-2xl p-5 text-center">
                  {wppQr.qrBase64 ? (
                    <div className="mx-auto inline-block rounded-2xl bg-white p-3 shadow-md">
                      <img
                        src={wppQr.qrBase64}
                        alt="QR Code para ligar o WhatsApp do ginásio"
                        className="h-48 w-48"
                      />
                    </div>
                  ) : (
                    <p className="py-4 text-xs text-[#d8f3dc]">
                      A aguardar geração do QR Code do WhatsApp...
                    </p>
                  )}

                  {wppQr.pairingCode && (
                    <p className="mt-3 font-mono text-sm font-extrabold tracking-widest text-[#b7e4c7]">
                      Código: {wppQr.pairingCode}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-[#d8f3dc]/80">
                    Abra o WhatsApp do ginásio → Dispositivos ligados → Ligar dispositivo
                  </p>
                </div>
              )}
            </AnimatedPresence>

            {wppErro && (
              <div
                role="alert"
                className="status-toast rounded-2xl bg-red-500/12 p-3 text-xs font-semibold text-red-700 dark:text-red-300"
              >
                {wppErro}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2">
              {wppStatus?.state !== "open" ? (
                <button
                  type="button"
                  disabled={wppLoading}
                  onClick={() => void handleConectarWhatsapp()}
                  className="pressable pressable-lift inline-flex min-w-[175px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
                >
                  {wppLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : wppQr ? (
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                  )}
                  {wppLoading ? "A gerar QR..." : wppQr ? "Atualizar QR" : "Conectar WhatsApp"}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={salvando || wppLoading}
                    onClick={() => void handleTestarEvolution()}
                    className="pressable surface-insight inline-flex min-w-[140px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-[var(--brand-ink)] hover:brightness-95"
                  >
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    Testar Envio
                  </button>
                  <button
                    type="button"
                    disabled={wppLoading}
                    onClick={() => void handleDesconectarWhatsapp()}
                    className="pressable surface-well inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-red-600 hover:bg-red-500/10 dark:text-red-400"
                  >
                    <Power className="h-4 w-4" aria-hidden="true" />
                    Desconectar
                  </button>
                </>
              )}
            </div>

            {wppStatus?.state === "open" && ginasio.whatsapp_dono && (
              <p className="text-center text-xs text-muted">
                Testes e Fecho Diário (21h30) são enviados para:{" "}
                <strong className="font-bold text-[var(--text-primary)]">
                  {formatarWhatsappVisual(ginasio.whatsapp_dono)}
                </strong>
              </p>
            )}
          </section>

          <hr className="border-[var(--border-color)]" />

          {/* Configurações Gerais */}
          <section>
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-ink)]">
                <Settings className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-base font-extrabold tracking-tight">Configurações do Ginásio</h3>
                <p className="text-xs text-muted">{ginasio.nome}</p>
              </div>
            </div>

            <form onSubmit={handleSalvarConfig} className="space-y-4">
              <div>
                <label htmlFor="cfg-whatsapp-dono" className="mb-1 block text-sm font-bold">
                  WhatsApp do Dono (Fecho Diário 21h30 e alertas)
                </label>
                <span id="cfg-wpp-dono-hint" className="mb-1.5 block text-xs text-muted">
                  Número pessoal que recebe o resumo de caixa à noite e o botão Testar Envio (9 dígitos).
                </span>
                <input
                  id="cfg-whatsapp-dono"
                  type="tel"
                  inputMode="numeric"
                  aria-describedby="cfg-wpp-dono-hint"
                  value={whatsappDono}
                  onChange={(e) => setWhatsappDono(e.target.value)}
                  className="field-input"
                  placeholder="923 456 789"
                />
              </div>

              {isSuperAdmin && (
                <div>
                  <label htmlFor="cfg-instance" className="mb-1 block text-sm font-bold">
                    Nome da Instância na Evolution API
                  </label>
                  <span id="cfg-inst-hint" className="mb-1.5 block text-xs text-muted">
                    Apenas Superadmin — ex.: gym-forca-luanda
                  </span>
                  <input
                    id="cfg-instance"
                    type="text"
                    aria-describedby="cfg-inst-hint"
                    value={evolutionInstance}
                    onChange={(e) => setEvolutionInstance(e.target.value)}
                    className="field-input"
                    placeholder="Deixe vazio para gerar automaticamente"
                  />
                </div>
              )}

              <div>
                <label htmlFor="cfg-pagamento" className="mb-1 block text-sm font-bold">
                  Dados de pagamento enviados nas cobranças WhatsApp
                </label>
                <textarea
                  id="cfg-pagamento"
                  rows={2}
                  value={dadosPagamento}
                  onChange={(e) => setDadosPagamento(e.target.value)}
                  className="field-input"
                  placeholder="MCX Express: 923 000 000 | IBAN BAI: AO06..."
                />
              </div>

              <div>
                <label htmlFor="cfg-tolerancia" className="mb-1 block text-sm font-bold">
                  Dias de tolerância na portaria (0 = bloqueia no 1º dia vencido)
                </label>
                <input
                  id="cfg-tolerancia"
                  type="number"
                  min={0}
                  max={15}
                  value={toleranciaDias}
                  onChange={(e) => setToleranciaDias(Number(e.target.value))}
                  className="field-input"
                />
              </div>

              {erro && (
                <div
                  role="alert"
                  className="status-toast rounded-2xl bg-red-500/12 p-3.5 text-sm font-semibold text-red-700 dark:text-red-300"
                >
                  {erro}
                </div>
              )}

              <div className="flex justify-center pt-1">
                <button
                  type="submit"
                  disabled={salvando}
                  className="pressable pressable-lift inline-flex min-w-[160px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-6 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Guardar
                </button>
              </div>
            </form>
          </section>

          <hr className="border-[var(--border-color)]" />

          <PlanosManagerSection
            planos={planos}
            onCriarPlano={onCriarPlano}
            onAtualizarPlano={onAtualizarPlano}
          />

          <hr className="border-[var(--border-color)]" />

          <EquipaManagerSection ginasioNome={ginasio.nome} modoDemo={modoDemo} />
        </div>
      )}
    </div>
  );
}
