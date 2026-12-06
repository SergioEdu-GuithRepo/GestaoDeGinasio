import { Lock, LogOut, MessageCircle } from "lucide-react";
import { formatarDataPt, formatarKwanza } from "../lib/angola";
import type { Ginasio } from "../types/database";

interface BloqueadoPageProps {
  ginasio: Ginasio;
  onSair: () => void;
}

export function BloqueadoPage({ ginasio, onSair }: BloqueadoPageProps) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-10 text-center">
      <div className="tab-panel-enter w-full">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-600/12 text-red-600 dark:bg-red-500/15 dark:text-red-400">
          <Lock className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-red-600 dark:text-red-400">
          Assinatura Pausada
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted">
          O acesso do ginásio <strong className="text-[var(--text-primary)]">{ginasio.nome}</strong> foi
          temporariamente bloqueado por mensalidade SaaS vencida em{" "}
          <strong className="text-[var(--text-primary)]">{formatarDataPt(ginasio.vencimento_saas)}</strong>.
        </p>

        <div className="surface-well mt-5 rounded-2xl p-4 text-left text-sm">
          <div className="flex items-center justify-between">
            <span className="font-medium text-muted">Plano AcessoGym</span>
            <strong className="tabular-nums text-base font-extrabold">
              {formatarKwanza(ginasio.valor_saas_kz)}/mês
            </strong>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Os dados dos seus alunos continuam salvos com segurança. Assim que enviar o comprovativo de renovação,
            reativamos em menos de 5 minutos.
          </p>
        </div>

        <div className="mt-6 flex flex-col items-center gap-2.5">
          <a
            href={`https://wa.me/244900000000?text=${encodeURIComponent(`Olá! Quero enviar o comprovativo para reativar o AcessoGym do ${ginasio.nome}.`)}`}
            target="_blank"
            rel="noreferrer"
            className="pressable pressable-lift inline-flex min-w-[220px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-6 py-3 text-sm font-extrabold text-white shadow-sm hover:brightness-110"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Enviar Comprovativo
          </a>

          <button
            type="button"
            onClick={onSair}
            className="pressable surface-well inline-flex min-w-[220px] items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-muted hover:text-[var(--text-primary)]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sair
          </button>
        </div>
      </div>
    </main>
  );
}
