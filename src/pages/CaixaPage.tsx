import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronsUpDown,
  CreditCard,
  Eye,
  EyeOff,
  FileCheck2,
  Landmark,
  Loader2,
  Search,
  Smartphone,
  TrendingUp,
  Upload,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { type FormEvent, useEffect, useId, useMemo, useState } from "react";
import { AnimatedPresence } from "../components/AnimatedPresence";
import { ModalDialog } from "../components/ModalDialog";
import { PlanSelector } from "../components/PlanSelector";
import { ToastBanner } from "../components/ToastBanner";
import type { RegistrarPagamentoInput } from "../hooks/useAcessoGym";
import { useCountUp } from "../hooks/useCountUp";
import {
  calcularNovoVencimento,
  calcularResumoCaixa,
  calcularStatusAluno,
  formatarDataPt,
  formatarHoraLuanda,
  formatarKwanza,
  hojeLuandaIso,
  obterIniciais,
} from "../lib/angola";
import type { Aluno, Pagamento, PaymentMethod, Plano } from "../types/database";

interface CaixaPageProps {
  alunos: Aluno[];
  planos: Plano[];
  pagamentos: Pagamento[];
  alunoInicialId: string | null;
  onLimparAlunoInicial: () => void;
  onRegistrarPagamento: (input: RegistrarPagamentoInput) => Promise<string>;
}

const METODOS_PAGAMENTO: ReadonlyArray<{
  id: PaymentMethod;
  label: string;
  dotColor: string;
}> = [
  { id: "express", label: "MCX Express", dotColor: "#16402B" },
  { id: "dinheiro", label: "Dinheiro", dotColor: "#40916C" },
  { id: "tpa", label: "TPA", dotColor: "#74C69D" },
  { id: "transferencia", label: "IBAN", dotColor: "#A6B5AA" },
];

const LABELS_METODO: Record<PaymentMethod, string> = {
  express: "MCX Express",
  dinheiro: "Dinheiro",
  tpa: "TPA",
  transferencia: "IBAN",
};

const ICONES_METODO = {
  express: Smartphone,
  dinheiro: Banknote,
  tpa: CreditCard,
  transferencia: Landmark,
} as const;

function formatarTamanhoArquivo(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CaixaPage({
  alunos,
  planos,
  pagamentos,
  alunoInicialId,
  onLimparAlunoInicial,
  onRegistrarPagamento,
}: CaixaPageProps) {
  const formHeadingId = useId();
  const [alunoId, setAlunoId] = useState(alunoInicialId ?? alunos[0]?.id ?? "");
  const [planoId, setPlanoId] = useState(planos[0]?.id ?? "");
  const [metodo, setMetodo] = useState<PaymentMethod>("express");
  const [comprovativoFile, setComprovativoFile] = useState<File | null>(null);
  const [ocultarSaldo, setOcultarSaldo] = useState(false);
  const [seletorAlunoOpen, setSeletorAlunoOpen] = useState(false);
  const [buscaAluno, setBuscaAluno] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (alunoInicialId) {
      setAlunoId(alunoInicialId);
      const aluno = alunos.find((a) => a.id === alunoInicialId);
      if (aluno?.plano_id) setPlanoId(aluno.plano_id);
      onLimparAlunoInicial();
    }
  }, [alunoInicialId, alunos, onLimparAlunoInicial]);

  const hoje = hojeLuandaIso();
  const resumo = calcularResumoCaixa(pagamentos);
  const totalAnim = useCountUp(resumo.totalGeral);
  const dinheiroAnim = useCountUp(resumo.dinheiro);
  const digitalAnim = useCountUp(resumo.digital);
  const pctDigital = resumo.totalGeral > 0 ? Math.round((resumo.digital / resumo.totalGeral) * 100) : 0;

  const alunoSelecionado = useMemo(
    () => alunos.find((a) => a.id === alunoId) ?? alunos[0] ?? null,
    [alunos, alunoId],
  );

  const planoSelecionado = useMemo(
    () => planos.find((p) => p.id === planoId) ?? planos[0] ?? null,
    [planos, planoId],
  );

  const statusAlunoSelecionado = useMemo(() => {
    if (!alunoSelecionado) return null;
    return calcularStatusAluno(alunoSelecionado.data_vencimento, hoje, 0);
  }, [alunoSelecionado, hoje]);

  const novaValidadePreview = useMemo(() => {
    if (!alunoSelecionado || !planoSelecionado) return null;
    return calcularNovoVencimento(alunoSelecionado.data_vencimento, planoSelecionado.duracao_dias, hoje);
  }, [alunoSelecionado, planoSelecionado, hoje]);

  const alunosOrdenadosBusca = useMemo(() => {
    const q = buscaAluno.trim().toLowerCase();
    return [...alunos]
      .filter((a) => {
        if (!q) return true;
        return (
          a.nome.toLowerCase().includes(q) ||
          a.codigo_qr.toLowerCase().includes(q) ||
          a.whatsapp.includes(q.replace(/\D/g, ""))
        );
      })
      .sort((a, b) => {
        const stA = calcularStatusAluno(a.data_vencimento, hoje, 0);
        const stB = calcularStatusAluno(b.data_vencimento, hoje, 0);
        const rank = { vencido: 0, vence_breve: 1, ativo: 2 };
        if (rank[stA.estado] !== rank[stB.estado]) return rank[stA.estado] - rank[stB.estado];
        return a.nome.localeCompare(b.nome);
      });
  }, [alunos, buscaAluno, hoje]);

  const valorPlanoAnim = useCountUp(planoSelecionado?.valor_kz ?? 0, 260);

  const selecionarAluno = (aluno: Aluno) => {
    setAlunoId(aluno.id);
    if (aluno.plano_id && planos.some((p) => p.id === aluno.plano_id)) {
      setPlanoId(aluno.plano_id);
    }
    setBuscaAluno("");
    setSeletorAlunoOpen(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!alunoSelecionado || !planoSelecionado) return;
    setErro(null);
    setSucesso(null);
    setSalvando(true);
    try {
      const novoVenc = await onRegistrarPagamento({
        alunoId: alunoSelecionado.id,
        planoId: planoSelecionado.id,
        metodo,
        comprovativoFile,
      });
      setComprovativoFile(null);
      setSucesso(
        `Pagamento registado! ${alunoSelecionado.nome} renovado e ativo até ${formatarDataPt(novoVenc)}.`,
      );
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao registar pagamento.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Screen 2 Signature: Deep Forest Green Total Balance Card with Eye Privacy Toggle */}
      <section className="surface-hero relative overflow-hidden rounded-[28px] p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/14 text-[#b7e4c7]">
              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-xs font-semibold text-[#d8f3dc]/90">Caixa Registado</span>
            <button
              type="button"
              onClick={() => setOcultarSaldo((v) => !v)}
              aria-label={ocultarSaldo ? "Mostrar valores do caixa" : "Ocultar valores do caixa"}
              aria-pressed={ocultarSaldo}
              className="pressable rounded-full p-1.5 text-[#c8e6c9]/80 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#b7e4c7]"
            >
              {ocultarSaldo ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <div aria-hidden="true" className="flex items-end gap-1 opacity-85">
            <span className="h-2.5 w-1 rounded-full bg-[#b7e4c7]/55" />
            <span className="h-4 w-1 rounded-full bg-[#b7e4c7]/80" />
            <span className="h-5 w-1 rounded-full bg-[#d8f3dc]" />
          </div>
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p
              data-masked={ocultarSaldo}
              className="privacy-value tabular-nums text-[2rem] leading-none font-extrabold tracking-tight text-white"
            >
              {ocultarSaldo ? "•••••• Kz" : formatarKwanza(totalAnim)}
            </p>
            <p className="mt-1.5 text-xs font-medium text-[#c8e6c9]/75">
              {pagamentos.length} pagamento(s) registado(s)
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#224e38] px-2.5 py-1 text-[11px] font-bold text-[#a8e0b7]">
              <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{pctDigital}% digital</span>
            </span>
            <span className="mt-1 text-[11px] text-[#c8e6c9]/70">Registo imutável</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-3.5">
          <div className="rounded-2xl bg-white/[0.07] px-3 py-2">
            <p className="text-[11px] font-medium text-[#c8e6c9]/75">Dinheiro Vivo</p>
            <p
              data-masked={ocultarSaldo}
              className="privacy-value tabular-nums mt-0.5 text-sm font-extrabold text-white"
            >
              {ocultarSaldo ? "•••• Kz" : formatarKwanza(dinheiroAnim)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.07] px-3 py-2">
            <p className="text-[11px] font-medium text-[#c8e6c9]/75">TPA / Transf / Express</p>
            <p
              data-masked={ocultarSaldo}
              className="privacy-value tabular-nums mt-0.5 text-sm font-extrabold text-[#b7e4c7]"
            >
              {ocultarSaldo ? "•••• Kz" : formatarKwanza(digitalAnim)}
            </p>
          </div>
        </div>
      </section>

      {/* Formulário de renovação — limpo e direto */}
      <section className="pt-1">
        <h3 id={formHeadingId} className="mb-3.5 text-base font-extrabold tracking-tight">
          Registar Mensalidade
        </h3>

        <form onSubmit={handleSubmit} aria-labelledby={formHeadingId} className="space-y-4">
          {/* 1. ALUNO — Interactive Student Row (flat soft fill, no heavy box border) */}
          <div>
            <span className="mb-2 block text-[11px] font-extrabold tracking-wider text-muted uppercase">
              Aluno
            </span>
            {alunoSelecionado ? (
              <button
                type="button"
                onClick={() => setSeletorAlunoOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={seletorAlunoOpen}
                className="pressable surface-well flex w-full items-center justify-between gap-3 rounded-2xl p-3 text-left hover:bg-[var(--brand-soft)]/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-mid)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-extrabold ${
                      statusAlunoSelecionado?.estado === "vencido"
                        ? "bg-red-500/12 text-red-700 dark:text-red-300"
                        : statusAlunoSelecionado?.estado === "vence_breve"
                          ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          : "bg-[var(--brand-soft)] text-[var(--brand-ink)]"
                    }`}
                  >
                    {alunoSelecionado.foto_url ? (
                      <img
                        src={alunoSelecionado.foto_url}
                        alt={alunoSelecionado.nome}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      obterIniciais(alunoSelecionado.nome)
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-extrabold text-[var(--text-primary)]">
                        {alunoSelecionado.nome}
                      </p>
                      {statusAlunoSelecionado && (
                        <span
                          className={`tabular-nums inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            statusAlunoSelecionado.estado === "vencido"
                              ? "bg-red-500/12 text-red-700 dark:text-red-300"
                              : statusAlunoSelecionado.estado === "vence_breve"
                                ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                : "bg-emerald-600/12 text-emerald-800 dark:bg-emerald-500/18 dark:text-emerald-300"
                          }`}
                        >
                          {statusAlunoSelecionado.estado === "vencido"
                            ? `-${statusAlunoSelecionado.diasAtraso}d`
                            : statusAlunoSelecionado.estado === "vence_breve"
                              ? `${statusAlunoSelecionado.diasRestantes}d`
                              : "Ativo"}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-muted">
                      {alunoSelecionado.codigo_qr} •{" "}
                      <span className="tabular-nums">{formatarDataPt(alunoSelecionado.data_vencimento)}</span>
                    </p>
                  </div>
                </div>

                <span className="surface-card flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted">
                  <ChevronsUpDown className="h-4 w-4" aria-hidden="true" />
                </span>
              </button>
            ) : (
              <p className="rounded-2xl border border-dashed border-[var(--border-color)] p-4 text-center text-xs text-muted">
                Cadastre um aluno primeiro para registar pagamentos.
              </p>
            )}
          </div>

          {/* 2. PLANO — Mesma disposição do cadastro de alunos (UI coerente) */}
          <PlanSelector
            planos={planos}
            value={planoSelecionado?.id ?? planoId}
            onChange={setPlanoId}
            name="plano_id"
            idPrefix="caixa-plano"
            legend="Plano"
            legendVariant="uppercase"
          />

          {/* 3. FORMA DE PAGAMENTO — Minimalismo do estilo das Análises (2x2 com pontos orgânicos) */}
          <fieldset>
            <legend className="mb-2 text-[11px] font-extrabold tracking-wider text-muted uppercase">
              Forma de pagamento
            </legend>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {METODOS_PAGAMENTO.map((item) => {
                const ativo = metodo === item.id;
                const radioId = `caixa-metodo-${item.id}`;
                return (
                  <div key={item.id} className="relative">
                    <input
                      id={radioId}
                      type="radio"
                      name="metodo"
                      value={item.id}
                      checked={ativo}
                      onChange={() => setMetodo(item.id)}
                      className="radio-card-input visually-hidden"
                    />
                    <label
                      htmlFor={radioId}
                      className={`radio-card-label pressable flex h-10 cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 transition-[background-color,color,transform] duration-150 ${
                        ativo
                          ? "bg-[var(--brand-soft)] text-[var(--text-primary)]"
                          : "bg-transparent text-muted hover:bg-[var(--bg-well)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.dotColor }}
                        />
                        <span
                          className={`truncate text-[13px] ${
                            ativo ? "font-extrabold text-[var(--text-primary)]" : "font-medium"
                          }`}
                        >
                          {item.label}
                        </span>
                      </span>
                      {ativo && (
                        <Check
                          className="icon-pop h-3.5 w-3.5 shrink-0 stroke-[2.8] text-[var(--brand-ink)]"
                          aria-hidden="true"
                        />
                      )}
                    </label>
                  </div>
                );
              })}
            </div>
          </fieldset>

          {/* 4. COMPROVATIVO — Entrada e saída suaves ao alternar método digital */}
          <AnimatedPresence show={metodo === "transferencia" || metodo === "express"} variant="slide">
            <div>
              <span className="mb-2 block text-[11px] font-extrabold tracking-wider text-muted uppercase">
                Comprovativo (opcional)
              </span>

              {comprovativoFile ? (
                <div className="surface-insight flex items-center justify-between gap-3 rounded-[18px] px-3.5 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--brand)] text-white">
                      <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[var(--text-primary)]">
                        {comprovativoFile.name}
                      </p>
                      <p className="tabular-nums text-[11px] font-medium text-muted">
                        {formatarTamanhoArquivo(comprovativoFile.size)} • Pronto para enviar
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setComprovativoFile(null)}
                    aria-label="Remover comprovativo anexado"
                    className="pressable flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-muted hover:text-[var(--text-primary)] dark:bg-white/[0.08]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="caixa-comprovativo"
                  className="pressable surface-well flex cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-[var(--border-input)] px-3.5 py-2.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--brand-mid)] hover:bg-[var(--brand-soft)]/70"
                >
                  <Upload className="h-4 w-4 shrink-0 text-[var(--brand-mid)]" aria-hidden="true" />
                  <span className="truncate">Anexar comprovativo (foto ou PDF)</span>
                </label>
              )}

              <input
                id="caixa-comprovativo"
                name="comprovativo"
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setComprovativoFile(e.target.files?.[0] ?? null)}
                className="visually-hidden"
              />
            </div>
          </AnimatedPresence>

          {/* 5. LIVE RENEWAL PREVIEW STRIP */}
          {alunoSelecionado && planoSelecionado && novaValidadePreview && (
            <div className="surface-insight flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <CalendarCheck2 className="h-4 w-4 shrink-0 text-[var(--brand-mid)]" aria-hidden="true" />
                <span className="text-xs font-medium text-muted">
                  Válido até{" "}
                  <strong className="tabular-nums text-[var(--text-primary)]">
                    {formatarDataPt(novaValidadePreview)}
                  </strong>
                </span>
              </div>
              <strong className="tabular-nums text-sm font-extrabold text-[var(--brand-ink)]">
                {formatarKwanza(valorPlanoAnim)}
              </strong>
            </div>
          )}

          <ToastBanner message={sucesso} onDismiss={() => setSucesso(null)} />

          {erro && (
            <div
              role="alert"
              className="status-toast rounded-xl bg-red-500/12 p-3 text-sm font-semibold text-red-700 dark:text-red-300"
            >
              {erro}
            </div>
          )}

          {/* 6. COMPACT-WIDTH CENTERED PAY CTA */}
          <div className="flex justify-center pt-1">
            <button
              type="submit"
              disabled={salvando || !alunoSelecionado || !planoSelecionado}
              className="pressable pressable-lift inline-flex min-w-[220px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-7 py-3 text-sm font-extrabold text-white shadow-[0_8px_18px_-8px_rgba(18,53,36,0.45)] hover:brightness-110 disabled:opacity-45"
            >
              {salvando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span className="tabular-nums">
                {salvando
                  ? "A confirmar..."
                  : planoSelecionado
                    ? `Confirmar ${formatarKwanza(planoSelecionado.valor_kz)}`
                    : "Confirmar pagamento"}
              </span>
              {!salvando && <ArrowRight className="arrow-nudge h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </form>
      </section>

      {/* Screen 2 Signature: Recent Transactions List diretamente no canvas limpo */}
      <section className="pt-2">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-base font-extrabold tracking-tight">Últimos Pagamentos</h3>
          <span className="tabular-nums text-xs font-bold text-muted">{pagamentos.length} total</span>
        </div>

        <div>
          {pagamentos.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Ainda sem pagamentos registados.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-color)]/75">
              {pagamentos.slice(0, 12).map((p) => {
                const MethodIcon = ICONES_METODO[p.metodo];
                return (
                  <li
                    key={p.id}
                    className="row-interactive -mx-2 flex items-center justify-between gap-3 rounded-2xl px-2 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand-ink)]">
                        <MethodIcon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">{p.aluno?.nome ?? "Aluno"}</p>
                        <p className="truncate text-xs text-muted">
                          {LABELS_METODO[p.metodo]}
                          {p.plano?.nome ? ` • ${p.plano.nome}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <strong
                        data-masked={ocultarSaldo}
                        className="privacy-value tabular-nums block text-sm font-extrabold text-[var(--brand-ink)]"
                      >
                        {ocultarSaldo ? "••••" : `+${formatarKwanza(p.valor_kz)}`}
                      </strong>
                      <span className="tabular-nums text-[11px] font-medium text-muted">
                        {formatarHoraLuanda(p.created_at)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Searchable Student Picker Modal (replaces clipped native <select>) */}
      <ModalDialog
        open={seletorAlunoOpen}
        title="Selecionar Aluno"
        subtitle="Alunos vencidos aparecem no topo para renovação rápida"
        onClose={() => setSeletorAlunoOpen(false)}
      >
        <div className="space-y-3">
          <search>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
                value={buscaAluno}
                onChange={(e) => setBuscaAluno(e.target.value)}
                placeholder="Pesquisar por nome, QR ou WhatsApp..."
                className="field-input pl-10"
              />
            </div>
          </search>

          {alunosOrdenadosBusca.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Nenhum aluno encontrado.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-color)]/70">
              {alunosOrdenadosBusca.map((aluno) => {
                const st = calcularStatusAluno(aluno.data_vencimento, hoje, 0);
                const selecionado = aluno.id === alunoSelecionado?.id;
                const vencido = st.estado === "vencido";
                const breve = st.estado === "vence_breve";
                return (
                  <li key={aluno.id}>
                    <button
                      type="button"
                      onClick={() => selecionarAluno(aluno)}
                      className={`row-interactive flex w-full items-center justify-between gap-3 rounded-2xl px-2.5 py-3 text-left ${
                        selecionado ? "bg-[var(--brand-soft)]" : ""
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-extrabold ${
                            vencido
                              ? "bg-red-500/12 text-red-700 dark:text-red-300"
                              : breve
                                ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                : "bg-[var(--brand-soft)] text-[var(--brand-ink)]"
                          }`}
                        >
                          {aluno.foto_url ? (
                            <img
                              src={aluno.foto_url}
                              alt={aluno.nome}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            obterIniciais(aluno.nome)
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                            {aluno.nome}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {aluno.codigo_qr} •{" "}
                            <span className="tabular-nums">{formatarDataPt(aluno.data_vencimento)}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`tabular-nums inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            vencido
                              ? "bg-red-500/12 text-red-700 dark:text-red-300"
                              : breve
                                ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                : "bg-emerald-600/12 text-emerald-800 dark:bg-emerald-500/18 dark:text-emerald-300"
                          }`}
                        >
                          {vencido ? (
                            <XCircle className="h-3 w-3" aria-hidden="true" />
                          ) : breve ? (
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          )}
                          {vencido ? `-${st.diasAtraso}d` : breve ? `${st.diasRestantes}d` : "Ativo"}
                        </span>
                        {selecionado && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand)] text-white">
                            <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </ModalDialog>
    </div>
  );
}
