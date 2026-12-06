import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  MessageCircle,
  Pencil,
  Plus,
  QrCode,
  Search,
  Send,
  TrendingUp,
  Users,
  UserX,
  X,
  XCircle,
} from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { ModalDialog } from "../components/ModalDialog";
import { PlanSelector } from "../components/PlanSelector";
import { SegmentedControl, type SegmentedOption } from "../components/SegmentedControl";
import { ToastBanner } from "../components/ToastBanner";
import type { EditarAlunoInput, NovoAlunoInput } from "../hooks/useAcessoGym";
import { useCountUp } from "../hooks/useCountUp";
import {
  alunoEstaSumido,
  calcularStatusAluno,
  formatarDataPt,
  formatarWhatsappVisual,
  hojeLuandaIso,
  obterIniciais,
  qrCodeImageUrl,
} from "../lib/angola";
import type { Aluno, Perfil, Plano } from "../types/database";

export type FiltroAluno = "todos" | "ativos" | "vence_breve" | "vencidos" | "sumidos";

interface AlunosPageProps {
  perfilRole: Perfil["role"];
  alunos: Aluno[];
  planos: Plano[];
  toleranciaDias: number;
  filtroInicial?: FiltroAluno | null;
  onLimparFiltroInicial?: () => void;
  abrirNovoModalSignal?: number;
  onCriarAluno: (
    input: NovoAlunoInput,
  ) => Promise<{ aluno: Aluno; whatsappEnviado: boolean; aviso?: string }>;
  onAtualizarAluno: (alunoId: string, input: EditarAlunoInput) => Promise<Aluno>;
  onEnviarWhatsapp: (tipo: "cartao_qr" | "cobranca_manual", alunoId: string) => Promise<unknown>;
  onAbrirPagamentoAluno: (alunoId: string) => void;
}

export function AlunosPage({
  perfilRole,
  alunos,
  planos,
  toleranciaDias,
  filtroInicial,
  onLimparFiltroInicial,
  abrirNovoModalSignal = 0,
  onCriarAluno,
  onAtualizarAluno,
  onEnviarWhatsapp,
  onAbrirPagamentoAluno,
}: AlunosPageProps) {
  const podeDesativar = perfilRole === "dono" || perfilRole === "superadmin";
  const [filtro, setFiltro] = useState<FiltroAluno>(filtroInicial ?? "todos");
  const [busca, setBusca] = useState("");
  const [modalNovo, setModalNovo] = useState(false);
  const [alunoSelecionado, setAlunoSelecionado] = useState<Aluno | null>(null);
  const [alunoEditando, setAlunoEditando] = useState<Aluno | null>(null);
  const [editNome, setEditNome] = useState("");
  const [editWhatsapp, setEditWhatsapp] = useState("");
  const [editPlanoId, setEditPlanoId] = useState("");
  const [editFotoFile, setEditFotoFile] = useState<File | null>(null);
  const [editRemoverFoto, setEditRemoverFoto] = useState(false);
  const [confirmarDesativar, setConfirmarDesativar] = useState(false);
  const [erroEdit, setErroEdit] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [planoId, setPlanoId] = useState(planos[0]?.id ?? "");
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [enviarQrWhatsapp, setEnviarQrWhatsapp] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [mensagemStatus, setMensagemStatus] = useState<string | null>(null);
  const [erroForm, setErroForm] = useState<string | null>(null);

  useEffect(() => {
    if (filtroInicial) {
      setFiltro(filtroInicial);
      onLimparFiltroInicial?.();
    }
  }, [filtroInicial, onLimparFiltroInicial]);

  useEffect(() => {
    if (abrirNovoModalSignal > 0) {
      setPlanoId(planos[0]?.id ?? "");
      setErroForm(null);
      setModalNovo(true);
    }
  }, [abrirNovoModalSignal, planos]);

  useEffect(() => {
    if (alunoSelecionado) {
      setCopiado(false);
    }
  }, [alunoSelecionado]);

  const fotoPreviewUrl = useMemo(() => (fotoFile ? URL.createObjectURL(fotoFile) : null), [fotoFile]);

  useEffect(() => {
    return () => {
      if (fotoPreviewUrl) URL.revokeObjectURL(fotoPreviewUrl);
    };
  }, [fotoPreviewUrl]);

  const editFotoPreviewUrl = useMemo(
    () => (editFotoFile ? URL.createObjectURL(editFotoFile) : null),
    [editFotoFile],
  );

  useEffect(() => {
    return () => {
      if (editFotoPreviewUrl) URL.revokeObjectURL(editFotoPreviewUrl);
    };
  }, [editFotoPreviewUrl]);

  const abrirEdicaoAluno = (aluno: Aluno) => {
    setAlunoSelecionado(null);
    setAlunoEditando(aluno);
    setEditNome(aluno.nome);
    setEditWhatsapp(
      aluno.whatsapp.startsWith("244") && aluno.whatsapp.length === 12
        ? aluno.whatsapp.slice(3)
        : aluno.whatsapp,
    );
    setEditPlanoId(aluno.plano_id ?? planos[0]?.id ?? "");
    setEditFotoFile(null);
    setEditRemoverFoto(false);
    setConfirmarDesativar(false);
    setErroEdit(null);
  };

  const handleSalvarEdicao = async (e: FormEvent) => {
    e.preventDefault();
    if (!alunoEditando) return;
    setSalvando(true);
    setErroEdit(null);
    try {
      const updated = await onAtualizarAluno(alunoEditando.id, {
        nome: editNome.trim(),
        whatsapp: editWhatsapp.trim(),
        planoId: editPlanoId || null,
        fotoFile: editFotoFile,
        removerFoto: editRemoverFoto,
      });
      setMensagemStatus(`Dados de ${updated.nome} atualizados com sucesso.`);
      setAlunoEditando(null);
    } catch (err) {
      setErroEdit(err instanceof Error ? err.message : "Erro ao atualizar aluno.");
    } finally {
      setSalvando(false);
    }
  };

  const handleDesativarAluno = async () => {
    if (!alunoEditando) return;
    setSalvando(true);
    setErroEdit(null);
    try {
      const nomeRemovido = alunoEditando.nome;
      await onAtualizarAluno(alunoEditando.id, { ativo: false });
      setMensagemStatus(`Aluno ${nomeRemovido} desativado. Histórico mantido no caixa.`);
      setAlunoEditando(null);
    } catch (err) {
      setErroEdit(err instanceof Error ? err.message : "Erro ao desativar aluno.");
    } finally {
      setSalvando(false);
    }
  };

  const hoje = hojeLuandaIso();

  const contagens = useMemo(() => {
    let ativos = 0;
    let venceBreve = 0;
    let vencidos = 0;
    let sumidos = 0;
    for (const a of alunos) {
      const st = calcularStatusAluno(a.data_vencimento, hoje, toleranciaDias);
      if (st.estado === "vencido") {
        vencidos++;
      } else {
        ativos++;
        if (st.estado === "vence_breve") venceBreve++;
        if (alunoEstaSumido(a.ultimo_checkin)) sumidos++;
      }
    }
    return { todos: alunos.length, ativos, vence_breve: venceBreve, vencidos, sumidos };
  }, [alunos, hoje, toleranciaDias]);

  const totalAlunosAnim = useCountUp(contagens.todos);
  const taxaEmDia = contagens.todos > 0 ? Math.round((contagens.ativos / contagens.todos) * 100) : 100;

  const opcoesFiltro = useMemo<ReadonlyArray<SegmentedOption<FiltroAluno>>>(
    () => [
      { value: "todos", label: "Todos", count: contagens.todos },
      { value: "ativos", label: "Ativos", count: contagens.ativos },
      { value: "vence_breve", label: "≤ 3 dias", count: contagens.vence_breve },
      { value: "vencidos", label: "Vencidos", count: contagens.vencidos },
      { value: "sumidos", label: "Sumidos", count: contagens.sumidos },
    ],
    [contagens],
  );

  const alunosFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return alunos.filter((a) => {
      const st = calcularStatusAluno(a.data_vencimento, hoje, toleranciaDias);
      if (filtro === "ativos" && st.estado === "vencido") return false;
      if (filtro === "vence_breve" && st.estado !== "vence_breve") return false;
      if (filtro === "vencidos" && st.estado !== "vencido") return false;
      if (filtro === "sumidos" && (st.estado === "vencido" || !alunoEstaSumido(a.ultimo_checkin)))
        return false;
      if (
        q &&
        !a.nome.toLowerCase().includes(q) &&
        !a.codigo_qr.toLowerCase().includes(q) &&
        !a.whatsapp.includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [alunos, busca, filtro, hoje, toleranciaDias]);

  const handleCriar = async (e: FormEvent) => {
    e.preventDefault();
    setErroForm(null);
    setSalvando(true);
    try {
      const res = await onCriarAluno({
        nome,
        whatsapp,
        planoId: planoId || planos[0]?.id || "",
        fotoFile,
        enviarQrWhatsapp,
      });
      setModalNovo(false);
      setNome("");
      setWhatsapp("");
      setFotoFile(null);
      setAlunoSelecionado(res.aluno);
      setMensagemStatus(
        res.whatsappEnviado
          ? "Aluno cadastrado e Cartão QR enviado no WhatsApp!"
          : res.aviso || "Aluno cadastrado com sucesso!",
      );
    } catch (err) {
      setErroForm(err instanceof Error ? err.message : "Erro ao cadastrar aluno.");
    } finally {
      setSalvando(false);
    }
  };

  const handleDisparoWhatsapp = async (tipo: "cartao_qr" | "cobranca_manual", aluno: Aluno) => {
    setMensagemStatus(null);
    setSalvando(true);
    try {
      await onEnviarWhatsapp(tipo, aluno.id);
      setMensagemStatus(
        tipo === "cartao_qr"
          ? `Cartão QR enviado para ${aluno.nome} no WhatsApp!`
          : `Lembrete de mensalidade enviado para ${aluno.nome}!`,
      );
    } catch (err) {
      setMensagemStatus(err instanceof Error ? err.message : "Falha no envio.");
    } finally {
      setSalvando(false);
    }
  };

  const handleCopiarQr = async (codigo: string) => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1800);
    } catch {
      // Clipboard indisponível em contexto sem permissão
    }
  };

  return (
    <div className="space-y-4">
      {/* Hero Verde Floresta — mesma linguagem visual da Portaria e Caixa */}
      <section className="surface-hero relative overflow-hidden rounded-[28px] p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/14 text-[#b7e4c7]">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-xs font-semibold text-[#d8f3dc]/90">Gestão de Alunos</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setPlanoId(planos[0]?.id ?? "");
              setErroForm(null);
              setModalNovo(true);
            }}
            className="pressable flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-[#f5f5f0] px-3 py-1.5 text-xs font-extrabold text-[#102f20] shadow-xs hover:bg-white focus-visible:outline-2 focus-visible:outline-[#b7e4c7]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Novo Aluno
          </button>
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="tabular-nums text-[2.35rem] leading-none font-extrabold tracking-tight text-white">
                {totalAlunosAnim}
              </span>
              <span className="text-sm font-semibold text-[#c8e6c9]/80">
                {contagens.todos === 1 ? "aluno" : "alunos"}
              </span>
            </div>
            <p className="mt-1.5 text-xs font-medium text-[#c8e6c9]/75">
              <strong className="tabular-nums text-white">{contagens.ativos}</strong> ativo(s)
              {contagens.vence_breve > 0 ? ` • ${contagens.vence_breve} vence(m) em breve` : ""}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#224e38] px-2.5 py-1 text-[11px] font-bold text-[#a8e0b7]">
              <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{taxaEmDia}% em dia</span>
            </span>
            <span className="mt-1 text-[11px] font-medium text-[#c8e6c9]/70">
              {contagens.vencidos > 0 ? `${contagens.vencidos} vencido(s)` : "Todos em dia"}
            </span>
          </div>
        </div>
      </section>

      <ToastBanner message={mensagemStatus} onDismiss={() => setMensagemStatus(null)} />

      {/* Screen 3 Signature: Sliding Forest Pill Filter Bar */}
      <SegmentedControl
        options={opcoesFiltro}
        value={filtro}
        onChange={setFiltro}
        ariaLabel="Filtrar lista de alunos"
      />

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          enterKeyHint="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Filtrar por nome, QR ou WhatsApp..."
          className="field-input pl-10"
        />
      </div>

      {/* Lista de Alunos diretamente no canvas limpo */}
      <div>
        {alunosFiltrados.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">Nenhum aluno encontrado neste filtro.</p>
        ) : (
          <ul className="divide-y divide-[var(--border-color)]/75">
            {alunosFiltrados.map((aluno) => {
              const st = calcularStatusAluno(aluno.data_vencimento, hoje, toleranciaDias);
              const vencido = st.estado === "vencido";
              const breve = st.estado === "vence_breve";
              return (
                <li
                  key={aluno.id}
                  className="row-interactive -mx-2 flex items-center justify-between gap-3 rounded-2xl px-2 py-3.5"
                >
                  <button
                    type="button"
                    onClick={() => setAlunoSelecionado(aluno)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[var(--brand-mid)] rounded-xl"
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-extrabold ${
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
                        {formatarWhatsappVisual(aluno.whatsapp)} • Vence{" "}
                        {formatarDataPt(aluno.data_vencimento)}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`tabular-nums inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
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
                    <button
                      type="button"
                      onClick={() => setAlunoSelecionado(aluno)}
                      aria-label={`Ver Cartão QR de ${aluno.nome}`}
                      className="pressable surface-well flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-primary)] hover:bg-[var(--brand-soft)]"
                    >
                      <QrCode className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Modal: Novo Aluno — compacto, limpo e sem excesso de texto */}
      <ModalDialog open={modalNovo} title="Novo Aluno" onClose={() => setModalNovo(false)}>
        <form onSubmit={handleCriar} className="space-y-4">
          {/* Foto Avatar + Nome na mesma linha */}
          <div className="flex items-start gap-3">
            <div className="relative shrink-0 pt-5">
              <label
                htmlFor="aluno-foto"
                aria-label="Adicionar foto do aluno"
                className="pressable surface-well flex h-12 w-12 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[var(--border-input)] text-[var(--brand-mid)] hover:border-[var(--brand-mid)] hover:bg-[var(--brand-soft)]"
              >
                {fotoPreviewUrl ? (
                  <img src={fotoPreviewUrl} alt="Pré-visualização" className="h-full w-full object-cover" />
                ) : (
                  <Camera className="h-5 w-5" aria-hidden="true" />
                )}
              </label>
              {fotoFile && (
                <button
                  type="button"
                  onClick={() => setFotoFile(null)}
                  aria-label="Remover foto"
                  className="pressable absolute top-3.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--text-primary)] text-[var(--bg-card)] shadow-sm"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              <input
                id="aluno-foto"
                type="file"
                accept="image/*"
                capture="user"
                onChange={(e) => setFotoFile(e.target.files?.[0] ?? null)}
                className="visually-hidden"
              />
            </div>

            <div className="min-w-0 flex-1">
              <label htmlFor="aluno-nome" className="mb-1 block text-xs font-bold text-muted">
                Nome completo
              </label>
              <input
                id="aluno-nome"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="field-input"
                placeholder="Ex.: Carlos Manuel"
              />
              <div className="field-error-msg">
                <span role="img" aria-label="Erro">
                  ❌
                </span>{" "}
                Informe o nome.
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="aluno-whatsapp" className="mb-1 block text-xs font-bold text-muted">
              WhatsApp
            </label>
            <input
              id="aluno-whatsapp"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="field-input"
              placeholder="923 000 000"
            />
            <div className="field-error-msg">
              <span role="img" aria-label="Erro">
                ❌
              </span>{" "}
              Use 9 dígitos (ex.: 923 000 000).
            </div>
          </div>

          <PlanSelector
            planos={planos}
            value={planoId}
            onChange={setPlanoId}
            name="aluno_plano_id"
            idPrefix="novo-aluno-plano"
            legend="Plano"
            legendVariant="normal"
          />

          {/* Switch compacto para envio de QR */}
          <label className="surface-well flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold">
            <span>Enviar QR no WhatsApp</span>
            <span className="relative inline-flex items-center">
              <input
                type="checkbox"
                checked={enviarQrWhatsapp}
                onChange={(e) => setEnviarQrWhatsapp(e.target.checked)}
                className="peer visually-hidden"
              />
              <span
                aria-hidden="true"
                className="h-6 w-10 rounded-full bg-black/15 transition-colors duration-150 peer-checked:bg-[var(--brand)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--brand-mid)] dark:bg-white/15"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-150 peer-checked:translate-x-4"
              />
            </span>
          </label>

          {erroForm && (
            <div
              role="alert"
              className="status-toast rounded-xl bg-red-500/12 p-3 text-xs font-semibold text-red-700 dark:text-red-300"
            >
              {erroForm}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setModalNovo(false)}
              className="pressable surface-well rounded-xl px-4 py-2.5 text-sm font-bold text-muted hover:text-[var(--text-primary)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="pressable rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
            >
              {salvando ? "A guardar..." : "Cadastrar"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal: Cartão QR do Aluno */}
      <ModalDialog
        open={Boolean(alunoSelecionado)}
        title={alunoSelecionado ? alunoSelecionado.nome : "Cartão QR"}
        subtitle={
          alunoSelecionado ? `Válido até ${formatarDataPt(alunoSelecionado.data_vencimento)}` : undefined
        }
        onClose={() => setAlunoSelecionado(null)}
      >
        {alunoSelecionado && (
          <div className="space-y-4 text-center">
            <div className="surface-hero rounded-2xl p-5">
              <div className="mx-auto inline-block rounded-2xl bg-white p-3 shadow-md">
                <img
                  src={qrCodeImageUrl(alunoSelecionado.codigo_qr)}
                  alt={`QR Code de ${alunoSelecionado.nome}`}
                  className="h-44 w-44"
                />
              </div>

              <div className="mt-3.5 flex items-center justify-center gap-2">
                <p className="font-mono text-base font-extrabold tracking-widest text-white">
                  {alunoSelecionado.codigo_qr}
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopiarQr(alunoSelecionado.codigo_qr)}
                  aria-label="Copiar código QR"
                  className="pressable inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold text-[#d8f3dc] hover:bg-white/25"
                >
                  {copiado ? (
                    <>
                      <Check key="cp-ok" className="icon-pop h-3.5 w-3.5 text-[#95d5b2]" aria-hidden="true" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy key="cp-idle" className="icon-pop h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="mx-auto flex max-w-[240px] flex-col gap-2">
              <button
                type="button"
                disabled={salvando}
                onClick={() => void handleDisparoWhatsapp("cartao_qr", alunoSelecionado)}
                className="pressable pressable-lift flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Enviar QR no WhatsApp
              </button>
              <button
                type="button"
                disabled={salvando}
                onClick={() => void handleDisparoWhatsapp("cobranca_manual", alunoSelecionado)}
                className="pressable surface-insight flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-[var(--brand-ink)] hover:brightness-95"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Enviar Cobrança
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = alunoSelecionado.id;
                  setAlunoSelecionado(null);
                  onAbrirPagamentoAluno(id);
                }}
                className="pressable surface-well flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold hover:bg-[var(--brand-soft)]"
              >
                <CreditCard className="h-4 w-4" aria-hidden="true" />
                Registar Pagamento
              </button>
              <button
                type="button"
                onClick={() => abrirEdicaoAluno(alunoSelecionado)}
                className="pressable surface-well flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-muted hover:bg-[var(--brand-soft)] hover:text-[var(--text-primary)]"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Editar Dados
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Modal: Editar / Desativar Aluno */}
      <ModalDialog
        open={Boolean(alunoEditando)}
        title="Editar Aluno"
        subtitle={alunoEditando ? alunoEditando.codigo_qr : undefined}
        onClose={() => setAlunoEditando(null)}
      >
        {alunoEditando && (
          <form onSubmit={handleSalvarEdicao} className="space-y-4">
            {/* Foto de perfil atual ou nova */}
            <div className="flex items-center gap-3.5">
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--brand-soft)] font-extrabold text-[var(--brand-ink)]">
                {editFotoPreviewUrl ? (
                  <img src={editFotoPreviewUrl} alt="Nova foto" className="h-full w-full object-cover" />
                ) : !editRemoverFoto && alunoEditando.foto_url ? (
                  <img
                    src={alunoEditando.foto_url}
                    alt={alunoEditando.nome}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{obterIniciais(editNome || alunoEditando.nome)}</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="pressable surface-insight inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-[var(--brand-ink)]">
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Trocar foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="user"
                    className="visually-hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      if (f) {
                        setEditFotoFile(f);
                        setEditRemoverFoto(false);
                      }
                    }}
                  />
                </label>

                {(editFotoPreviewUrl || (!editRemoverFoto && alunoEditando.foto_url)) && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditFotoFile(null);
                      setEditRemoverFoto(true);
                    }}
                    className="pressable surface-well rounded-xl px-3 py-2 text-xs font-bold text-muted hover:text-red-600"
                  >
                    Remover
                  </button>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="ed-aluno-nome" className="mb-1 block text-xs font-bold">
                Nome completo *
              </label>
              <input
                id="ed-aluno-nome"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={editNome}
                onChange={(e) => setEditNome(e.target.value)}
                className="field-input"
              />
            </div>

            <div>
              <label htmlFor="ed-aluno-wpp" className="mb-1 block text-xs font-bold">
                WhatsApp (9 dígitos Angola) *
              </label>
              <input
                id="ed-aluno-wpp"
                type="tel"
                required
                value={editWhatsapp}
                onChange={(e) => setEditWhatsapp(e.target.value)}
                placeholder="923 000 000"
                className="field-input"
              />
            </div>

            <PlanSelector
              planos={planos}
              value={editPlanoId}
              onChange={setEditPlanoId}
              name="edit_aluno_plano_id"
              idPrefix="edit-aluno-plano"
              legend="Plano"
              legendVariant="normal"
            />

            {erroEdit && (
              <div
                role="alert"
                className="status-toast rounded-xl bg-red-500/12 p-3 text-xs font-semibold text-red-700 dark:text-red-300"
              >
                {erroEdit}
              </div>
            )}

            <div className="flex justify-center pt-1">
              <button
                type="submit"
                disabled={salvando}
                className="pressable pressable-lift inline-flex min-w-[175px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-6 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
              >
                {salvando ? "A guardar..." : "Guardar Alterações"}
              </button>
            </div>

            {podeDesativar && (
              <div className="border-t border-[var(--border-color)] pt-3 text-center">
                {confirmarDesativar ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                      Desativar {alunoEditando.nome}? O acesso QR será suspenso, mantendo o histórico do
                      caixa.
                    </p>
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmarDesativar(false)}
                        className="pressable surface-well rounded-xl px-3.5 py-1.5 text-xs font-bold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={salvando}
                        onClick={() => void handleDesativarAluno()}
                        className="pressable rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-extrabold text-white"
                      >
                        Confirmar Desativação
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmarDesativar(true)}
                    className="pressable inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-500/10 dark:text-red-400"
                  >
                    <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                    Desativar aluno
                  </button>
                )}
              </div>
            )}
          </form>
        )}
      </ModalDialog>
    </div>
  );
}
