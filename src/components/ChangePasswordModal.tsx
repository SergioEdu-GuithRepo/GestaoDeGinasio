import { KeyRound, Loader2 } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { ModalDialog } from "./ModalDialog";
import { ToastBanner } from "./ToastBanner";

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
  onAlterarSenha: (currentPassword: string, newPassword: string) => Promise<unknown>;
}

export function ChangePasswordModal({ open, onClose, onAlterarSenha }: ChangePasswordModalProps) {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [toastSucesso, setToastSucesso] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setAtual("");
      setNova("");
      setConfirmar("");
      setErro(null);
    }
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (nova.length < 6) {
      setErro("A nova palavra-passe deve ter pelo menos 6 caracteres.");
      return;
    }
    if (nova !== confirmar) {
      setErro("A confirmação não coincide com a nova palavra-passe.");
      return;
    }

    setSalvando(true);
    try {
      await onAlterarSenha(atual, nova);
      setAtual("");
      setNova("");
      setConfirmar("");
      onClose();
      setToastSucesso("Palavra-passe alterada com sucesso!");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível alterar a palavra-passe.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <>
      <ToastBanner message={toastSucesso} onDismiss={() => setToastSucesso(null)} />

      <ModalDialog
        open={open}
        title="Alterar Palavra-passe"
        subtitle="Atualize o acesso da sua conta"
        onClose={onClose}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="pwd-atual" className="mb-1 block text-xs font-bold">
              Palavra-passe atual
            </label>
            <input
              id="pwd-atual"
              type="password"
              autoComplete="current-password"
              required
              value={atual}
              onChange={(e) => setAtual(e.target.value)}
              className="field-input"
              placeholder="Digite a senha atual"
            />
          </div>

          <div>
            <label htmlFor="pwd-nova" className="mb-1 block text-xs font-bold">
              Nova palavra-passe (mín. 6 caracteres)
            </label>
            <input
              id="pwd-nova"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={nova}
              onChange={(e) => setNova(e.target.value)}
              className="field-input"
              placeholder="Escolha uma nova senha"
            />
          </div>

          <div>
            <label htmlFor="pwd-confirmar" className="mb-1 block text-xs font-bold">
              Confirmar nova palavra-passe
            </label>
            <input
              id="pwd-confirmar"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={confirmar}
              onChange={(e) => setConfirmar(e.target.value)}
              className="field-input"
              placeholder="Repita a nova senha"
            />
          </div>

          {erro && (
            <div
              role="alert"
              className="status-toast rounded-2xl bg-red-500/12 p-3 text-xs font-semibold text-red-700 dark:text-red-300"
            >
              {erro}
            </div>
          )}

          <div className="flex justify-center pt-1">
            <button
              type="submit"
              disabled={salvando}
              className="pressable pressable-lift inline-flex min-w-[180px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
            >
              {salvando ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              {salvando ? "A guardar..." : "Guardar Senha"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </>
  );
}
