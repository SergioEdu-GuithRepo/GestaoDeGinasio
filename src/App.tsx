import {
  BarChart3,
  Building2,
  CreditCard,
  Home,
  KeyRound,
  LogOut,
  QrCode,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";
import { ChangePasswordModal } from "./components/ChangePasswordModal";
import { AppShellSkeleton, PageTabSkeleton } from "./components/Skeletons";
import { TopProgressBar } from "./components/TopProgressBar";
import { useAcessoGym } from "./hooks/useAcessoGym";
import { saudacaoLuanda } from "./lib/angola";
import { isDemoModeAvailable } from "./lib/demoAvailability";
import type { FiltroAluno } from "./pages/AlunosPage";
import { LoginPage } from "./pages/LoginPage";
import { PortariaPage } from "./pages/PortariaPage";

const AlunosPage = lazy(() => import("./pages/AlunosPage").then((m) => ({ default: m.AlunosPage })));
const BloqueadoPage = lazy(() => import("./pages/BloqueadoPage").then((m) => ({ default: m.BloqueadoPage })));
const CaixaPage = lazy(() => import("./pages/CaixaPage").then((m) => ({ default: m.CaixaPage })));
const DashboardPage = lazy(() => import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const SuperAdminPage = lazy(() =>
  import("./pages/SuperAdminPage").then((m) => ({ default: m.SuperAdminPage })),
);

type Aba = "portaria" | "alunos" | "caixa" | "dono";

const ORDEM_ABAS: Record<Aba, number> = {
  portaria: 0,
  alunos: 1,
  caixa: 2,
  dono: 3,
};

export function App() {
  const gym = useAcessoGym();
  const [aba, setAba] = useState<Aba>("portaria");
  const [direcaoAba, setDirecaoAba] = useState<"none" | "forward" | "back">("none");
  const [verGinasioComoAdmin, setVerGinasioComoAdmin] = useState(false);
  const [modalSenhaAberto, setModalSenhaAberto] = useState(false);
  const [scannerAtivo, setScannerAtivo] = useState(false);
  const [alunoParaPagar, setAlunoParaPagar] = useState<string | null>(null);
  const [filtroInicialAlunos, setFiltroInicialAlunos] = useState<FiltroAluno | null>(null);
  const [abrirNovoAlunoSignal, setAbrirNovoAlunoSignal] = useState(0);
  const [focusSearchSignal, setFocusSearchSignal] = useState(0);

  const saudacao = useMemo(() => saudacaoLuanda(), []);
  const isSuperAdmin = gym.perfil?.role === "superadmin";

  if (gym.loading) {
    return (
      <>
        <TopProgressBar />
        <AppShellSkeleton />
      </>
    );
  }

  if (!gym.authenticated || (!gym.ginasio && !isSuperAdmin)) {
    const demoAvailable = isDemoModeAvailable({
      backendConfigured: gym.backendConfigured,
      enableDemoFlag: import.meta.env.VITE_ENABLE_DEMO,
      hostname: typeof window !== "undefined" ? window.location.hostname : undefined,
    });

    return (
      <>
        <TopProgressBar />
        <LoginPage
          onLogin={gym.entrar}
          onEntrarDemo={gym.entrarDemo}
          demoAvailable={demoAvailable}
          backendConfigured={gym.backendConfigured}
          externalError={gym.error}
        />
      </>
    );
  }

  if (isSuperAdmin && (!gym.ginasio || !verGinasioComoAdmin)) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col">
        <TopProgressBar />
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-[var(--bg-page)]/90 px-5 pt-4 pb-3 backdrop-blur-md">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[17px] font-extrabold tracking-tight">{saudacao}</h1>
              <span className="shrink-0 rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[var(--brand-ink)]">
                Master
              </span>
            </div>
            <p className="truncate text-xs font-medium text-muted">
              AcessoGym SaaS{gym.perfil?.nome ? ` • ${gym.perfil.nome}` : ""}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {gym.ginasio && (
              <button
                type="button"
                onClick={() => setVerGinasioComoAdmin(true)}
                aria-label="Abrir vista do ginásio"
                className="pressable surface-well flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-primary)] hover:bg-[var(--brand-soft)]"
              >
                <Building2 className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setModalSenhaAberto(true)}
              aria-label="Alterar palavra-passe"
              className="pressable surface-well flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-[var(--brand-soft)] hover:text-[var(--text-primary)]"
            >
              <KeyRound className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void gym.sair()}
              aria-label="Terminar sessão"
              className="pressable surface-well flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-[var(--brand-soft)] hover:text-[var(--text-primary)]"
            >
              <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-5 pt-2 pb-12">
          <Suspense fallback={<PageTabSkeleton />}>
            <SuperAdminPage />
          </Suspense>
        </main>

        <ChangePasswordModal
          open={modalSenhaAberto}
          onClose={() => setModalSenhaAberto(false)}
          onAlterarSenha={gym.alterarPropriaSenha}
        />
      </div>
    );
  }

  if (!gym.ginasio) {
    return null;
  }

  if (gym.ginasio.status_saas === "bloqueado") {
    return (
      <>
        <TopProgressBar />
        <Suspense fallback={<AppShellSkeleton />}>
          <BloqueadoPage ginasio={gym.ginasio} onSair={gym.sair} />
        </Suspense>
      </>
    );
  }

  const mudarAba = (novaAba: Aba) => {
    if (novaAba !== "portaria" && scannerAtivo) {
      setScannerAtivo(false);
    }
    if (novaAba !== aba) {
      setDirecaoAba(ORDEM_ABAS[novaAba] > ORDEM_ABAS[aba] ? "forward" : "back");
    }
    setAba(novaAba);
  };

  const abrirPagamentoAluno = (alunoId: string) => {
    setScannerAtivo(false);
    setAlunoParaPagar(alunoId);
    mudarAba("caixa");
  };

  const irParaNovoAluno = () => {
    setScannerAtivo(false);
    mudarAba("alunos");
    setAbrirNovoAlunoSignal((n) => n + 1);
  };

  const irParaAlunosFiltrado = (filtro: FiltroAluno) => {
    setScannerAtivo(false);
    setFiltroInicialAlunos(filtro);
    mudarAba("alunos");
  };

  const acionarQrFab = () => {
    if (aba === "portaria") {
      setScannerAtivo((v) => !v);
    } else {
      mudarAba("portaria");
      setScannerAtivo(true);
    }
  };

  const acionarBuscaRapida = () => {
    mudarAba("portaria");
    setFocusSearchSignal((n) => n + 1);
  };

  const tabAnimClass =
    direcaoAba === "forward"
      ? "tab-enter-forward"
      : direcaoAba === "back"
        ? "tab-enter-back"
        : "tab-panel-enter";

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <TopProgressBar />
      {/* Screen 2 Style Greeting Header with Circular Utility Buttons */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-[var(--bg-page)]/90 px-5 pt-4 pb-3 backdrop-blur-md">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-[17px] font-extrabold tracking-tight">{saudacao}</h1>
            {gym.modoDemo && (
              <span className="shrink-0 rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[var(--brand-ink)]">
                Demo
              </span>
            )}
          </div>
          <p className="truncate text-xs font-medium text-muted">
            {gym.ginasio.nome}
            {gym.perfil?.nome ? ` • ${gym.perfil.nome}` : ""}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setVerGinasioComoAdmin(false)}
              aria-label="Voltar ao Painel Superadmin"
              className="pressable surface-insight flex h-10 w-10 items-center justify-center rounded-full text-[var(--brand-ink)] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-[var(--brand-mid)]"
            >
              <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={acionarBuscaRapida}
            aria-label="Pesquisa rápida na portaria"
            className="pressable surface-well flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-primary)] hover:bg-[var(--brand-soft)] focus-visible:outline-2 focus-visible:outline-[var(--brand-mid)]"
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setModalSenhaAberto(true)}
            aria-label="Alterar palavra-passe"
            className="pressable surface-well flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-[var(--brand-soft)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-mid)]"
          >
            <KeyRound className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => void gym.sair()}
            aria-label="Terminar sessão"
            className="pressable surface-well flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-[var(--brand-soft)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-mid)]"
          >
            <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Page Content with directional spatial entrance transition on tab change */}
      <main className="flex-1 px-5 pt-2 pb-28">
        <div key={aba} className={tabAnimClass}>
          <Suspense fallback={<PageTabSkeleton />}>
            {aba === "portaria" && (
              <PortariaPage
                alunos={gym.alunos}
                planos={gym.planos}
                checkins={gym.checkins}
                toleranciaDias={gym.ginasio.tolerancia_dias}
                scannerAtivo={scannerAtivo}
                onSetScannerAtivo={setScannerAtivo}
                focusSearchSignal={focusSearchSignal}
                onRealizarCheckin={gym.realizarCheckin}
                onAbrirPagamentoAluno={abrirPagamentoAluno}
                onIrParaNovoAluno={irParaNovoAluno}
                onIrParaCaixa={() => mudarAba("caixa")}
                onIrParaAnalytics={() => mudarAba("dono")}
              />
            )}

            {aba === "alunos" && (
              <AlunosPage
                perfilRole={gym.perfil?.role ?? "recepcionista"}
                alunos={gym.alunos}
                planos={gym.planos}
                toleranciaDias={gym.ginasio.tolerancia_dias}
                filtroInicial={filtroInicialAlunos}
                onLimparFiltroInicial={() => setFiltroInicialAlunos(null)}
                abrirNovoModalSignal={abrirNovoAlunoSignal}
                onCriarAluno={gym.criarAluno}
                onAtualizarAluno={gym.atualizarAluno}
                onEnviarWhatsapp={gym.enviarWhatsapp}
                onAbrirPagamentoAluno={abrirPagamentoAluno}
              />
            )}

            {aba === "caixa" && (
              <CaixaPage
                alunos={gym.alunos}
                planos={gym.planos}
                pagamentos={gym.pagamentos}
                alunoInicialId={alunoParaPagar}
                onLimparAlunoInicial={() => setAlunoParaPagar(null)}
                onRegistrarPagamento={gym.registrarPagamento}
              />
            )}

            {aba === "dono" && (
              <DashboardPage
                perfilRole={gym.perfil?.role ?? "recepcionista"}
                modoDemo={gym.modoDemo}
                ginasio={gym.ginasio}
                alunos={gym.alunos}
                planos={gym.planos}
                checkins={gym.checkins}
                pagamentos={gym.pagamentos}
                onAtualizarConfig={gym.atualizarConfigGinasio}
                onCriarPlano={gym.criarPlano}
                onAtualizarPlano={gym.atualizarPlano}
                onTestarWhatsapp={() => gym.enviarWhatsapp("teste")}
                onObterEstadoWhatsapp={gym.obterEstadoWhatsapp}
                onConectarWhatsapp={gym.conectarWhatsapp}
                onDesconectarWhatsapp={gym.desconectarWhatsapp}
                onIrParaAlunosFiltrado={irParaAlunosFiltrado}
                onIrParaCaixa={() => mudarAba("caixa")}
              />
            )}
          </Suspense>
        </div>
      </main>

      {/* Screen 2 & 3 Signature: Bottom Navigation with Elevated Central Forest Green QR FAB */}
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-[var(--border-color)] bg-[var(--bg-card)]/95 px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.55rem)] shadow-[0_-8px_30px_rgb(16_36_24/0.06)] backdrop-blur-md"
      >
        <div className="grid grid-cols-5 items-center">
          {(
            [
              ["portaria", "Início", Home],
              ["alunos", "Alunos", Users],
            ] as const
          ).map(([id, label, Icon]) => {
            const ativa = aba === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => mudarAba(id)}
                aria-current={ativa ? "page" : undefined}
                className={`pressable relative flex flex-col items-center gap-1 rounded-2xl py-1.5 text-[11px] font-bold focus-visible:outline-2 focus-visible:outline-[var(--brand-mid)] ${
                  ativa ? "text-[var(--brand-ink)]" : "text-muted hover:text-[var(--text-primary)]"
                }`}
              >
                {ativa && (
                  <span
                    aria-hidden="true"
                    className="nav-indicator absolute -top-0.5 h-[3px] w-6 rounded-full bg-[var(--brand-mid)]"
                  />
                )}
                <Icon
                  className={`h-5 w-5 transition-transform duration-150 ${ativa ? "scale-105 stroke-[2.4]" : "stroke-[1.9]"}`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}

          {/* Elevated Center Deep Forest Green QR Action FAB */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={acionarQrFab}
              aria-label={scannerAtivo ? "Fechar leitor QR Code" : "Ler QR Code na portaria"}
              aria-pressed={scannerAtivo}
              className={`pressable-fab -mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand)] text-white shadow-[0_12px_26px_-6px_rgba(18,53,36,0.58)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-mid)] ${
                scannerAtivo ? "ring-4 ring-[var(--brand-mid)]/35" : ""
              }`}
            >
              {scannerAtivo ? (
                <X key="qr-close" className="icon-pop h-6 w-6" aria-hidden="true" />
              ) : (
                <QrCode key="qr-open" className="icon-pop h-6 w-6" aria-hidden="true" />
              )}
            </button>
          </div>

          {(
            [
              ["caixa", "Caixa", CreditCard],
              ["dono", "Análises", BarChart3],
            ] as const
          ).map(([id, label, Icon]) => {
            const ativa = aba === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => mudarAba(id)}
                aria-current={ativa ? "page" : undefined}
                className={`pressable relative flex flex-col items-center gap-1 rounded-2xl py-1.5 text-[11px] font-bold focus-visible:outline-2 focus-visible:outline-[var(--brand-mid)] ${
                  ativa ? "text-[var(--brand-ink)]" : "text-muted hover:text-[var(--text-primary)]"
                }`}
              >
                {ativa && (
                  <span
                    aria-hidden="true"
                    className="nav-indicator absolute -top-0.5 h-[3px] w-6 rounded-full bg-[var(--brand-mid)]"
                  />
                )}
                <Icon
                  className={`h-5 w-5 transition-transform duration-150 ${ativa ? "scale-105 stroke-[2.4]" : "stroke-[1.9]"}`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <ChangePasswordModal
        open={modalSenhaAberto}
        onClose={() => setModalSenhaAberto(false)}
        onAlterarSenha={gym.alterarPropriaSenha}
      />
    </div>
  );
}
