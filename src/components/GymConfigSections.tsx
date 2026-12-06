import {
  Archive,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Pencil,
  Plus,
  Tag,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from "lucide-react";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { formatarKwanza } from "../lib/angola";
import {
  apiAlterarEstadoRecepcionista,
  apiCriarRecepcionista,
  apiListarEquipa,
  apiResetSenhaRecepcionista,
  type CredenciaisGeradas,
  type SuperAdminUserItem,
} from "../lib/api";
import type { Plano } from "../types/database";
import { ModalDialog } from "./ModalDialog";
import { UsersListSkeleton } from "./Skeletons";
import { ToastBanner } from "./ToastBanner";

interface PlanosManagerProps {
  planos: Plano[];
  onCriarPlano: (dados: { nome: string; valor_kz: number; duracao_dias: number }) => Promise<Plano>;
  onAtualizarPlano: (
    planoId: string,
    dados: { nome?: string; valor_kz?: number; duracao_dias?: number; ativo?: boolean },
  ) => Promise<Plano>;
}

export function PlanosManagerSection({ planos, onCriarPlano, onAtualizarPlano }: PlanosManagerProps) {
  const [modalAberto, setModalAberto] = useState(false);
  const [editando, setEditando] = useState<Plano | null>(null);
  const [nome, setNome] = useState("");
  const [valorKz, setValorKz] = useState("15000");
  const [duracaoDias, setDuracaoDias] = useState("30");
  const [salvando, setSalvando] = useState(false);
  const [confirmarArquivar, setConfirmarArquivar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const abrirNovo = () => {
    setEditando(null);
    setNome("");
    setValorKz("15000");
    setDuracaoDias("30");
    setConfirmarArquivar(false);
    setErro(null);
    setModalAberto(true);
  };

  const abrirEditar = (plano: Plano) => {
    setEditando(plano);
    setNome(plano.nome);
    setValorKz(String(plano.valor_kz));
    setDuracaoDias(String(plano.duracao_dias));
    setConfirmarArquivar(false);
    setErro(null);
    setModalAberto(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    setFeedback(null);
    try {
      const payload = {
        nome: nome.trim(),
        valor_kz: Number(valorKz),
        duracao_dias: Number(duracaoDias),
      };
      if (editando) {
        await onAtualizarPlano(editando.id, payload);
        setFeedback(`Plano "${payload.nome}" atualizado.`);
      } else {
        await onCriarPlano(payload);
        setFeedback(`Plano "${payload.nome}" criado.`);
      }
      setModalAberto(false);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao guardar plano.");
    } finally {
      setSalvando(false);
    }
  };

  const handleArquivar = async () => {
    if (!editando) return;
    setSalvando(true);
    setErro(null);
    try {
      await onAtualizarPlano(editando.id, { ativo: false });
      setFeedback(`Plano "${editando.nome}" arquivado.`);
      setModalAberto(false);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível arquivar o plano.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-ink)]">
            <Tag className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-extrabold tracking-tight">Planos e Preços</h3>
            <p className="text-xs text-muted">{planos.length} plano(s) ativo(s) no caixa</p>
          </div>
        </div>

        <button
          type="button"
          onClick={abrirNovo}
          className="pressable surface-insight inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-[var(--brand-ink)] hover:brightness-95"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Novo Plano
        </button>
      </div>

      <ToastBanner message={feedback} onDismiss={() => setFeedback(null)} />

      <ul className="divide-y divide-[var(--border-color)]">
        {planos.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold">{p.nome}</p>
              <p className="tabular-nums text-xs text-muted">
                {formatarKwanza(p.valor_kz)} • {p.duracao_dias} {p.duracao_dias === 1 ? "dia" : "dias"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => abrirEditar(p)}
              aria-label={`Editar plano ${p.nome}`}
              className="pressable surface-well inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold hover:bg-[var(--brand-soft)]"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Editar
            </button>
          </li>
        ))}
      </ul>

      <ModalDialog
        open={modalAberto}
        title={editando ? "Editar Plano" : "Novo Plano"}
        subtitle="Os pagamentos anteriores preservam o histórico original"
        onClose={() => setModalAberto(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="pl-nome" className="mb-1 block text-xs font-bold">
              Nome do Plano *
            </label>
            <input
              id="pl-nome"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Mensal Musculação"
              className="field-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pl-valor" className="mb-1 block text-xs font-bold">
                Valor (Kz) *
              </label>
              <input
                id="pl-valor"
                type="number"
                inputMode="numeric"
                required
                min={1}
                step={1}
                value={valorKz}
                onChange={(e) => setValorKz(e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="pl-dias" className="mb-1 block text-xs font-bold">
                Duração (dias) *
              </label>
              <input
                id="pl-dias"
                type="number"
                required
                min={1}
                max={366}
                value={duracaoDias}
                onChange={(e) => setDuracaoDias(e.target.value)}
                className="field-input"
              />
            </div>
          </div>

          {erro && (
            <div
              role="alert"
              className="status-toast rounded-2xl bg-red-500/12 p-3 text-xs font-semibold text-red-700 dark:text-red-300"
            >
              {erro}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="submit"
              disabled={salvando}
              className="pressable pressable-lift inline-flex min-w-[155px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
            >
              {salvando ? "A guardar..." : editando ? "Guardar Plano" : "Criar Plano"}
            </button>
          </div>

          {editando && planos.length > 1 && (
            <div className="border-t border-[var(--border-color)] pt-3 text-center">
              {confirmarArquivar ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                    Remover este plano das novas vendas?
                  </p>
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmarArquivar(false)}
                      className="pressable surface-well rounded-xl px-3.5 py-1.5 text-xs font-bold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={salvando}
                      onClick={() => void handleArquivar()}
                      className="pressable rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-extrabold text-white"
                    >
                      Confirmar Remoção
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmarArquivar(true)}
                  className="pressable inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-500/10 dark:text-red-400"
                >
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  Desativar este plano
                </button>
              )}
            </div>
          )}
        </form>
      </ModalDialog>
    </section>
  );
}

interface EquipaManagerProps {
  ginasioNome: string;
  modoDemo: boolean;
}

export function EquipaManagerSection({ ginasioNome, modoDemo }: EquipaManagerProps) {
  const [equipa, setEquipa] = useState<SuperAdminUserItem[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [modalNovo, setModalNovo] = useState(false);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [credenciais, setCredenciais] = useState<CredenciaisGeradas | null>(null);
  const [copiado, setCopiado] = useState(false);

  const carregar = useCallback(async () => {
    if (modoDemo) return;
    setCarregando(true);
    setErro(null);
    try {
      const res = await apiListarEquipa();
      setEquipa(res.usuarios);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar equipa.");
    } finally {
      setCarregando(false);
    }
  }, [modoDemo]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const handleCriar = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      const res = await apiCriarRecepcionista({
        nome: nome.trim(),
        email: email.trim(),
        password: password.trim() || undefined,
      });
      setEquipa((prev) => [...prev, res.usuario]);
      setCredenciais(res.credenciais);
      setNome("");
      setEmail("");
      setPassword("");
      setModalNovo(false);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao criar recepcionista.");
    } finally {
      setSalvando(false);
    }
  };

  const handleAlternarAtivo = async (u: SuperAdminUserItem) => {
    setErro(null);
    try {
      const res = await apiAlterarEstadoRecepcionista(u.id, !u.ativo);
      setEquipa((prev) => prev.map((item) => (item.id === u.id ? res.usuario : item)));
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao alterar estado.");
    }
  };

  const handleResetSenha = async (u: SuperAdminUserItem) => {
    setErro(null);
    try {
      const res = await apiResetSenhaRecepcionista(u.id);
      setCredenciais(res.credenciais);
      setEquipa((prev) => prev.map((item) => (item.id === u.id ? { ...item, ativo: true } : item)));
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao redefinir palavra-passe.");
    }
  };

  const handleCopiarCredenciais = async () => {
    if (!credenciais) return;
    const url = typeof window !== "undefined" ? window.location.origin : "https://acessogym.ao";
    const msg = [
      `Olá *${credenciais.nome}*!`,
      `O seu acesso de Recepção ao *${ginasioNome}* no AcessoGym está pronto:`,
      ``,
      `🔗 Link: ${url}`,
      `📧 E-mail: ${credenciais.email}`,
      `🔑 Palavra-passe: ${credenciais.password}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(msg);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Silencioso
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-ink)]">
            <Users className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-extrabold tracking-tight">Equipa da Recepção</h3>
            <p className="text-xs text-muted">Acesso à portaria, alunos e caixa (sem Config)</p>
          </div>
        </div>

        {!modoDemo && (
          <button
            type="button"
            onClick={() => {
              setErro(null);
              setModalNovo(true);
            }}
            className="pressable surface-insight inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-[var(--brand-ink)] hover:brightness-95"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Adicionar
          </button>
        )}
      </div>

      {credenciais && (
        <div className="status-toast rounded-2xl border border-emerald-600/35 bg-emerald-600/10 p-3.5 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-extrabold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Acesso gerado para {credenciais.nome}</span>
          </div>
          <div className="rounded-xl bg-[var(--bg-card)]/90 p-2.5 space-y-0.5">
            <p>
              <span className="text-muted">E-mail:</span>{" "}
              <strong className="font-mono">{credenciais.email}</strong>
            </p>
            <p>
              <span className="text-muted">Senha:</span>{" "}
              <strong className="font-mono text-emerald-700 dark:text-emerald-300">
                {credenciais.password}
              </strong>
            </p>
          </div>
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => void handleCopiarCredenciais()}
              className="pressable inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 py-1.5 text-xs font-extrabold text-white"
            >
              {copiado ? (
                <Check key="eq-ok" className="icon-pop h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy key="eq-copy" className="icon-pop h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copiado ? "Copiado!" : "Copiar acesso"}
            </button>
          </div>
        </div>
      )}

      {erro && (
        <div
          role="alert"
          className="status-toast rounded-2xl bg-red-500/12 p-3 text-xs font-semibold text-red-700 dark:text-red-300"
        >
          {erro}
        </div>
      )}

      {modoDemo ? (
        <p className="text-xs text-muted">
          A gestão de contas da recepção fica ativa quando entra com uma conta ligada ao Neon.
        </p>
      ) : carregando ? (
        <UsersListSkeleton />
      ) : equipa.length === 0 ? (
        <p className="text-xs text-muted">
          Nenhum recepcionista cadastrado. Clique em &quot;Adicionar&quot; para criar o acesso da portaria.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--border-color)]">
          {equipa.map((u) => (
            <li key={u.id} className="space-y-2 py-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold">{u.nome}</p>
                  <p className="truncate font-mono text-xs text-muted">{u.email}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    u.ativo
                      ? "bg-emerald-600/12 text-emerald-800 dark:text-emerald-300"
                      : "bg-red-500/12 text-red-700 dark:text-red-300"
                  }`}
                >
                  {u.ativo ? "Ativo" : "Desativado"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleResetSenha(u)}
                  className="pressable surface-well inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold hover:bg-[var(--brand-soft)]"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  Nova senha
                </button>
                <button
                  type="button"
                  onClick={() => void handleAlternarAtivo(u)}
                  className={`pressable surface-well inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    u.ativo
                      ? "text-red-600 hover:bg-red-500/10 dark:text-red-400"
                      : "text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300"
                  }`}
                >
                  {u.ativo ? (
                    <>
                      <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                      Desativar
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Reativar
                    </>
                  )}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ModalDialog
        open={modalNovo}
        title="Novo Recepcionista"
        subtitle="Pode fazer check-in, cadastrar alunos e registar caixa"
        onClose={() => setModalNovo(false)}
      >
        <form onSubmit={handleCriar} className="space-y-3.5">
          <div>
            <label htmlFor="rec-nome" className="mb-1 block text-xs font-bold">
              Nome *
            </label>
            <input
              id="rec-nome"
              type="text"
              required
              minLength={2}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Carla Mendes"
              className="field-input"
            />
          </div>

          <div>
            <label htmlFor="rec-email" className="mb-1 block text-xs font-bold">
              E-mail de acesso *
            </label>
            <input
              id="rec-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="recepcao@ginasio.ao"
              className="field-input"
            />
          </div>

          <div>
            <label htmlFor="rec-pass" className="mb-1 block text-xs font-bold">
              Palavra-passe inicial (opcional)
            </label>
            <input
              id="rec-pass"
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Deixe vazio para gerar automaticamente"
              className="field-input"
            />
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="submit"
              disabled={salvando}
              className="pressable pressable-lift inline-flex min-w-[175px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {salvando ? "A criar..." : "Criar Recepcionista"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </section>
  );
}
