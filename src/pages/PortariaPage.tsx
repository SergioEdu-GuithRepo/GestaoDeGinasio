import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  CreditCard,
  Search,
  ShieldAlert,
  TrendingUp,
  UserPlus,
  XCircle,
} from "lucide-react";
import { type FormEvent, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatedPresence } from "../components/AnimatedPresence";
import { ModalDialog } from "../components/ModalDialog";
import { QrScannerSkeleton } from "../components/Skeletons";

const QrScanner = lazy(() => import("../components/QrScanner").then((m) => ({ default: m.QrScanner })));

import type { CheckinFeedback } from "../hooks/useAcessoGym";
import { useCountUp } from "../hooks/useCountUp";
import {
  calcularStatusAluno,
  formatarDataPt,
  formatarHoraLuanda,
  formatarKwanza,
  hojeLuandaIso,
  obterIniciais,
} from "../lib/angola";
import type { Aluno, Checkin, Plano } from "../types/database";

interface PortariaPageProps {
  alunos: Aluno[];
  planos: Plano[];
  checkins: Checkin[];
  toleranciaDias: number;
  scannerAtivo: boolean;
  onSetScannerAtivo: (ativo: boolean) => void;
  focusSearchSignal: number;
  onRealizarCheckin: (aluno: Aluno, forcarExcecao?: boolean, motivo?: string) => Promise<CheckinFeedback>;
  onAbrirPagamentoAluno: (alunoId: string) => void;
  onIrParaNovoAluno: () => void;
  onIrParaCaixa: () => void;
  onIrParaAnalytics: () => void;
}

export function PortariaPage({
  alunos,
  planos,
  checkins,
  toleranciaDias,
  scannerAtivo,
  onSetScannerAtivo,
  focusSearchSignal,
  onRealizarCheckin,
  onAbrirPagamentoAluno,
  onIrParaNovoAluno,
  onIrParaCaixa,
  onIrParaAnalytics,
}: PortariaPageProps) {
  const [busca, setBusca] = useState("");
  const [feedback, setFeedback] = useState<CheckinFeedback | null>(null);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const [erroPortaria, setErroPortaria] = useState<string | null>(null);
  const [processando, setProcessando] = useState(false);

  const [excecaoOpen, setExcecaoOpen] = useState(false);
  const [motivoExcecao, setMotivoExcecao] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusSearchSignal > 0) {
      searchInputRef.current?.focus();
    }
  }, [focusSearchSignal]);

  const executarCheckin = useCallback(
    async (aluno: Aluno) => {
      setErroPortaria(null);
      setProcessando(true);
      try {
        const res = await onRealizarCheckin(aluno, false);
        setFeedback(res);
        setFeedbackKey((k) => k + 1);
      } catch (err) {
        setErroPortaria(err instanceof Error ? err.message : "Erro ao validar entrada.");
      } finally {
        setProcessando(false);
      }
    },
    [onRealizarCheckin],
  );

  const handleScanQr = useCallback(
    (codigoLido: string) => {
      const encontrado = alunos.find((a) => a.codigo_qr.toLowerCase() === codigoLido.trim().toLowerCase());
      if (!encontrado) {
        setFeedback(null);
        setErroPortaria(`Código QR "${codigoLido}" não encontrado neste ginásio.`);
        return;
      }
      onSetScannerAtivo(false);
      void executarCheckin(encontrado);
    },
    [alunos, executarCheckin, onSetScannerAtivo],
  );

  const handleLiberarExcecao = async (e: FormEvent) => {
    e.preventDefault();
    if (!feedback) return;
    setProcessando(true);
    setErroPortaria(null);
    try {
      const res = await onRealizarCheckin(feedback.aluno, true, motivoExcecao);
      setFeedback(res);
      setFeedbackKey((k) => k + 1);
      setMotivoExcecao("");
      setExcecaoOpen(false);
    } catch (err) {
      setErroPortaria(err instanceof Error ? err.message : "Erro ao liberar exceção.");
    } finally {
      setProcessando(false);
    }
  };

  const hoje = hojeLuandaIso();

  const stats = useMemo(() => {
    let emDia = 0;
    let vencidos = 0;
    for (const a of alunos) {
      const st = calcularStatusAluno(a.data_vencimento, hoje, toleranciaDias);
      if (st.estado === "vencido") vencidos++;
      else emDia++;
    }
    const taxaEmDia = alunos.length > 0 ? Math.round((emDia / alunos.length) * 100) : 100;
    return { emDia, vencidos, taxaEmDia };
  }, [alunos, hoje, toleranciaDias]);

  const checkinsAnim = useCountUp(checkins.length);
  const emDiaAnim = useCountUp(stats.emDia);

  const resultadosBusca = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return [];
    return alunos
      .filter(
        (a) =>
          a.nome.toLowerCase().includes(q) ||
          a.codigo_qr.toLowerCase().includes(q) ||
          a.whatsapp.includes(q.replace(/\D/g, "")),
      )
      .slice(0, 6);
  }, [alunos, busca]);

  const planoDoFeedback = feedback ? planos.find((p) => p.id === feedback.aluno.plano_id) : undefined;

  return (
    <div className="space-y-5">
      {/* Screen 2 Signature: Deep Forest Green Hero Status Card */}
      <section className="surface-hero relative overflow-hidden rounded-[28px] p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/14 text-[#b7e4c7]">
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-xs font-semibold text-[#d8f3dc]/90">Portaria em Tempo Real</span>
          </div>

          {/* Mini ascending bars glyph (Screen 2 detail) */}
          <div aria-hidden="true" className="flex items-end gap-1 opacity-85">
            <span className="h-2 w-1 rounded-full bg-[#b7e4c7]/60" />
            <span className="h-3.5 w-1 rounded-full bg-[#b7e4c7]/80" />
            <span className="h-5 w-1 rounded-full bg-[#d8f3dc]" />
          </div>
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="tabular-nums text-[2.35rem] leading-none font-extrabold tracking-tight text-white">
                {checkinsAnim}
              </span>
              <span className="text-sm font-semibold text-[#c8e6c9]/80">
                {checkins.length === 1 ? "entrada" : "entradas"}
              </span>
            </div>
            <p className="mt-1.5 text-xs font-medium text-[#c8e6c9]/75">
              <strong className="tabular-nums text-white">{emDiaAnim}</strong> de {alunos.length} alunos com
              mensalidade em dia
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#224e38] px-2.5 py-1 text-[11px] font-bold text-[#a8e0b7]">
              <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{stats.taxaEmDia}% em dia</span>
            </span>
            {stats.vencidos > 0 && (
              <span className="mt-1 text-[11px] font-medium text-[#c8e6c9]/70">
                {stats.vencidos} vencido(s)
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Screen 2 Signature: 4 Quick Action Tiles */}
      <div className="grid grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => onSetScannerAtivo(!scannerAtivo)}
          aria-pressed={scannerAtivo}
          className="pressable group flex flex-col items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-mid)] rounded-2xl"
        >
          <span
            className={`flex h-14 w-full items-center justify-center rounded-[18px] transition-colors duration-150 ${
              scannerAtivo
                ? "bg-[var(--brand)] text-white shadow-md"
                : "surface-well text-[var(--text-primary)] group-hover:bg-[var(--brand-soft)]"
            }`}
          >
            <Camera className="tile-icon h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-bold text-[var(--text-primary)]">
            {scannerAtivo ? "Fechar QR" : "Ler QR"}
          </span>
        </button>

        <button
          type="button"
          onClick={onIrParaNovoAluno}
          className="pressable group flex flex-col items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-mid)] rounded-2xl"
        >
          <span className="surface-well flex h-14 w-full items-center justify-center rounded-[18px] text-[var(--text-primary)] transition-colors duration-150 group-hover:bg-[var(--brand-soft)]">
            <UserPlus className="tile-icon h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-bold text-[var(--text-primary)]">Novo Aluno</span>
        </button>

        <button
          type="button"
          onClick={onIrParaCaixa}
          className="pressable group flex flex-col items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-mid)] rounded-2xl"
        >
          <span className="surface-well flex h-14 w-full items-center justify-center rounded-[18px] text-[var(--text-primary)] transition-colors duration-150 group-hover:bg-[var(--brand-soft)]">
            <CreditCard className="tile-icon h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-bold text-[var(--text-primary)]">Renovar</span>
        </button>

        <button
          type="button"
          onClick={onIrParaAnalytics}
          className="pressable group flex flex-col items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-mid)] rounded-2xl"
        >
          <span className="surface-well flex h-14 w-full items-center justify-center rounded-[18px] text-[var(--text-primary)] transition-colors duration-150 group-hover:bg-[var(--brand-soft)]">
            <BarChart3 className="tile-icon h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-bold text-[var(--text-primary)]">Análises</span>
        </button>
      </div>

      {/* Live Camera Scanner — entrada e fechamento suaves + lazy loading sob demanda */}
      <AnimatedPresence show={scannerAtivo} variant="slide">
        <Suspense fallback={<QrScannerSkeleton />}>
          <QrScanner active={scannerAtivo} onScan={handleScanQr} />
        </Suspense>
      </AnimatedPresence>

      {/* Busca rápida diretamente no canvas — sem caixa externa */}
      <search>
        <label htmlFor="busca-portaria" className="mb-1.5 block text-xs font-bold text-muted">
          Validar manualmente
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            id="busca-portaria"
            type="search"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome, código QR ou WhatsApp..."
            className="field-input pl-10"
          />
        </div>

        {resultadosBusca.length > 0 && (
          <ul className="mt-2 divide-y divide-[var(--border-color)]">
            {resultadosBusca.map((aluno) => {
              const st = calcularStatusAluno(aluno.data_vencimento, hoje, toleranciaDias);
              return (
                <li
                  key={aluno.id}
                  className="row-interactive flex items-center justify-between gap-2.5 rounded-xl px-1.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="surface-well flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-extrabold text-[var(--brand-ink)]">
                      {aluno.foto_url ? (
                        <img
                          src={aluno.foto_url}
                          alt={aluno.nome}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        obterIniciais(aluno.nome)
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{aluno.nome}</p>
                      <p className="truncate text-xs text-muted">
                        {aluno.codigo_qr} • {formatarDataPt(aluno.data_vencimento)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={processando}
                    onClick={() => {
                      setBusca("");
                      void executarCheckin(aluno);
                    }}
                    className={`pressable shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-white ${
                      st.acessoLiberado
                        ? "bg-[var(--brand)] hover:brightness-110"
                        : "bg-red-600 hover:bg-red-500"
                    }`}
                  >
                    Validar
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </search>

      {erroPortaria && (
        <div
          role="alert"
          className="status-toast rounded-2xl border border-red-500/35 bg-red-500/10 p-4 text-sm font-semibold text-red-700 dark:text-red-300"
        >
          {erroPortaria}
        </div>
      )}

      {/* Cartão Gigante VERDE / VERMELHO / AMARELO com micro-interações de validação */}
      {feedback && (
        <section
          key={feedbackKey}
          aria-live="polite"
          className={`rounded-[28px] border-2 p-6 text-center shadow-lg ${
            feedback.resultado === "liberado"
              ? "feedback-pop border-emerald-600/60 bg-emerald-600/10 dark:border-emerald-500/60 dark:bg-emerald-500/15"
              : feedback.resultado === "liberado_excecao"
                ? "feedback-pop border-amber-500/70 bg-amber-500/12"
                : "feedback-shake border-red-500/70 bg-red-500/10 dark:bg-red-500/15"
          }`}
        >
          <div
            className={`mx-auto mb-3.5 flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 shadow-md ${
              feedback.resultado === "liberado"
                ? "border-emerald-600/50 bg-[var(--brand)] text-white"
                : feedback.resultado === "liberado_excecao"
                  ? "border-amber-500/60 bg-amber-600 text-white"
                  : "border-red-500/60 bg-red-600 text-white"
            }`}
          >
            {feedback.aluno.foto_url ? (
              <img
                src={feedback.aluno.foto_url}
                alt={`Foto de ${feedback.aluno.nome}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-2xl font-extrabold tracking-tight">
                {obterIniciais(feedback.aluno.nome)}
              </span>
            )}
          </div>

          <div className="mb-1.5 flex items-center justify-center gap-2">
            {feedback.resultado === "liberado" && (
              <>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                    <path
                      d="M5 13l4 4L19 7"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="checkmark-path"
                    />
                  </svg>
                </span>
                <span className="text-lg font-black tracking-tight uppercase text-emerald-700 dark:text-emerald-400">
                  Acesso Liberado
                </span>
              </>
            )}
            {feedback.resultado === "bloqueado_vencido" && (
              <>
                <XCircle className="h-7 w-7 text-red-600 dark:text-red-400" aria-hidden="true" />
                <span className="text-lg font-black tracking-tight uppercase text-red-700 dark:text-red-400">
                  Mensalidade Vencida
                </span>
              </>
            )}
            {feedback.resultado === "liberado_excecao" && (
              <>
                <AlertTriangle className="h-7 w-7 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span className="text-lg font-black tracking-tight uppercase text-amber-700 dark:text-amber-400">
                  Liberado por Exceção
                </span>
              </>
            )}
          </div>

          <h3 className="text-2xl font-extrabold tracking-tight">{feedback.aluno.nome}</h3>
          <p className="mt-1 text-xs font-medium text-muted">
            {feedback.aluno.codigo_qr} • Vencimento:{" "}
            <strong className="text-[var(--text-primary)]">{formatarDataPt(feedback.dataVencimento)}</strong>
            {feedback.diasAtraso > 0 && ` (${feedback.diasAtraso} dia(s) em atraso)`}
          </p>

          {feedback.resultado === "bloqueado_vencido" && (
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => onAbrirPagamentoAluno(feedback.aluno.id)}
                className="pressable pressable-lift flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110"
              >
                <CreditCard className="h-4 w-4" aria-hidden="true" />
                Registar Pagamento {planoDoFeedback ? `(${formatarKwanza(planoDoFeedback.valor_kz)})` : ""}
              </button>
              <button
                type="button"
                onClick={() => setExcecaoOpen(true)}
                className="pressable flex items-center justify-center gap-2 rounded-xl border border-amber-600/50 bg-amber-500/15 px-4 py-2.5 text-sm font-bold text-amber-800 hover:bg-amber-500/25 dark:text-amber-300"
              >
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Liberar Exceção
              </button>
            </div>
          )}
        </section>
      )}

      {/* Screen 2 Signature: Recent Activity List diretamente no canvas limpo */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-base font-extrabold tracking-tight">Últimos Registos</h3>
          <button
            type="button"
            onClick={onIrParaAnalytics}
            className="pressable inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-muted hover:text-[var(--text-primary)]"
          >
            <span>Ver tudo</span>
            <ArrowRight className="arrow-nudge h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div>
          {checkins.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Nenhum check-in registado ainda.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-color)]/75">
              {checkins.slice(0, 8).map((c) => {
                const nomeAluno = c.aluno?.nome ?? "Aluno";
                const liberado = c.resultado === "liberado";
                const excecao = c.resultado === "liberado_excecao";
                const statusLabel = liberado
                  ? "Acesso liberado"
                  : excecao
                    ? "Liberado por exceção"
                    : "Acesso bloqueado";
                return (
                  <li
                    key={c.id}
                    className="row-interactive -mx-2 flex items-center justify-between gap-3 rounded-2xl px-2 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-extrabold ${
                          liberado
                            ? "bg-[var(--brand-soft)] text-[var(--brand-ink)]"
                            : excecao
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              : "bg-red-500/12 text-red-700 dark:text-red-300"
                        }`}
                      >
                        {c.aluno?.foto_url ? (
                          <img
                            src={c.aluno.foto_url}
                            alt={nomeAluno}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          obterIniciais(nomeAluno)
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">{nomeAluno}</p>
                        <p className="truncate text-xs text-muted">
                          {c.motivo_excecao
                            ? `Exceção: ${c.motivo_excecao}`
                            : (c.aluno?.codigo_qr ?? "Portaria QR")}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="tabular-nums text-xs font-medium text-muted">
                        {formatarHoraLuanda(c.created_at)}
                      </span>
                      <span
                        title={statusLabel}
                        className={`inline-flex items-center justify-center ${
                          liberado
                            ? "text-emerald-600 dark:text-emerald-400"
                            : excecao
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-red-600 dark:text-red-400"
                        }`}
                      >
                        {liberado ? (
                          <CheckCircle2 className="h-[19px] w-[19px]" aria-hidden="true" />
                        ) : excecao ? (
                          <AlertTriangle className="h-[19px] w-[19px]" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-[19px] w-[19px]" aria-hidden="true" />
                        )}
                        <span className="visually-hidden">{statusLabel}</span>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <ModalDialog
        open={excecaoOpen}
        title="Liberar Exceção"
        subtitle="Esta entrada será auditada no Fecho Noturno das 21h30"
        onClose={() => setExcecaoOpen(false)}
      >
        <form onSubmit={handleLiberarExcecao} className="space-y-4">
          <div>
            <label htmlFor="motivo-excecao" className="mb-1 block text-sm font-bold">
              Motivo obrigatório
            </label>
            <span id="motivo-hint" className="mb-1.5 block text-xs text-muted">
              Ex.: Comprovativo bancário a compensar amanhã / autorizado pelo dono
            </span>
            <input
              id="motivo-excecao"
              type="text"
              required
              minLength={3}
              maxLength={300}
              aria-describedby="motivo-hint"
              value={motivoExcecao}
              onChange={(e) => setMotivoExcecao(e.target.value)}
              className="field-input"
              placeholder="Escreva o motivo..."
            />
            <div className="field-error-msg">
              <span role="img" aria-label="Erro">
                ❌
              </span>{" "}
              Informe pelo menos 3 caracteres.
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setExcecaoOpen(false)}
              className="pressable surface-well rounded-xl px-4 py-2.5 text-sm font-bold text-muted"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={processando}
              className="pressable rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-amber-500 disabled:opacity-50"
            >
              Confirmar
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
