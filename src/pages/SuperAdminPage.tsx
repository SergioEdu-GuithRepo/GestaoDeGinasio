import {
  Ban,
  Bot,
  Building2,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { ModalDialog } from "../components/ModalDialog";
import { SegmentedControl, type SegmentedOption } from "../components/SegmentedControl";
import { GymListSkeleton, UsersListSkeleton } from "../components/Skeletons";
import { ToastBanner } from "../components/ToastBanner";
import { useCountUp } from "../hooks/useCountUp";
import {
  formatarDataPt,
  formatarKwanza,
  formatarWhatsappVisual,
  hojeLuandaIso,
  isoParaUtcMs,
} from "../lib/angola";
import {
  type AcaoAutomacaoClient,
  type AutomacaoResumoResponse,
  apiAdminAtualizarGinasio,
  apiAdminCriarGinasio,
  apiAdminCriarUsuario,
  apiAdminExecutarAutomacao,
  apiAdminListarUsuarios,
  apiAdminOverview,
  apiAdminResetPassword,
  type CredenciaisGeradas,
  type SuperAdminGymItem,
  type SuperAdminOverview,
  type SuperAdminUserItem,
} from "../lib/api";

type AbaSuperAdmin = "todos" | "ativos" | "alerta" | "automacoes";

const OPCOES_ABAS: ReadonlyArray<SegmentedOption<AbaSuperAdmin>> = [
  { value: "todos", label: "Todos" },
  { value: "ativos", label: "Ativos" },
  { value: "alerta", label: "Alerta" },
  { value: "automacoes", label: "Robôs" },
];

const AUTOMACOES_INFO: ReadonlyArray<{
  acao: AcaoAutomacaoClient;
  titulo: string;
  horario: string;
  descricao: string;
}> = [
  {
    acao: "controle_saas",
    titulo: "Cobranças SaaS & Auto-Bloqueio",
    horario: "Automático • Diário 08:00",
    descricao: "Avisa ginásios 3 dias antes / no dia e bloqueia após 5 dias vencido.",
  },
  {
    acao: "cobrancas",
    titulo: "Cobranças Alunos (D-3 e D-1)",
    horario: "Automático • Diário 08:30",
    descricao: "Envia lembretes de mensalidade pelo WhatsApp de cada ginásio ativo.",
  },
  {
    acao: "resgate_sumidos",
    titulo: "Resgate de Sumidos (>10 dias)",
    horario: "Automático • Segundas 09:00",
    descricao: "Envia mensagem de retenção a alunos em dia sem check-in recente.",
  },
  {
    acao: "fecho_noturno",
    titulo: "Fecho Noturno do Caixa",
    horario: "Automático • Diário 21:30",
    descricao: "Envia o resumo financeiro do dia no WhatsApp de cada dono.",
  },
];

const MS_POR_DIA = 86_400_000;

function calcularDiasRestantesSaas(vencimentoIso: string, hojeIso: string): number {
  return Math.round((isoParaUtcMs(vencimentoIso) - isoParaUtcMs(hojeIso)) / MS_POR_DIA);
}

function formatarMensagemCredenciais(gymNome: string, cred: CredenciaisGeradas): string {
  const url = typeof window !== "undefined" ? window.location.origin : "https://acessogym.ao";
  const papel = cred.role === "dono" ? "Dono do Ginásio" : "Recepcionista";
  return [
    `Olá *${cred.nome}*!`,
    `O seu acesso ao *AcessoGym* (${gymNome} • ${papel}) está pronto:`,
    ``,
    `🔗 Link: ${url}`,
    `📧 E-mail: ${cred.email}`,
    `🔑 Palavra-passe: ${cred.password}`,
  ].join("\n");
}

function CredenciaisBox({
  gymNome,
  whatsappDestino,
  credenciais,
}: {
  gymNome: string;
  whatsappDestino?: string;
  credenciais: CredenciaisGeradas;
}) {
  const [copiado, setCopiado] = useState(false);
  const texto = formatarMensagemCredenciais(gymNome, credenciais);

  const handleCopiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2200);
    } catch {
      // Fallback silencioso
    }
  };

  return (
    <div className="status-toast rounded-2xl border border-emerald-600/35 bg-emerald-600/10 p-4 space-y-2.5">
      <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Credenciais geradas — copie e envie ao utilizador</span>
      </div>

      <div className="rounded-xl bg-[var(--bg-card)]/90 p-3 text-xs space-y-1">
        <p>
          <span className="text-muted">Nome:</span> <strong>{credenciais.nome}</strong>
        </p>
        <p>
          <span className="text-muted">E-mail:</span>{" "}
          <strong className="font-mono">{credenciais.email}</strong>
        </p>
        <p>
          <span className="text-muted">Palavra-passe:</span>{" "}
          <strong className="font-mono text-emerald-700 dark:text-emerald-300">{credenciais.password}</strong>
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => void handleCopiar()}
          className="pressable inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-extrabold text-white"
        >
          {copiado ? (
            <Check key="sa-ok" className="icon-pop h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Copy key="sa-copy" className="icon-pop h-3.5 w-3.5" aria-hidden="true" />
          )}
          {copiado ? "Copiado!" : "Copiar texto"}
        </button>

        {whatsappDestino && (
          <a
            href={`https://wa.me/${whatsappDestino.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`}
            target="_blank"
            rel="noreferrer"
            className="pressable surface-insight inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-[var(--brand-ink)]"
          >
            Abrir WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}

export function SuperAdminPage() {
  const [overview, setOverview] = useState<SuperAdminOverview | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [aba, setAba] = useState<AbaSuperAdmin>("todos");
  const [busca, setBusca] = useState("");
  const [acaoEmCursoId, setAcaoEmCursoId] = useState<string | null>(null);

  // Modal Novo Ginásio
  const [modalNovoAberto, setModalNovoAberto] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const [novaCidade, setNovaCidade] = useState("");
  const [novoWhatsapp, setNovoWhatsapp] = useState("");
  const [novoValorSaas, setNovoValorSaas] = useState("25000");
  const [novosDias, setNovosDias] = useState("30");
  const [novoDonoNome, setNovoDonoNome] = useState("");
  const [novoDonoEmail, setNovoDonoEmail] = useState("");
  const [novoDonoSenha, setNovoDonoSenha] = useState("");
  const [criandoGym, setCriandoGym] = useState(false);
  const [erroNovoGym, setErroNovoGym] = useState<string | null>(null);
  const [credenciaisNovoGym, setCredenciaisNovoGym] = useState<{
    gymNome: string;
    whatsapp: string;
    credenciais: CredenciaisGeradas;
  } | null>(null);

  // Modal Gerir Ginásio
  const [gymSelecionado, setGymSelecionado] = useState<SuperAdminGymItem | null>(null);
  const [editValorSaas, setEditValorSaas] = useState("");
  const [editVencimento, setEditVencimento] = useState("");
  const [editInstance, setEditInstance] = useState("");
  const [salvandoGym, setSalvandoGym] = useState(false);
  const [erroGerir, setErroGerir] = useState<string | null>(null);
  const [usuariosGym, setUsuariosGym] = useState<SuperAdminUserItem[]>([]);
  const [carregandoUsuarios, setCarregandoUsuarios] = useState(false);
  const [credenciaisGerir, setCredenciaisGerir] = useState<CredenciaisGeradas | null>(null);

  // Subform novo utilizador no modal Gerir
  const [novoUserNome, setNovoUserNome] = useState("");
  const [novoUserEmail, setNovoUserEmail] = useState("");
  const [novoUserRole, setNovoUserRole] = useState<"recepcionista" | "dono">("recepcionista");
  const [criandoUser, setCriandoUser] = useState(false);

  // Automações (execução sob demanda / teste)
  const [rodandoRobo, setRodandoRobo] = useState<AcaoAutomacaoClient | null>(null);
  const [resultadoRobo, setResultadoRobo] = useState<AutomacaoResumoResponse | null>(null);

  const carregarOverview = useCallback(async () => {
    setErro(null);
    try {
      const data = await apiAdminOverview();
      setOverview(data);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar painel Superadmin.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregarOverview();
  }, [carregarOverview]);

  const hoje = hojeLuandaIso();
  const mrrAnim = useCountUp(overview?.resumo.mrrAtivoKz ?? 0);

  const ginasiosFiltrados = useMemo(() => {
    const lista = overview?.ginasios ?? [];
    const termo = busca.trim().toLowerCase();
    return lista.filter((g) => {
      if (aba === "ativos" && g.status_saas !== "ativo") return false;
      if (aba === "alerta") {
        const dias = calcularDiasRestantesSaas(g.vencimento_saas, hoje);
        if (g.status_saas === "ativo" && dias > 5) return false;
      }
      if (!termo) return true;
      return (
        g.nome.toLowerCase().includes(termo) ||
        (g.cidade_bairro ?? "").toLowerCase().includes(termo) ||
        (g.dono_email ?? "").toLowerCase().includes(termo) ||
        g.whatsapp_dono.includes(termo)
      );
    });
  }, [overview, aba, busca, hoje]);

  const abrirModalNovo = () => {
    setNovoNome("");
    setNovaCidade("");
    setNovoWhatsapp("");
    setNovoValorSaas("25000");
    setNovosDias("30");
    setNovoDonoNome("");
    setNovoDonoEmail("");
    setNovoDonoSenha("");
    setErroNovoGym(null);
    setCredenciaisNovoGym(null);
    setModalNovoAberto(true);
  };

  const handleCriarGinasio = async (e: FormEvent) => {
    e.preventDefault();
    setCriandoGym(true);
    setErroNovoGym(null);
    try {
      const res = await apiAdminCriarGinasio({
        nome: novoNome,
        cidade_bairro: novaCidade,
        whatsapp_dono: novoWhatsapp,
        valor_saas_kz: Number(novoValorSaas),
        dias_iniciais: Number(novosDias),
        dono_nome: novoDonoNome,
        dono_email: novoDonoEmail,
        dono_password: novoDonoSenha || undefined,
      });
      setCredenciaisNovoGym({
        gymNome: res.ginasio.nome,
        whatsapp: res.ginasio.whatsapp_dono,
        credenciais: res.credenciais,
      });
      await carregarOverview();
    } catch (err) {
      setErroNovoGym(err instanceof Error ? err.message : "Erro ao criar ginásio.");
    } finally {
      setCriandoGym(false);
    }
  };

  const handleRenovarRapido = async (gym: SuperAdminGymItem) => {
    setAcaoEmCursoId(gym.id);
    setFeedback(null);
    setErro(null);
    try {
      const res = await apiAdminAtualizarGinasio(gym.id, { renovar_dias: 30 });
      await carregarOverview();
      setFeedback(`${gym.nome} renovado (+30 dias) até ${formatarDataPt(res.ginasio.vencimento_saas)}.`);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao renovar assinatura.");
    } finally {
      setAcaoEmCursoId(null);
    }
  };

  const handleAlternarStatus = async (gym: SuperAdminGymItem) => {
    const novoStatus = gym.status_saas === "ativo" ? "bloqueado" : "ativo";
    setAcaoEmCursoId(gym.id);
    setFeedback(null);
    setErro(null);
    try {
      await apiAdminAtualizarGinasio(gym.id, { status_saas: novoStatus });
      await carregarOverview();
      setFeedback(
        novoStatus === "bloqueado"
          ? `${gym.nome} bloqueado imediatamente.`
          : `${gym.nome} reativado com sucesso.`,
      );
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao alterar estado SaaS.");
    } finally {
      setAcaoEmCursoId(null);
    }
  };

  const abrirModalGerir = async (gym: SuperAdminGymItem) => {
    setGymSelecionado(gym);
    setEditValorSaas(String(gym.valor_saas_kz));
    setEditVencimento(gym.vencimento_saas);
    setEditInstance(gym.evolution_instance ?? "");
    setErroGerir(null);
    setCredenciaisGerir(null);
    setNovoUserNome("");
    setNovoUserEmail("");
    setNovoUserRole("recepcionista");
    setUsuariosGym([]);
    setCarregandoUsuarios(true);
    try {
      const res = await apiAdminListarUsuarios(gym.id);
      setUsuariosGym(res.usuarios);
    } catch (err) {
      setErroGerir(err instanceof Error ? err.message : "Erro ao carregar utilizadores.");
    } finally {
      setCarregandoUsuarios(false);
    }
  };

  const handleSalvarGerir = async (e: FormEvent) => {
    e.preventDefault();
    if (!gymSelecionado) return;
    setSalvandoGym(true);
    setErroGerir(null);
    try {
      const res = await apiAdminAtualizarGinasio(gymSelecionado.id, {
        valor_saas_kz: Number(editValorSaas),
        vencimento_saas: editVencimento,
        evolution_instance: editInstance.trim() || null,
      });
      setGymSelecionado(res.ginasio);
      await carregarOverview();
      setFeedback(`Alterações guardadas em ${res.ginasio.nome}.`);
    } catch (err) {
      setErroGerir(err instanceof Error ? err.message : "Erro ao guardar alterações.");
    } finally {
      setSalvandoGym(false);
    }
  };

  const handleCriarUsuarioGym = async (e: FormEvent) => {
    e.preventDefault();
    if (!gymSelecionado) return;
    setCriandoUser(true);
    setErroGerir(null);
    try {
      const res = await apiAdminCriarUsuario(gymSelecionado.id, {
        nome: novoUserNome,
        email: novoUserEmail,
        role: novoUserRole,
      });
      setUsuariosGym((prev) => [...prev, res.usuario]);
      setCredenciaisGerir(res.credenciais);
      setNovoUserNome("");
      setNovoUserEmail("");
      await carregarOverview();
    } catch (err) {
      setErroGerir(err instanceof Error ? err.message : "Erro ao criar utilizador.");
    } finally {
      setCriandoUser(false);
    }
  };

  const handleResetSenha = async (usuarioId?: string) => {
    if (!gymSelecionado) return;
    setErroGerir(null);
    try {
      const res = await apiAdminResetPassword(gymSelecionado.id, { usuario_id: usuarioId });
      setCredenciaisGerir(res.credenciais);
    } catch (err) {
      setErroGerir(err instanceof Error ? err.message : "Erro ao redefinir palavra-passe.");
    }
  };

  const handleRodarAutomacao = async (acao: AcaoAutomacaoClient) => {
    setRodandoRobo(acao);
    setErro(null);
    setResultadoRobo(null);
    try {
      const dados = await apiAdminExecutarAutomacao(acao, true);
      setResultadoRobo(dados);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao executar automação.");
    } finally {
      setRodandoRobo(null);
    }
  };

  const resumo = overview?.resumo;

  return (
    <div className="space-y-5">
      {/* Hero Verde Floresta Superadmin */}
      <section className="surface-hero relative overflow-hidden rounded-[26px] p-5 text-white">
        <div
          className="pointer-events-none absolute -top-12 -right-10 h-40 w-40 rounded-full bg-white/[0.06] blur-2xl"
          aria-hidden="true"
        />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-[#d8f3dc]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-xs font-semibold tracking-wide text-[#d8f3dc]/90">
              Superadmin • AcessoGym SaaS
            </span>
          </div>

          <button
            type="button"
            onClick={() => void carregarOverview()}
            aria-label="Atualizar painel SaaS"
            className="pressable flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[#d8f3dc] hover:bg-white/18"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${carregando ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-[#c8e6c9]/75">Receita Mensal Ativa (MRR)</p>
            <p className="tabular-nums mt-0.5 text-[30px] leading-none font-extrabold tracking-tight text-white">
              {formatarKwanza(mrrAnim)}
            </p>
          </div>

          <div className="flex flex-col items-end">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/14 px-2.5 py-1 text-[11px] font-bold text-[#d8f3dc]">
              <TrendingUp className="h-3 w-3" aria-hidden="true" />
              {resumo?.ativos ?? 0} ativo(s)
            </span>
            <span className="mt-1 tabular-nums text-[11px] text-[#c8e6c9]/75">
              {resumo?.bloqueados ?? 0} bloqueado(s)
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-3.5">
          <div className="rounded-2xl bg-white/[0.07] px-3 py-2">
            <p className="text-[11px] font-medium text-[#c8e6c9]/75">Ginásios Clientes</p>
            <p className="tabular-nums mt-0.5 text-sm font-extrabold text-white">
              {resumo?.totalGinasios ?? 0}{" "}
              <span className="font-semibold text-[#c8e6c9]/75">• {resumo?.totalAlunos ?? 0} alunos</span>
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.07] px-3 py-2">
            <p className="text-[11px] font-medium text-[#c8e6c9]/75">Receita em Alerta</p>
            <p className="tabular-nums mt-0.5 text-sm font-extrabold text-[#b7e4c7]">
              {formatarKwanza(resumo?.receitaEmRiscoKz ?? 0)}
            </p>
          </div>
        </div>
      </section>

      {/* Botão primário compacto centralizado */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={abrirModalNovo}
          className="pressable pressable-lift inline-flex min-w-[185px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo Ginásio
        </button>
      </div>

      {/* Toast flutuante auto-dismiss */}
      <ToastBanner message={feedback} onDismiss={() => setFeedback(null)} />

      {erro && (
        <div
          role="alert"
          className="status-toast rounded-2xl bg-red-500/12 p-3 text-xs font-semibold text-red-700 dark:text-red-300"
        >
          {erro}
        </div>
      )}

      {/* Barra de filtros deslizante */}
      <SegmentedControl
        options={OPCOES_ABAS}
        value={aba}
        onChange={setAba}
        ariaLabel="Secções do painel Superadmin"
        fullWidth
      />

      {aba === "automacoes" ? (
        <section key="automacoes" className="tab-panel-enter space-y-4 pt-1">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-ink)]">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-extrabold tracking-tight">Automações WhatsApp & SaaS</h3>
              <p className="text-xs text-muted">
                Correm automaticamente em produção (hora de Luanda). Use o botão apenas para testar ou rodar
                agora.
              </p>
            </div>
          </div>

          <ul className="divide-y divide-[var(--border-color)]">
            {AUTOMACOES_INFO.map((item) => {
              const executando = rodandoRobo === item.acao;
              return (
                <li key={item.acao} className="flex items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-ink)]">
                      <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                      {item.horario}
                    </span>
                    <p className="mt-1 text-sm font-extrabold">{item.titulo}</p>
                    <p className="mt-0.5 text-xs text-muted">{item.descricao}</p>
                  </div>
                  <button
                    type="button"
                    disabled={rodandoRobo !== null}
                    onClick={() => void handleRodarAutomacao(item.acao)}
                    className="pressable surface-insight inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-[var(--brand-ink)] hover:brightness-95 disabled:opacity-50"
                  >
                    {executando ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {executando ? "A correr..." : "Rodar agora"}
                  </button>
                </li>
              );
            })}
          </ul>

          {resultadoRobo &&
            (() => {
              const info = AUTOMACOES_INFO.find((a) => a.acao === resultadoRobo.acao);
              const semPendencias =
                resultadoRobo.enviados === 0 && resultadoRobo.bloqueados === 0 && resultadoRobo.erros === 0;

              return (
                <div
                  role="status"
                  className="status-toast rounded-2xl border border-emerald-600/30 bg-emerald-600/8 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{info?.titulo ?? "Automação"} concluída</span>
                    </div>
                    <span className="tabular-nums text-[11px] font-semibold text-muted">
                      {formatarDataPt(resultadoRobo.hoje)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-[var(--bg-card)]/80 px-2.5 py-2">
                      <p className="tabular-nums text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                        {resultadoRobo.enviados}
                      </p>
                      <p className="text-[11px] font-semibold text-muted">Enviados</p>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-card)]/80 px-2.5 py-2">
                      <p className="tabular-nums text-base font-extrabold text-amber-700 dark:text-amber-300">
                        {resultadoRobo.bloqueados}
                      </p>
                      <p className="text-[11px] font-semibold text-muted">Bloqueados</p>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-card)]/80 px-2.5 py-2">
                      <p
                        className={`tabular-nums text-base font-extrabold ${
                          resultadoRobo.erros > 0
                            ? "text-red-600 dark:text-red-400"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {resultadoRobo.erros}
                      </p>
                      <p className="text-[11px] font-semibold text-muted">Erros</p>
                    </div>
                  </div>

                  <p className="text-xs text-muted">
                    {semPendencias
                      ? "Nenhuma pendência encontrada para hoje — todos os registos estão em dia."
                      : resultadoRobo.erros > 0
                        ? "Alguns envios falharam. Verifique se o WhatsApp está conectado."
                        : "Mensagens enviadas com sucesso pelo WhatsApp."}
                  </p>
                </div>
              );
            })()}
        </section>
      ) : (
        <section key={aba} className="tab-panel-enter space-y-3">
          {/* Pesquisa limpa */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Pesquisar ginásio, cidade ou e-mail..."
              className="field-input pl-10"
            />
          </div>

          {carregando && !overview ? (
            <GymListSkeleton />
          ) : ginasiosFiltrados.length === 0 ? (
            <div className="py-10 text-center">
              <Building2 className="mx-auto h-7 w-7 text-muted/60" aria-hidden="true" />
              <p className="mt-2 text-sm font-bold">Nenhum ginásio encontrado</p>
              <p className="mt-0.5 text-xs text-muted">
                Clique em &quot;Novo Ginásio&quot; para cadastrar o seu próximo cliente.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-color)]">
              {ginasiosFiltrados.map((gym) => {
                const dias = calcularDiasRestantesSaas(gym.vencimento_saas, hoje);
                const ocupado = acaoEmCursoId === gym.id;
                const bloqueado = gym.status_saas === "bloqueado";
                const emAlerta = !bloqueado && dias <= 5;

                return (
                  <li key={gym.id} className="space-y-3 py-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-sm font-extrabold tracking-tight">{gym.nome}</h3>
                          {bloqueado ? (
                            <Ban className="h-4 w-4 shrink-0 text-red-500" aria-label="Bloqueado" />
                          ) : emAlerta ? (
                            <Clock className="h-4 w-4 shrink-0 text-amber-500" aria-label="A vencer" />
                          ) : (
                            <CheckCircle2
                              className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                              aria-label="Ativo"
                            />
                          )}
                        </div>

                        <p className="mt-0.5 truncate text-xs text-muted">
                          {gym.cidade_bairro || "Angola"} • {gym.dono_email || "Sem dono"}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          {formatarWhatsappVisual(gym.whatsapp_dono)} •{" "}
                          <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                            {gym.total_alunos} aluno(s)
                          </span>
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="tabular-nums text-sm font-extrabold text-[var(--brand-ink)]">
                          {formatarKwanza(gym.valor_saas_kz)}
                        </p>
                        <p
                          className={`tabular-nums mt-0.5 text-[11px] font-bold ${
                            bloqueado
                              ? "text-red-600 dark:text-red-400"
                              : emAlerta
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-muted"
                          }`}
                        >
                          {bloqueado
                            ? "Bloqueado"
                            : dias < 0
                              ? `Vencido há ${Math.abs(dias)}d`
                              : `Vence ${formatarDataPt(gym.vencimento_saas)}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => void handleRenovarRapido(gym)}
                        className="pressable surface-insight inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--brand-ink)] hover:brightness-95 disabled:opacity-50"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        +30 dias
                      </button>

                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => void handleAlternarStatus(gym)}
                        className={`pressable surface-well inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold disabled:opacity-50 ${
                          bloqueado
                            ? "text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300"
                            : "text-red-600 hover:bg-red-500/10 dark:text-red-400"
                        }`}
                      >
                        {bloqueado ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Ativar
                          </>
                        ) : (
                          <>
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            Bloquear
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void abrirModalGerir(gym)}
                        className="pressable surface-well inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--brand-soft)]"
                      >
                        <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Gerir
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Modal: Cadastrar Novo Ginásio Cliente */}
      <ModalDialog
        open={modalNovoAberto}
        title="Novo Ginásio Cliente"
        subtitle="Cria o ginásio, conta do dono e 3 planos iniciais"
        onClose={() => setModalNovoAberto(false)}
      >
        {credenciaisNovoGym ? (
          <div className="space-y-4">
            <CredenciaisBox
              gymNome={credenciaisNovoGym.gymNome}
              whatsappDestino={credenciaisNovoGym.whatsapp}
              credenciais={credenciaisNovoGym.credenciais}
            />
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setModalNovoAberto(false)}
                className="pressable surface-well rounded-xl px-5 py-2.5 text-sm font-bold"
              >
                Concluir
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCriarGinasio} className="space-y-3.5">
            <div>
              <label htmlFor="sa-nome" className="mb-1 block text-xs font-bold">
                Nome do Ginásio *
              </label>
              <input
                id="sa-nome"
                type="text"
                required
                value={novoNome}
                onChange={(e) => setNovoNome(e.target.value)}
                placeholder="Ex.: Ginásio Talatona Fit"
                className="field-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sa-cidade" className="mb-1 block text-xs font-bold">
                  Cidade / Bairro
                </label>
                <input
                  id="sa-cidade"
                  type="text"
                  value={novaCidade}
                  onChange={(e) => setNovaCidade(e.target.value)}
                  placeholder="Luanda - Kilamba"
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="sa-wpp" className="mb-1 block text-xs font-bold">
                  WhatsApp Dono *
                </label>
                <input
                  id="sa-wpp"
                  type="tel"
                  required
                  value={novoWhatsapp}
                  onChange={(e) => setNovoWhatsapp(e.target.value)}
                  placeholder="923 000 000"
                  className="field-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sa-valor" className="mb-1 block text-xs font-bold">
                  Mensalidade SaaS (Kz)
                </label>
                <input
                  id="sa-valor"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  value={novoValorSaas}
                  onChange={(e) => setNovoValorSaas(e.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="sa-dias" className="mb-1 block text-xs font-bold">
                  Dias iniciais
                </label>
                <input
                  id="sa-dias"
                  type="number"
                  min={1}
                  max={366}
                  value={novosDias}
                  onChange={(e) => setNovosDias(e.target.value)}
                  className="field-input"
                />
              </div>
            </div>

            <hr className="border-[var(--border-color)]" />

            <div>
              <label htmlFor="sa-dono-nome" className="mb-1 block text-xs font-bold">
                Nome do Dono *
              </label>
              <input
                id="sa-dono-nome"
                type="text"
                required
                value={novoDonoNome}
                onChange={(e) => setNovoDonoNome(e.target.value)}
                placeholder="Ex.: António Sebastião"
                className="field-input"
              />
            </div>

            <div>
              <label htmlFor="sa-dono-email" className="mb-1 block text-xs font-bold">
                E-mail de Login do Dono *
              </label>
              <input
                id="sa-dono-email"
                type="email"
                required
                value={novoDonoEmail}
                onChange={(e) => setNovoDonoEmail(e.target.value)}
                placeholder="dono@talatonafit.ao"
                className="field-input"
              />
            </div>

            <div>
              <label htmlFor="sa-dono-pass" className="mb-1 block text-xs font-bold">
                Palavra-passe inicial (opcional)
              </label>
              <input
                id="sa-dono-pass"
                type="text"
                value={novoDonoSenha}
                onChange={(e) => setNovoDonoSenha(e.target.value)}
                placeholder="Deixe vazio para gerar automaticamente"
                className="field-input"
              />
            </div>

            {erroNovoGym && (
              <div
                role="alert"
                className="status-toast rounded-2xl bg-red-500/12 p-3 text-xs font-semibold text-red-700 dark:text-red-300"
              >
                {erroNovoGym}
              </div>
            )}

            <div className="flex justify-center pt-1">
              <button
                type="submit"
                disabled={criandoGym}
                className="pressable pressable-lift inline-flex min-w-[180px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-6 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {criandoGym ? "A criar..." : "Criar Ginásio"}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* Modal: Gerir Ginásio + Utilizadores */}
      <ModalDialog
        open={Boolean(gymSelecionado)}
        title={gymSelecionado?.nome ?? "Gerir Ginásio"}
        subtitle={gymSelecionado?.cidade_bairro || "Assinatura SaaS e acessos"}
        onClose={() => setGymSelecionado(null)}
      >
        {gymSelecionado && (
          <div className="space-y-5">
            {credenciaisGerir && (
              <CredenciaisBox
                gymNome={gymSelecionado.nome}
                whatsappDestino={gymSelecionado.whatsapp_dono}
                credenciais={credenciaisGerir}
              />
            )}

            {erroGerir && (
              <div
                role="alert"
                className="status-toast rounded-2xl bg-red-500/12 p-3 text-xs font-semibold text-red-700 dark:text-red-300"
              >
                {erroGerir}
              </div>
            )}

            <form onSubmit={handleSalvarGerir} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ed-valor" className="mb-1 block text-xs font-bold">
                    Mensalidade SaaS (Kz)
                  </label>
                  <input
                    id="ed-valor"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={editValorSaas}
                    onChange={(e) => setEditValorSaas(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="ed-venc" className="mb-1 block text-xs font-bold">
                    Vencimento SaaS
                  </label>
                  <input
                    id="ed-venc"
                    type="date"
                    value={editVencimento}
                    onChange={(e) => setEditVencimento(e.target.value)}
                    className="field-input"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ed-inst" className="mb-1 block text-xs font-bold">
                  Instância Evolution API
                </label>
                <input
                  id="ed-inst"
                  type="text"
                  value={editInstance}
                  onChange={(e) => setEditInstance(e.target.value)}
                  placeholder="gym-nome-id"
                  className="field-input font-mono text-xs"
                />
              </div>

              <div className="flex justify-center pt-0.5">
                <button
                  type="submit"
                  disabled={salvandoGym}
                  className="pressable pressable-lift inline-flex min-w-[165px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2 text-xs font-extrabold text-white"
                >
                  {salvandoGym ? "A guardar..." : "Guardar Assinatura"}
                </button>
              </div>
            </form>

            <hr className="border-[var(--border-color)]" />

            {/* Lista de Utilizadores do Ginásio */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[var(--brand-ink)]" aria-hidden="true" />
                <h4 className="text-xs font-extrabold uppercase tracking-wide text-muted">
                  Acessos deste Ginásio
                </h4>
              </div>

              {carregandoUsuarios ? (
                <UsersListSkeleton />
              ) : (
                <ul className="divide-y divide-[var(--border-color)]">
                  {usuariosGym.map((u) => (
                    <li key={u.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold">
                          {u.nome}{" "}
                          <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-ink)]">
                            {u.role}
                          </span>
                        </p>
                        <p className="truncate font-mono text-[11px] text-muted">{u.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleResetSenha(u.id)}
                        className="pressable surface-well inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold hover:bg-[var(--brand-soft)]"
                      >
                        <KeyRound className="h-3 w-3" aria-hidden="true" />
                        Nova senha
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {/* Adicionar novo dono / recepcionista */}
              <form onSubmit={handleCriarUsuarioGym} className="space-y-2.5 pt-2">
                <p className="flex items-center gap-1.5 text-xs font-bold">
                  <UserPlus className="h-3.5 w-3.5 text-[var(--brand-ink)]" aria-hidden="true" />
                  Adicionar Recepcionista ou Dono
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={novoUserNome}
                    onChange={(e) => setNovoUserNome(e.target.value)}
                    placeholder="Nome"
                    className="field-input text-xs"
                  />
                  <select
                    value={novoUserRole}
                    onChange={(e) => setNovoUserRole(e.target.value as "recepcionista" | "dono")}
                    className="field-input text-xs"
                  >
                    <option value="recepcionista">Recepcionista</option>
                    <option value="dono">Dono</option>
                  </select>
                </div>
                <input
                  type="email"
                  required
                  value={novoUserEmail}
                  onChange={(e) => setNovoUserEmail(e.target.value)}
                  placeholder="E-mail de acesso"
                  className="field-input text-xs"
                />
                <div className="flex justify-center">
                  <button
                    type="submit"
                    disabled={criandoUser}
                    className="pressable surface-insight inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-[var(--brand-ink)]"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    {criandoUser ? "A criar..." : "Criar Acesso"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
